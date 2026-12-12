import { z } from "zod";
import type { ExercicioPrescrito } from "@/lib/prescricao-exercicios";

export const tokenPortal = z.string().regex(/^[a-f0-9]{64}$/);
export const relatoPortal = z.object({
  token: tokenPortal,
  envioId: z.string().uuid(),
  concluidos: z.array(z.string().min(1).max(100)).max(100),
  dificuldade: z.string().trim().max(1000),
});

export function exercicioParaPaciente(item: ExercicioPrescrito) {
  return {
    id: item.id,
    nome: item.nome,
    series: item.series,
    repeticoes: item.repeticoes,
    duracao: item.duracao,
    frequencia: item.frequencia,
    carga: item.carga,
    intervalo: item.intervalo,
    orientacoes: item.orientacoes,
  };
}

export function concluirExercicios(itens: readonly { id: string }[], concluidos: string[]) {
  const ids = [...new Set(concluidos)];
  return ids.every((id) => itens.some((item) => item.id === id)) ? ids : null;
}
