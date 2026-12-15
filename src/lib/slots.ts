// Cálculo de horários livres para o agendamento online (função pura, testada).
import { localToISO } from "@/lib/format";

export type Janela = { profissional_id: string; dia_semana: number; inicio: string; fim: string };
export type Ocupado = { profissional_id: string; inicio: string; fim: string };
export type Slot = { inicio: string; profissional_id: string };

function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function diaDaSemana(dataISO: string): number {
  return new Date(dataISO + "T12:00:00-03:00").getUTCDay();
}

/**
 * Gera inícios a cada `passo` minutos dentro das janelas do dia, que caibam
 * inteiros (duração), não colidam com atendimentos e respeitem a antecedência mínima.
 */
export function horariosLivres(opts: {
  data: string;
  duracaoMin: number;
  janelas: Janela[];
  ocupados: Ocupado[];
  agora: Date;
  antecedenciaMin: number;
  passo?: number;
}): Slot[] {
  const passo = opts.passo ?? 30;
  const dow = diaDaSemana(opts.data);
  const limite = opts.agora.getTime() + opts.antecedenciaMin * 60_000;
  const unicos = new Map<string, Slot>();
  for (const j of opts.janelas.filter((x) => x.dia_semana === dow)) {
    const ini = minutos(j.inicio);
    const fim = minutos(j.fim);
    for (let t = ini; t + opts.duracaoMin <= fim; t += passo) {
      const s = new Date(localToISO(opts.data, hhmm(t))).getTime();
      const e = s + opts.duracaoMin * 60_000;
      if (s < limite) continue;
      const colide = opts.ocupados.some(
        (o) => o.profissional_id === j.profissional_id && new Date(o.inicio).getTime() < e && new Date(o.fim).getTime() > s,
      );
      if (!colide) {
        const inicio = new Date(s).toISOString();
        unicos.set(`${j.profissional_id}:${inicio}`, { inicio, profissional_id: j.profissional_id });
      }
    }
  }
  return [...unicos.values()].sort((a, b) => a.inicio.localeCompare(b.inicio));
}
