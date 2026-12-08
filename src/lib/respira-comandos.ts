// Respira sem IA: entende comandos fixos em português (texto ou voz). Função pura, testada.

export type Intencao =
  | { tipo: "agendar"; nome: string; novo: boolean; data: string | null; hora: string | null; servico: string | null; profissional: string | null; telefone: string | null }
  | { tipo: "consultar_paciente"; nome: string }
  | { tipo: "agenda"; data: string; ate: string; profissional: string | null }
  | { tipo: "livres"; data: string; profissional: string | null; servico: string | null }
  | { tipo: "cancelar"; nome: string; data: string | null }
  | { tipo: "remarcar"; nome: string; data: string | null; hora: string | null }
  | { tipo: "ajuda" };

export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9:/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const DIAS: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const MESES: Record<string, number> = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const NUMEROS: Record<string, number> = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20 };

function somaDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dow = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Encontra a data no texto (relativa a `hoje`, AAAA-MM-DD). Devolve a data e o trecho usado. */
export function extrairData(t: string, hoje: string): { data: string; trecho: string; semana?: boolean } | null {
  let m: RegExpExecArray | null;
  if ((m = /\bdepois de amanha\b/.exec(t))) return { data: somaDias(hoje, 2), trecho: m[0] };
  if ((m = /\bamanha\b/.exec(t))) return { data: somaDias(hoje, 1), trecho: m[0] };
  if ((m = /\bhoje\b/.exec(t))) return { data: hoje, trecho: m[0] };
  if ((m = /\b(essa|esta|nesta|nessa|da|na)? ?semana\b/.exec(t))) return { data: hoje, trecho: m[0], semana: true };
  if ((m = /\b(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(t))) {
    const ano = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : hoje.slice(0, 4);
    let d = `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (!m[3] && d < hoje) d = `${Number(ano) + 1}${d.slice(4)}`;
    return { data: d, trecho: m[0] };
  }
  const nomesMes = Object.keys(MESES).join("|");
  if ((m = new RegExp(`\\b(?:dia )?(\\d{1,2}) de (${nomesMes})\\b`).exec(t))) {
    const ano = hoje.slice(0, 4);
    let d = `${ano}-${String(MESES[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (d < hoje) d = `${Number(ano) + 1}${d.slice(4)}`;
    return { data: d, trecho: m[0] };
  }
  if ((m = new RegExp(`\\b(?:na |no |nesta |nessa |essa |esta |proxima |proximo )?(${Object.keys(DIAS).join("|")})(?: ?feira)?\\b`).exec(t))) {
    const alvo = DIAS[m[1]];
    let n = (alvo - dow(hoje) + 7) % 7;
    if (/proxim/.test(m[0]) && n === 0) n = 7;
    return { data: somaDias(hoje, n), trecho: m[0] };
  }
  if ((m = /\bdia (\d{1,2})\b(?! ?(?:h|:|horas))/.exec(t))) {
    const dia = Number(m[1]);
    let d = `${hoje.slice(0, 8)}${String(dia).padStart(2, "0")}`;
    if (d < hoje) {
      const [a, mes] = hoje.split("-").map(Number);
      d = mes === 12 ? `${a + 1}-01-${String(dia).padStart(2, "0")}` : `${a}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    }
    return { data: d, trecho: m[0] };
  }
  return null;
}

/** Hora no texto: 15h, 15:30, 15h30, às 15, 3 da tarde, três e meia da tarde. */
export function extrairHora(t: string): { hora: string; trecho: string } | null {
  const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s]);
  const palavrasNum = Object.keys(NUMEROS).join("|");
  const re = new RegExp(
    `\\b(?:as |a |ao meio |pelas )?(\\d{1,2}|${palavrasNum})(?:(?::|h)(\\d{2})| ?(?:h|horas?)(?: e (\\d{1,2}|meia))?| e (meia|\\d{1,2}))?(?: ?(da manha|da tarde|da noite))?\\b`,
    "g",
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const completo = m[0];
    const temMarcador = /:|h|hora|da (manha|tarde|noite)|^as |^a |e meia/.test(completo);
    if (!temMarcador) continue;
    let h = num(m[1]);
    if (h == null || h > 23) continue;
    const minTxt = m[2] ?? m[3] ?? m[4];
    const min = minTxt === "meia" ? 30 : minTxt ? Number(minTxt) : 0;
    if (min > 59) continue;
    if (m[5] && /tarde|noite/.test(m[5]) && h < 12) h += 12;
    else if (!m[5] && h >= 1 && h <= 6) h += 12; // "às 3" numa clínica = 15h
    return { hora: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`, trecho: completo };
  }
  if (/\bmeio dia\b/.test(t)) return { hora: "12:00", trecho: "meio dia" };
  return null;
}

const PALAVRAS_VAZIAS = new Set(
  "o a os as de da do das dos para pra pro na no nas nos em e um uma com paciente pacientes sessao sessoes consulta consultas atendimento horario horarios hora horas h dia feira proxima proximo esse essa este esta nesta nessa por favor pf respira ai me agendamento agendamentos marcado marcada agendado agendada quando qual que esta tem ta ver mostrar mostra veja quero queria gostaria pode poderia voce novo nova telefone fone celular whatsapp hoje amanha depois".split(" "),
);

function limparNome(t: string, remover: string[]): string {
  let s = ` ${t} `;
  for (const r of remover.filter(Boolean).sort((a, b) => b.length - a.length)) s = s.replace(` ${r} `, " ");
  return s
    .split(" ")
    .filter((w) => w && !PALAVRAS_VAZIAS.has(w) && !/^\d/.test(w) && !(w in DIAS) && !(w in MESES) && !(w in NUMEROS))
    .join(" ")
    .trim();
}

/** Acha, no texto, um nome de uma lista (serviços ou profissionais), pelo nome completo ou primeiro nome. */
export function acharNaLista(t: string, nomes: string[], prefixo = ""): string | null {
  const ordenados = [...nomes].sort((a, b) => b.length - a.length);
  for (const n of ordenados) if (t.includes(`${prefixo}${norm(n)}`)) return n;
  for (const n of ordenados) {
    const primeiro = norm(n).split(" ").find((w) => w.length > 2 && !["dra", "dr", "fisio"].includes(w));
    if (primeiro && new RegExp(`${prefixo}\\b${primeiro}\\b`).test(t)) return n;
  }
  return null;
}

export function entenderComando(texto: string, hoje: string, ctx: { servicos: string[]; profissionais: string[] }): Intencao {
  const t = norm(texto);
  const data = extrairData(t, hoje);
  const hora = extrairHora(data ? t.replace(data.trecho, " ") : t);
  const servico = acharNaLista(t, ctx.servicos);
  const profTrecho = /\bcom (?:a |o |dra |dr |fisio )?([a-z ]+?)(?= dia | as | na | no | hoje| amanha| para |$)/.exec(t);
  const profissional = profTrecho ? acharNaLista(profTrecho[1], ctx.profissionais) : null;
  const telefone = /(\(?\d{2}\)?\s?9?\d{4}[ -]?\d{4})/.exec(texto)?.[1] ?? null;
  const remover = [data?.trecho ?? "", hora?.trecho ?? "", servico ? norm(servico) : "", profTrecho && profissional ? `com ${profTrecho[1]}`.trim() : ""];
  const nomeLimpo = (palavrasIntencao: RegExp) => limparNome(t.replace(palavrasIntencao, " ").replace(/\s+/g, " ").trim(), remover);

  if (/\b(remarc\w*|reagend\w*|mud\w* (?:o |a )?horario|transfer\w*|passar)\b/.test(t)) {
    // "remarcar Alice para sexta às 10": a nova data/hora vem depois de "para"
    const [antes, depois] = t.split(/\b(?:para|pra|pro)\b/, 2);
    const nd = depois ? extrairData(depois, hoje) : null;
    const nh = depois ? extrairHora(nd ? depois.replace(nd.trecho, " ") : depois) : null;
    return { tipo: "remarcar", nome: limparNome(antes.replace(/\b(remarc\w*|reagend\w*|mud\w*|transfer\w*|passar)\b/g, " "), [data?.trecho ?? ""]), data: nd?.data ?? (depois ? null : (data?.data ?? null)), hora: nh?.hora ?? (depois ? null : (hora?.hora ?? null)) };
  }
  if (/\b(cancel\w*|desmarc\w*|excluir|apagar)\b/.test(t)) {
    return { tipo: "cancelar", nome: nomeLimpo(/\b(cancel\w*|desmarc\w*|excluir|apagar)\b/g), data: data?.data ?? null };
  }
  if (/\b(livre|livres|vaga|vagas|disponive\w*|horarios? (?:vagos?|abertos?))\b/.test(t)) {
    return { tipo: "livres", data: data?.data ?? hoje, profissional, servico };
  }
  if (/\bagenda\b|\bpacientes de\b|\bquem (?:vem|tem)\b/.test(t) && !/\b(agendar|agende|agenda[rs]?\b (?!d[aoe]\b)|marcar|marque|marca)\b/.test(t.replace(/\bagenda (de|do|da)\b/g, ""))) {
    const ate = data?.semana ? somaDias(hoje, 6 - dow(hoje) || 6) : (data?.data ?? hoje);
    return { tipo: "agenda", data: data?.data ?? hoje, ate, profissional };
  }
  if (/\b(agend\w*|marc\w*)\b/.test(t) && !/\b(quando|que horas|qual horario|em que horario|esta agendad|ta agendad|esta marcad)\b/.test(t)) {
    const novo = /\b(novo|nova) paciente\b|\bpaciente (novo|nova)\b/.test(t);
    const nome = limparNome(t.replace(/\b(agend\w*|marc\w*|novo paciente|nova paciente|paciente novo|paciente nova)\b/g, " ").replace(/\(?\d{2}\)?\s?9?\d{4}[ -]?\d{4}/g, " "), remover);
    return { tipo: "agendar", nome, novo, data: data?.data ?? null, hora: hora?.hora ?? null, servico, profissional, telefone: novo ? telefone : null };
  }
  if (/\b(agenda|atendimentos|pacientes de|quem (?:vem|tem))\b/.test(t)) {
    const ate = data?.semana ? somaDias(hoje, 6 - dow(hoje) || 6) : (data?.data ?? hoje);
    return { tipo: "agenda", data: data?.data ?? hoje, ate, profissional };
  }
  if (/\b(quando|que horas|qual (?:o )?horario|em que (?:horario|dia)|horario d[aoe]|proxim\w* (?:sessao|consulta|atendimento)|esta agendad\w*|ta agendad\w*|esta marcad\w*)\b/.test(t)) {
    const nome = nomeLimpo(/\b(quando|que|horas|qual|horario|em|dia|proxim\w*|sessao|consulta|atendimento|esta|ta|agendad\w*|marcad\w*|vem|volta)\b/g);
    if (nome) return { tipo: "consultar_paciente", nome };
  }
  return { tipo: "ajuda" };
}

export const EXEMPLOS = [
  "Agenda de hoje",
  "Agenda de amanhã com Gabriel",
  "Horários livres na sexta",
  "Em que horário está a Alice Silva?",
  "Agendar Joaquim Vilela quarta às 15h pilates",
  "Remarcar Alice Silva para sexta às 10h",
  "Cancelar Joaquim Vilela amanhã",
];
