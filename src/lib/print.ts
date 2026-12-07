// Impressão/PDF de documentos com o papel timbrado da clínica (abre uma janela só com o documento).

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Texto simples → parágrafos HTML (mantém quebras de linha). */
export function paragrafos(texto: string | null | undefined): string {
  return esc(texto ?? "")
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export type Timbre = {
  clinica: string;
  subtitulo?: string | null;
  endereco?: string | null;
  telefone?: string | null;
  cidade?: string | null;
};

export type Assinatura = {
  nome: string;
  registro?: string | null;
  assinaturaUrl?: string | null;
};

export function imprimir(opts: { titulo: string; corpoHtml: string; timbre: Timbre; assinatura?: Assinatura | null; local?: string | null }) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) {
    alert("Permita pop-ups para imprimir.");
    return;
  }
  const origem = window.location.origin;
  const t = opts.timbre;
  const a = opts.assinatura;
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(opts.titulo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Manrope:wght@700;800&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 18mm 18mm 20mm; }
  * { box-sizing: border-box; }
  body { font-family: Inter, system-ui, sans-serif; color: #33393F; font-size: 12pt; line-height: 1.55; margin: 0; }
  header { display: flex; align-items: center; gap: 14px; padding-bottom: 12px; border-bottom: 2px solid #0784CC; position: relative; }
  header::after { content: ""; position: absolute; left: 0; bottom: -2px; width: 90px; height: 2px; background: #8DBA1E; }
  header img { width: 74px; height: 74px; object-fit: contain; }
  .clinica { font-family: Manrope, sans-serif; font-weight: 800; font-size: 17pt; color: #0784CC; }
  .clinica span { color: #6E9416; }
  .sub { font-size: 8.5pt; letter-spacing: .14em; text-transform: uppercase; color: #5F666D; }
  .contato { margin-left: auto; text-align: right; font-size: 9pt; color: #5F666D; }
  h1 { font-family: Manrope, sans-serif; font-size: 15pt; text-align: center; margin: 28px 0 18px; color: #33393F; letter-spacing: .02em; text-transform: uppercase; }
  h2 { font-family: Manrope, sans-serif; font-size: 11.5pt; color: #0568A3; margin: 18px 0 6px; border-bottom: 1px solid #E3F1FA; padding-bottom: 3px; }
  p { margin: 0 0 10px; text-align: justify; }
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 22px; margin: 0; }
  dt { font-size: 8.5pt; color: #5F666D; } dd { margin: 0 0 4px; white-space: pre-wrap; }
  .full { grid-column: 1 / -1; }
  .evo { margin-bottom: 14px; page-break-inside: avoid; } .evo .meta { font-size: 9pt; color: #5F666D; }
  .local { margin-top: 26px; text-align: right; }
  .assinatura { margin-top: 46px; text-align: center; page-break-inside: avoid; }
  .assinatura img { max-height: 70px; max-width: 240px; display: block; margin: 0 auto -6px; }
  .assinatura .linha { width: 300px; border-top: 1px solid #33393F; margin: 0 auto 4px; }
  footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 8pt; color: #9AA3AD; }
</style></head><body>
<header>
  <img src="${origem}/logo.png" alt="">
  <div><div class="clinica">Respirando <span>Movimento</span></div><div class="sub">${esc(t.subtitulo ?? "Fisioterapia e Pilates")}</div></div>
  <div class="contato">${esc(t.endereco ?? "")}<br>${esc(t.telefone ?? "")}</div>
</header>
<h1>${esc(opts.titulo)}</h1>
${opts.corpoHtml}
${opts.local ? `<div class="local">${esc(opts.local)}</div>` : ""}
${
  a
    ? `<div class="assinatura">${a.assinaturaUrl ? `<img src="${esc(a.assinaturaUrl)}" alt="">` : ""}<div class="linha"></div>${esc(a.nome)}${a.registro ? `<br><small>${esc(a.registro)}</small>` : ""}</div>`
    : ""
}
<footer>${esc(t.clinica)} — documento gerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</footer>
<script>
  const imgs = Array.from(document.images);
  Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 300));
</script>
</body></html>`);
  w.document.close();
}

/** "Belo Horizonte, 7 de dezembro de 2026" */
export function localEData(cidade: string | null | undefined, dataISO: string): string {
  const d = new Date(dataISO + "T12:00:00-03:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  return cidade ? `${cidade}, ${d}` : d;
}
