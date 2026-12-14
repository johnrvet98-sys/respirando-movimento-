import type { Campo, Secao, TipoCampo } from "@/lib/avaliacao";

export function usaOpcoes(tipo: TipoCampo): boolean {
  return tipo === "escolha_unica" || tipo === "multipla_escolha";
}

export function limparPergunta(pergunta: Campo): Campo {
  const { opcoes, observacao, ...campo } = pergunta;
  return {
    ...campo,
    rotulo: campo.rotulo.trim(),
    ...(observacao && { observacao: true }),
    ...(usaOpcoes(campo.tipo) && {
      opcoes: [...new Set((opcoes ?? []).map((opcao) => opcao.trim()).filter(Boolean))],
    }),
  };
}

export function problemaPergunta(pergunta: Campo): string | null {
  if (!pergunta.rotulo.trim()) return "Escreva o enunciado da pergunta.";
  if (usaOpcoes(pergunta.tipo) && !pergunta.opcoes?.some((opcao) => opcao.trim())) {
    return "Inclua pelo menos uma opção de resposta.";
  }
  return null;
}

export function limparEstrutura(secoes: Secao[]): Secao[] {
  return secoes.map((secao) => ({
    ...secao,
    titulo: secao.titulo.trim(),
    campos: secao.campos.filter((c) => c.rotulo.trim()).map(limparPergunta),
  }));
}
