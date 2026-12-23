// Lê, no navegador, fichas exportadas de outros sistemas e prepara o conteúdo para a IA.
// PDF e imagens vão como arquivo; planilhas (xlsx, ods, csv), Word (docx, odt), html e texto viram texto.
// Sem dependências: .xlsx/.docx/.ods/.odt são ZIPs de XML, abertos com DecompressionStream.

export type ParteArquivo =
  | { tipo: "pdf"; base64: string; descricao: string }
  | { tipo: "imagem"; base64: string; mime: string; descricao: string }
  | { tipo: "texto"; texto: string; descricao: string };

export const LIMITE_MB = 20;
const LINHAS_POR_PARTE = 25;
const MAX_CARACTERES_PARTE = 60_000;

export const ACEITOS =
  ".pdf,.xlsx,.xlsm,.ods,.csv,.tsv,.txt,.docx,.odt,.html,.htm,.json,.xml,.rtf,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*";

function extensao(nome: string) {
  return (nome.split(".").pop() ?? "").toLowerCase();
}

async function base64(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---------------------------------------------------------------------------
// ZIP mínimo (central directory + deflate)
// ---------------------------------------------------------------------------
async function lerZip(file: Blob): Promise<Map<string, () => Promise<string>>> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Arquivo compactado inválido");
  const total = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, () => Promise<string>>();
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true);
    const tamComp = dv.getUint32(p + 20, true);
    const lenNome = dv.getUint16(p + 28, true);
    const lenExtra = dv.getUint16(p + 30, true);
    const lenCom = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nome = dec.decode(buf.subarray(p + 46, p + 46 + lenNome));
    p += 46 + lenNome + lenExtra + lenCom;
    out.set(nome, async () => {
      const ini = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const dados = buf.subarray(ini, ini + tamComp);
      if (metodo === 0) return dec.decode(dados);
      if (metodo !== 8) throw new Error("Compactação não suportada");
      const stream = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return await new Response(stream).text();
    });
  }
  return out;
}

function xml(s: string): Document {
  return new DOMParser().parseFromString(s, "application/xml");
}
const porTag = (el: Document | Element, tag: string) => Array.from(el.getElementsByTagNameNS("*", tag));

function colunaIndice(ref: string): number {
  const letras = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const c of letras) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Converte número de série do Excel em data, quando a célula é formatada como data. */
function serialParaData(v: number): string {
  const d = new Date(Math.round((v - 25569) * 86400000));
  return d.toISOString().slice(0, 10);
}

async function planilhaXlsx(file: Blob): Promise<{ aba: string; linhas: string[][] }[]> {
  const zip = await lerZip(file);
  const shared: string[] = [];
  const ss = zip.get("xl/sharedStrings.xml");
  if (ss) for (const si of porTag(xml(await ss()), "si")) shared.push(porTag(si, "t").map((t) => t.textContent ?? "").join(""));

  // Estilos com formato de data → converter números em datas.
  const datas = new Set<number>();
  const st = zip.get("xl/styles.xml");
  if (st) {
    const doc = xml(await st());
    const fmtData = new Set([14, 15, 16, 17, 22, 165, 166, 167]);
    for (const nf of porTag(doc, "numFmt")) {
      const code = (nf.getAttribute("formatCode") ?? "").toLowerCase();
      if (/[dy]/.test(code) && !/\[h|h:/.test(code)) fmtData.add(Number(nf.getAttribute("numFmtId")));
    }
    const xfs = porTag(doc, "cellXfs")[0];
    if (xfs) porTag(xfs, "xf").forEach((xf, i) => fmtData.has(Number(xf.getAttribute("numFmtId"))) && datas.add(i));
  }

  // Nomes das abas na ordem do arquivo.
  const nomes: string[] = [];
  const wb = zip.get("xl/workbook.xml");
  if (wb) for (const s of porTag(xml(await wb()), "sheet")) nomes.push(s.getAttribute("name") ?? "");

  const abas = [...zip.keys()]
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1]) - Number(/(\d+)\.xml$/.exec(b)?.[1]));
  const res: { aba: string; linhas: string[][] }[] = [];
  for (const [i, k] of abas.entries()) {
    const doc = xml(await zip.get(k)!());
    const linhas: string[][] = [];
    for (const row of porTag(doc, "row")) {
      const linha: string[] = [];
      for (const c of porTag(row, "c")) {
        const idx = colunaIndice(c.getAttribute("r") ?? "A");
        const t = c.getAttribute("t");
        const v = porTag(c, "v")[0]?.textContent ?? "";
        let val = "";
        if (t === "s") val = shared[Number(v)] ?? "";
        else if (t === "inlineStr") val = porTag(c, "t").map((x) => x.textContent ?? "").join("");
        else if (t === "b") val = v === "1" ? "Sim" : "Não";
        else if (v && datas.has(Number(c.getAttribute("s") ?? -1)) && !Number.isNaN(Number(v))) val = serialParaData(Number(v));
        else val = v;
        linha[idx] = val.trim();
      }
      if (linha.some((x) => x)) linhas.push(Array.from(linha, (x) => x ?? ""));
    }
    if (linhas.length) res.push({ aba: nomes[i] ?? `Aba ${i + 1}`, linhas });
  }
  return res;
}

