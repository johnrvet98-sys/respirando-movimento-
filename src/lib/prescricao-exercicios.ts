import type { Json } from "@/integrations/supabase/types";

export type ExercicioPrescrito = {
  id: string;
  bibliotecaId: string | null;
  nome: string;
  regiao: string;
  series: string;
  repeticoes: string;
  duracao: string;
  frequencia: string;
  carga: string;
  orientacoes: string;
  intervalo?: string;
  progressao?: string;
  regressao?: string;
};

export function validarPlano(titulo: string, itens: readonly ExercicioPrescrito[]): string | null {
  if (!titulo.trim()) return "Informe o título do plano.";
  if (!itens.length) return "Adicione pelo menos um exercício.";
  for (const item of itens) {
    if (!item.nome.trim() || !item.orientacoes.trim() || !item.frequencia.trim()) {
      return "Informe nome, frequência e orientações de cada exercício.";
    }
    if (!item.repeticoes.trim() && !item.duracao.trim()) {
      return "Informe repetições ou duração de cada exercício.";
    }
  }
  return null;
}

export function formatarPlano(itens: readonly ExercicioPrescrito[]): string {
  return itens.map((item, i) => {
    const detalhes = [
      ["Região", item.regiao],
      ["Séries", item.series],
      ["Repetições", item.repeticoes],
      ["Duração", item.duracao],
      ["Frequência", item.frequencia],
      ["Carga", item.carga],
      ["Intervalo", item.intervalo],
      ["Progressão", item.progressao],
      ["Regressão", item.regressao],
      ["Orientações", item.orientacoes],
    ] as const;
    return [`${i + 1}. ${item.nome.trim()}`, ...detalhes.flatMap(([rotulo, valor]) =>
      valor?.trim() ? [`${rotulo}: ${valor.trim()}`] : [],
    )].join("\n");
  }).join("\n\n");
}

export function dadosPrescricao(itens: ExercicioPrescrito[], versaoAnteriorId: string | null) {
  return {
    Plano: formatarPlano(itens),
    prescricao: { itens, versao_anterior_id: versaoAnteriorId },
  };
}

function objeto(valor: Json | undefined): valor is { [key: string]: Json | undefined } {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function exercicioValido(valor: Json): valor is ExercicioPrescrito {
  return objeto(valor) &&
    (valor["bibliotecaId"] === null || typeof valor["bibliotecaId"] === "string") &&
    ["id", "nome", "regiao", "series", "repeticoes", "duracao", "frequencia", "carga", "orientacoes"]
      .every((campo) => typeof valor[campo] === "string") &&
    ["intervalo", "progressao", "regressao"]
      .every((campo) => valor[campo] === undefined || typeof valor[campo] === "string");
}

export function lerPrescricao(dados: Json) {
  if (!objeto(dados) || typeof dados["Plano"] !== "string") return null;
  const prescricao = objeto(dados["prescricao"]) ? dados["prescricao"] : null;
  const itens = prescricao?.["itens"];
  const versaoAnteriorId = prescricao?.["versao_anterior_id"];
  return {
    texto: dados["Plano"],
    itens: Array.isArray(itens) && itens.every(exercicioValido) ? itens : null,
    versaoAnteriorId: typeof versaoAnteriorId === "string" ? versaoAnteriorId : null,
  };
}
