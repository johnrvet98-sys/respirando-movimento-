// Regras e cálculos do funil (funções puras, testadas).
import type { CrmEtapaRow, LeadRow } from "@/integrations/supabase/types";

export const ORIGENS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  indicacao: "Indicação",
  site: "Site / agendamento online",
  google: "Google",
  outro: "Outro",
};

/** Meta de primeira resposta (estudos de "speed to lead": até 5 minutos). */
export const SLA_RESPOSTA_MIN = 5;

export function minutosDesde(iso: string | null | undefined, agora = Date.now()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));
}

export function tempoCurto(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return `${d} d`;
}

export type SituacaoAcao = "sem_acao" | "vencida" | "hoje" | "futura";

export function situacaoAcao(lead: Pick<LeadRow, "proxima_acao_em">, agora = new Date()): SituacaoAcao {
  if (!lead.proxima_acao_em) return "sem_acao";
  const d = new Date(lead.proxima_acao_em);
  if (d.getTime() < agora.getTime()) return "vencida";
  const fmt = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return fmt(d) === fmt(agora) ? "hoje" : "futura";
}

/** Dias na etapa atual e se passou do limite configurado ("lead parado"). */
export function diasNaEtapa(lead: Pick<LeadRow, "etapa_desde">, agora = Date.now()): number {
  return Math.floor((agora - new Date(lead.etapa_desde).getTime()) / 86400000);
}

export function parado(lead: Pick<LeadRow, "etapa_desde">, etapa: Pick<CrmEtapaRow, "dias_alerta" | "tipo"> | undefined, agora = Date.now()): boolean {
  if (!etapa || etapa.tipo !== "aberta" || etapa.dias_alerta == null) return false;
  return diasNaEtapa(lead, agora) >= etapa.dias_alerta && etapa.dias_alerta > 0;
}

export function aguardandoResposta(lead: Pick<LeadRow, "aguardando_desde">, agora = Date.now()): number | null {
  return minutosDesde(lead.aguardando_desde, agora);
}

export type Indicadores = {
  total: number;
  porEtapa: { etapa: CrmEtapaRow; alcancaram: number; pct: number }[];
  ganhos: number;
  perdidos: number;
  abertos: number;
  conversao: number;
  comparecimento: number | null;
  respostaMediaMin: number | null;
  respondidosEm5: number | null;
  motivos: [string, number][];
  origens: { origem: string; leads: number; ganhos: number; pct: number }[];
};

/** Indicadores dos leads criados no período (funil por "etapa mais avançada alcançada"). */
export function calcularIndicadores(leads: LeadRow[], etapas: CrmEtapaRow[]): Indicadores {
  const abertas = etapas.filter((e) => e.tipo === "aberta").sort((a, b) => a.ordem - b.ordem);
  const tipoDe = new Map(etapas.map((e) => [e.id, e.tipo]));
  const total = leads.length;
  const ganhos = leads.filter((l) => tipoDe.get(l.etapa_id) === "ganho").length;
  const perdidos = leads.filter((l) => tipoDe.get(l.etapa_id) === "perdido").length;

  const porEtapa = [...abertas, ...etapas.filter((e) => e.tipo === "ganho")].map((etapa) => {
    const alcancaram = leads.filter((l) => l.etapa_max_ordem >= etapa.ordem).length;
    return { etapa, alcancaram, pct: total ? Math.round((alcancaram / total) * 100) : 0 };
  });

  const agendada = etapas.find((e) => e.chave === "avaliacao_agendada");
  const realizada = etapas.find((e) => e.chave === "avaliacao_realizada");
  const nAg = agendada ? leads.filter((l) => l.etapa_max_ordem >= agendada.ordem).length : 0;
  const nRe = realizada ? leads.filter((l) => l.etapa_max_ordem >= realizada.ordem).length : 0;

  const tempos = leads
    .filter((l) => l.primeira_mensagem_em && l.primeira_resposta_em)
    .map((l) => (new Date(l.primeira_resposta_em as string).getTime() - new Date(l.primeira_mensagem_em as string).getTime()) / 60000)
    .filter((m) => m >= 0);

  const motivosMap = new Map<string, number>();
  for (const l of leads) if (tipoDe.get(l.etapa_id) === "perdido") motivosMap.set(l.motivo_perda ?? "Sem motivo", (motivosMap.get(l.motivo_perda ?? "Sem motivo") ?? 0) + 1);

  const origensMap = new Map<string, { leads: number; ganhos: number }>();
  for (const l of leads) {
    const o = origensMap.get(l.origem) ?? { leads: 0, ganhos: 0 };
    o.leads++;
    if (tipoDe.get(l.etapa_id) === "ganho") o.ganhos++;
    origensMap.set(l.origem, o);
  }

  return {
    total,
    porEtapa,
    ganhos,
    perdidos,
    abertos: total - ganhos - perdidos,
    conversao: total ? Math.round((ganhos / total) * 100) : 0,
    comparecimento: nAg ? Math.round((nRe / nAg) * 100) : null,
    respostaMediaMin: tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null,
    respondidosEm5: tempos.length ? Math.round((tempos.filter((m) => m <= SLA_RESPOSTA_MIN).length / tempos.length) * 100) : null,
    motivos: [...motivosMap.entries()].sort((a, b) => b[1] - a[1]),
    origens: [...origensMap.entries()]
      .map(([origem, v]) => ({ origem, ...v, pct: v.leads ? Math.round((v.ganhos / v.leads) * 100) : 0 }))
      .sort((a, b) => b.leads - a.leads),
  };
}

/** "Sem resposta após várias tentativas": a maioria das conversões acontece até a 6ª tentativa. */
export const TENTATIVAS_SUGERIR_PERDA = 6;