async function planilhaOds(file: Blob): Promise<{ aba: string; linhas: string[][] }[]> {
  const zip = await lerZip(file);
  const c = zip.get("content.xml");
  if (!c) throw new Error("Planilha ODS inválida");
  const doc = xml(await c());
  return porTag(doc, "table").map((tb) => ({
    aba: tb.getAttributeNS("*", "name") ?? tb.getAttribute("table:name") ?? "Planilha",
    linhas: porTag(tb, "table-row")
      .map((r) =>
        porTag(r, "table-cell").flatMap((cell) => {
          const rep = Math.min(Number(cell.getAttribute("table:number-columns-repeated") ?? 1), 50);
          const txt = porTag(cell, "p").map((p) => p.textContent ?? "").join(" ").trim();
          return Array(rep).fill(txt) as string[];
        }),
      )
      .filter((l) => l.some((x) => x)),
  }));
}

function csv(texto: string): string[][] {
  const [cabecalho = ""] = texto.split("\n", 1);
  const sep = (cabecalho.match(/;/g)?.length ?? 0) > (cabecalho.match(/,/g)?.length ?? 0) ? ";" : texto.includes("\t") ? "\t" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') (campo += '"'), i++;
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) linha.push(campo.trim()), (campo = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo.trim());
      if (linha.some((x) => x)) linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  linha.push(campo.trim());
  if (linha.some((x) => x)) linhas.push(linha);
  return linhas;
}

/** Divide a planilha em partes (cabeçalho repetido) para a IA ler sem cortar pacientes. */
function partesDePlanilha(nome: string, abas: { aba: string; linhas: string[][] }[]): ParteArquivo[] {
  const partes: ParteArquivo[] = [];
  const tsv = (l: string[]) => l.map((c) => c.replace(/\s+/g, " ")).join("\t");
  for (const { aba, linhas } of abas) {
    const [cab, ...corpo] = linhas;
    if (!cab) continue;
    // Ficha "vertical" (rótulo: valor) ou poucas linhas: manda inteira.
    if (corpo.length <= LINHAS_POR_PARTE) {
      partes.push({ tipo: "texto", texto: `Planilha "${nome}", aba "${aba}":\n${linhas.map(tsv).join("\n")}`.slice(0, MAX_CARACTERES_PARTE), descricao: `${aba}` });
      continue;
    }
    for (let i = 0; i < corpo.length; i += LINHAS_POR_PARTE) {
      const bloco = corpo.slice(i, i + LINHAS_POR_PARTE);
      partes.push({
        tipo: "texto",
        texto: `Planilha "${nome}", aba "${aba}" (linhas ${i + 2} a ${i + 1 + bloco.length}). A primeira linha é o cabeçalho:\n${[cab, ...bloco].map(tsv).join("\n")}`.slice(0, MAX_CARACTERES_PARTE),
        descricao: `${aba}: linhas ${i + 2}–${i + 1 + bloco.length}`,
      });
    }
  }
  return partes;
}

function textoEmPartes(nome: string, texto: string): ParteArquivo[] {
  const limpo = texto.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!limpo) throw new Error("Não encontrei texto neste arquivo");
  const partes: ParteArquivo[] = [];
  for (let i = 0; i < limpo.length; i += MAX_CARACTERES_PARTE) {
    partes.push({ tipo: "texto", texto: `Arquivo "${nome}":\n${limpo.slice(i, i + MAX_CARACTERES_PARTE)}`, descricao: limpo.length > MAX_CARACTERES_PARTE ? `parte ${i / MAX_CARACTERES_PARTE + 1}` : "texto" });
  }
  return partes;
}

