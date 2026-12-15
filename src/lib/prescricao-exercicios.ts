import type { Json } from "@/integrations/supabase/types";
import { camposFaltando, parseEstrutura, respostaVazia, sanitizarRespostas, type Campo, type Respostas, type Secao } from "@/lib/avaliacao";
import { limparPergunta, problemaPergunta } from "@/lib/editor-pergunta";

export const chavePerguntasExercicio = "Perguntas do exercício";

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
  perguntas?: Campo[];
  respostas?: Respostas;
};

export function secoesDoExercicio(perguntas: Campo[]): Secao[] {
  return [{ id: "perguntas", titulo: "Respostas internas", campos: perguntas }];
}

export function lerPerguntasDaBiblioteca(conteudo: Json): Campo[] {
  if (!objeto(conteudo)) return [];
  return lerCamposPerguntas(conteudo[chavePerguntasExercicio]);
}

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
    if (item.perguntas?.length) {
      const erro = item.perguntas.map(problemaPergunta).find(Boolean);
      if (erro) return `${item.nome.trim()} · ${erro}`;
      const secoes = secoesDoExercicio(item.perguntas.map(limparPergunta));
      const respostas = sanitizarRespostas(secoes, item.respostas);
      if (Object.values(respostas).some((valor) => !respostaVazia(valor))) {
        const faltando = camposFaltando(secoes, respostas);
        if (faltando.length) return `${item.nome.trim()} · Preencha: ${faltando.join(", ")}.`;
      }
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
    prescricao: { itens: itens.map(prepararExercicio), versao_anterior_id: versaoAnteriorId },
  };
}

function prepararExercicio({ perguntas, respostas, ...exercicio }: ExercicioPrescrito): ExercicioPrescrito {
  if (!perguntas?.length) return exercicio;
  const campos = perguntas.map(limparPergunta);
  const validas = sanitizarRespostas(secoesDoExercicio(campos), respostas);
  return {
    ...exercicio,
    perguntas: campos,
    ...(Object.values(validas).some((valor) => !respostaVazia(valor)) ? { respostas: validas } : {}),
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

function lerExercicio(exercicio: ExercicioPrescrito): ExercicioPrescrito {
  const campos = lerCamposPerguntas(exercicio.perguntas);
  const { perguntas: _perguntas, respostas, ...dados } = exercicio;
  return prepararExercicio({ ...dados, perguntas: campos, ...(respostas ? { respostas } : {}) });
}

function lerCamposPerguntas(campos: unknown): Campo[] {
  return parseEstrutura([{ id: "perguntas", titulo: "Respostas internas", campos }])[0]?.campos ?? [];
}

export function lerPrescricao(dados: Json) {
  if (!objeto(dados) || typeof dados["Plano"] !== "string") return null;
  const prescricao = objeto(dados["prescricao"]) ? dados["prescricao"] : null;
  const itens = prescricao?.["itens"];
  const versaoAnteriorId = prescricao?.["versao_anterior_id"];
  return {
    texto: dados["Plano"],
    itens: Array.isArray(itens) && itens.every(exercicioValido) ? itens.map(lerExercicio) : null,
    versaoAnteriorId: typeof versaoAnteriorId === "string" ? versaoAnteriorId : null,
  };
}
