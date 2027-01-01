// Funções puras usadas pela interface, pelo servidor e pelos testes.

export const TZ = "America/Sao_Paulo";

/** Normaliza telefone brasileiro para E.164 sem "+" (formato da Meta). Retorna null se inválido. */
export function normalizePhoneBR(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  let digits = String(raw).replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null;
  if (digits.startsWith("55") && !(digits.length === 12 || digits.length === 13)) return null;
  return digits;
}

/** As duas formas do mesmo celular no WhatsApp (com e sem o 9º dígito). */
export function variantesTelefone(e164: string): string[] {
  const m = /^55(\d{2})(\d{8,9})$/.exec(e164);
  if (!m) return [e164];
  const [, ddd, num] = m;
  if (num.length === 9 && num.startsWith("9")) return [e164, `55${ddd}${num.slice(1)}`];
  if (num.length === 8 && /^[6-9]/.test(num)) return [e164, `55${ddd}9${num}`];
  return [e164];
}

/** (31) 98822-9875 */
export function formatPhone(e164OrRaw: string | null | undefined): string {
  if (!e164OrRaw) return "—";
  let d = e164OrRaw.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return e164OrRaw;
}

export function waLink(phone: string | null | undefined, text?: string): string | null {
  const n = normalizePhoneBR(phone ?? "");
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = iso.length === 10 ? new Date(iso + "T12:00:00") : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { timeZone: TZ });
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${fmtDate(iso)} ${fmtTime(iso)}`;
}

export function fmtMoney(v: number | null | undefined): string {
  if (v == null) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Lê um valor digitado em reais: "150", "150,50", "1.234,56", "R$ 80" ou "150.5".
 * Vazio → null; texto que não é valor → NaN (quem chama mostra o erro).
 */
export function lerValorBR(txt: string): number | null {
  let s = txt.replace(/R\$|\s/gi, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

export function idade(dataNascimento: string | null | undefined): number | null {
  if (!dataNascimento) return null;
  const n = new Date(dataNascimento + "T12:00:00");
  if (Number.isNaN(n.getTime())) return null;
  const h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  const m = h.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && h.getDate() < n.getDate())) a--;
  return a;
}

/** Data local (YYYY-MM-DD) em São Paulo. */
export function todayISO(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Offset de São Paulo é fixo em -03:00 (sem horário de verão desde 2019). */
export function localToISO(dateISO: string, time: string): string {
  return new Date(`${dateISO}T${time.length === 5 ? time + ":00" : time}-03:00`).toISOString();
}

export function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(dateISO + "T12:00:00-03:00");
  d.setUTCDate(d.getUTCDate() + days);
  return todayISO(d);
}

/** Segunda-feira da semana da data informada. */
export function startOfWeekISO(dateISO: string): string {
  const d = new Date(dateISO + "T12:00:00-03:00");
  const dow = d.getUTCDay(); // 0 = domingo
  return addDaysISO(dateISO, dow === 0 ? -6 : 1 - dow);
}

export function weekdayLabel(dateISO: string): string {
  return new Date(dateISO + "T12:00:00-03:00").toLocaleDateString("pt-BR", { timeZone: TZ, weekday: "short", day: "2-digit", month: "2-digit" });
}

/** Substitui {variavel} pelo valor; variáveis ausentes ficam vazias. */
export function renderTemplate(template: string, vars: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = vars[k];
    return v == null ? "" : String(v);
  });
}

export function firstName(full: string | null | undefined): string {
  return (full ?? "").trim().split(/\s+/)[0] ?? "";
}

export const STATUS_AGENDAMENTO: Record<string, { label: string; cls: string }> = {
  solicitado: { label: "Solicitado online", cls: "bg-warning-soft text-warning" },
  agendado: { label: "Agendado", cls: "bg-primary-soft text-primary" },
  confirmado: { label: "Confirmado", cls: "bg-accent text-accent-foreground" },
  compareceu: { label: "Compareceu", cls: "bg-success-soft text-success" },
  faltou: { label: "Faltou", cls: "bg-warning-soft text-warning" },
  cancelado: { label: "Cancelado", cls: "bg-muted text-muted-foreground line-through" },
};

export function errMsg(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (m.includes("agendamentos_paciente_sem_conflito")) return "Esse paciente já tem outro atendimento nesse horário.";
    if (m.includes("agendamentos_sem_conflito")) return "Esse profissional já tem um atendimento nesse horário.";
    if (m.includes("leads_telefone_unico")) return "Já existe um lead com esse telefone.";
    return m;
  }
  return "Erro inesperado";
}

export const FORMAS_PAGAMENTO: Record<string, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  credito: "Cartão de crédito",
  debito: "Cartão de débito",
  transferencia: "Transferência",
  boleto: "Boleto",
  outro: "Outro",
};

/** "2026-12" → "dezembro de 2026" */
export function nomeDoMes(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, 15)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Próximo vencimento a partir de uma data (YYYY-MM-DD), para planos semanal/mensal. */
export function proximoVencimento(modalidade: string, base: string, diaSemana?: number | null, diaMes?: number | null): string | null {
  const [y, m, d] = base.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (modalidade === "semanal") {
    if (diaSemana == null) return null;
    const delta = (diaSemana - dt.getUTCDay() + 7) % 7 || 7;
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  }
  if (modalidade === "mensal") {
    if (diaMes == null) return null;
    const ultimo = (yy: number, mm: number) => new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
    const atual = new Date(Date.UTC(y, m - 1, Math.min(diaMes, ultimo(y, m - 1))));
    if (atual > dt) return atual.toISOString().slice(0, 10);
    const ny = m === 12 ? y + 1 : y;
    const nm = m === 12 ? 0 : m;
    return new Date(Date.UTC(ny, nm, Math.min(diaMes, ultimo(ny, nm)))).toISOString().slice(0, 10);
  }
  return null;
}

/** Diferença em dias entre hoje (São Paulo) e a data. */
export function diasAte(dateISO: string): number {
  const hoje = new Date(todayISO() + "T00:00:00Z").getTime();
  return Math.round((new Date(dateISO + "T00:00:00Z").getTime() - hoje) / 86400000);
}


/** "hoje", "ontem", "há 8 dias", "há 3 semanas", "há 2 meses": quanto tempo faz desde uma data (dias >= 0). */
export function haQuantoTempo(dias: number): string {
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 14) return `há ${dias} dias`;
  if (dias < 60) return `há ${Math.floor(dias / 7)} semanas`;
  if (dias < 365) return `há ${Math.floor(dias / 30)} meses`;
  const anos = Math.floor(dias / 365);
  return anos === 1 ? "há mais de 1 ano" : `há mais de ${anos} anos`;
}