async function textoDocx(file: Blob): Promise<string> {
  const zip = await lerZip(file);
  const d = zip.get("word/document.xml");
  if (!d) throw new Error("Documento Word inválido");
  const doc = xml(await d());
  const linhas: string[] = [];
  const corpo = porTag(doc, "body")[0] ?? doc.documentElement;
  // Percorre na ordem do documento: parágrafos soltos e linhas de tabela ("célula | célula").
  for (const el of Array.from(corpo.children)) {
    if (el.localName === "p") linhas.push(porTag(el, "t").map((t) => t.textContent ?? "").join(""));
    else if (el.localName === "tbl") {
      for (const tr of porTag(el, "tr")) {
        linhas.push(porTag(tr, "tc").map((tc) => porTag(tc, "t").map((t) => t.textContent ?? "").join(" ").trim()).join(" | "));
      }
    }
  }
  return linhas.filter((l) => l.trim()).join("\n");
}

async function textoOdt(file: Blob): Promise<string> {
  const zip = await lerZip(file);
  const c = zip.get("content.xml");
  if (!c) throw new Error("Documento ODT inválido");
  const doc = xml(await c());
  return [...porTag(doc, "h"), ...porTag(doc, "p")].map((p) => p.textContent ?? "").filter((x) => x.trim()).join("\n");
}

function textoHtml(s: string): string {
  const doc = new DOMParser().parseFromString(s, "text/html");
  doc.querySelectorAll("script,style").forEach((e) => e.remove());
  doc.querySelectorAll("tr").forEach((tr) => tr.append(doc.createTextNode("\n")));
  doc.querySelectorAll("td,th").forEach((td) => td.append(doc.createTextNode(" | ")));
  doc.querySelectorAll("p,div,br,li,h1,h2,h3,h4").forEach((e) => e.append(doc.createTextNode("\n")));
  return doc.body.textContent ?? "";
}

function textoRtf(s: string): string {
  return s
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\'([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "");
}

export type Aba = { aba: string; linhas: string[][] };

/** Planilhas (xlsx, ods, csv) viram linhas e colunas, sem IA. null = não é planilha. */
export async function lerPlanilha(file: File): Promise<Aba[] | null> {
  const ext = extensao(file.name);
  if (["xlsx", "xlsm"].includes(ext)) return planilhaXlsx(file);
  if (ext === "ods") return planilhaOds(file);
  if (["csv", "tsv"].includes(ext)) return [{ aba: "Planilha", linhas: csv(await file.text()) }];
  return null;
}

/** Lê o arquivo e devolve as partes a enviar para a IA. */
export async function prepararArquivo(file: File): Promise<ParteArquivo[]> {
  if (file.size > LIMITE_MB * 1024 * 1024) throw new Error(`Arquivo maior que ${LIMITE_MB} MB`);
  const ext = extensao(file.name);
  const mime = file.type;

  if (ext === "pdf" || mime === "application/pdf") return [{ tipo: "pdf", base64: await base64(file), descricao: "PDF" }];
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) {
    const m = mime || (ext === "jpg" ? "image/jpeg" : `image/${ext}`);
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(m)) throw new Error("Imagem em formato não suportado (use JPG ou PNG)");
    return [{ tipo: "imagem", base64: await base64(file), mime: m, descricao: "imagem" }];
  }
  if (["xlsx", "xlsm"].includes(ext)) return partesDePlanilha(file.name, await planilhaXlsx(file));
  if (ext === "ods") return partesDePlanilha(file.name, await planilhaOds(file));
  if (["csv", "tsv"].includes(ext)) return partesDePlanilha(file.name, [{ aba: "Planilha", linhas: csv(await file.text()) }]);
  if (ext === "docx") return textoEmPartes(file.name, await textoDocx(file));
  if (ext === "odt") return textoEmPartes(file.name, await textoOdt(file));
  if (["html", "htm"].includes(ext)) return textoEmPartes(file.name, textoHtml(await file.text()));
  if (ext === "rtf") return textoEmPartes(file.name, textoRtf(await file.text()));
  if (["xls", "doc"].includes(ext)) {
    throw new Error(`Formato antigo (.${ext}). Abra no Excel/Word e salve como .${ext}x ou PDF, depois envie de novo.`);
  }
  // txt, json, xml e qualquer outro texto
  const t = await file.text();
  if (/[\u0000-\u0008]/.test(t.slice(0, 2000))) throw new Error("Formato não reconhecido. Envie em PDF, planilha (xlsx/csv) ou Word (docx).");
  return textoEmPartes(file.name, t);
}

export const __teste = { csv, colunaIndice, serialParaData, textoRtf };
