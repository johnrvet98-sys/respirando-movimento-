import { describe, expect, it } from "vitest";
import { camposFaltando, observacaoId, parseEstrutura, sanitizarRespostas } from "@/lib/avaliacao";

const escala = "campo-dor";
const observacaoDor = observacaoId(escala);
const secoes = parseEstrutura([
  {
    id: "sessao", titulo: "Avaliação",
    campos: [
      { id: escala, rotulo: "Nível da dor", tipo: "escala_0_10", obrigatorio: true, observacao: true },
      { id: "confirmacao", rotulo: "Sentiu desconforto?", tipo: "sim_nao", obrigatorio: true },
    ],
  },
]);

describe("perguntas com observação", () => {
  it("carrega modelos novos e mantém os modelos antigos sem observação", () => {
    expect(secoes[0]?.campos[0]?.observacao).toBe(true);
    expect(secoes[0]?.campos[1]?.observacao).toBeUndefined();
    expect(sanitizarRespostas(secoes, { [escala]: 0, confirmacao: false })).toEqual({ [escala]: 0, confirmacao: false });
  });

  it("preserva apenas observações habilitadas no modelo e limita a nota", () => {
    const resposta = sanitizarRespostas(secoes, {
      [escala]: 0, confirmacao: false, [observacaoDor]: "  " + "a".repeat(5100),
      [observacaoId("confirmacao")]: "campo sem observação",
      [observacaoId("campo-inexistente")]: "campo ausente",
    });
    expect(resposta).toEqual({ [escala]: 0, confirmacao: false, [observacaoDor]: "a".repeat(5000) });
    expect(camposFaltando(secoes, resposta)).toEqual([]);
  });

  it("não usa a observação ou um valor vazio como resposta obrigatória", () => {
    for (const respostaInvalida of [null, "", "  ", false, []]) {
      const resposta = sanitizarRespostas(secoes, { [escala]: respostaInvalida, confirmacao: false, [observacaoDor]: "Nota" });
      expect(camposFaltando(secoes, resposta)).toEqual(["Nível da dor"]);
      expect(resposta[observacaoDor]).toBe("Nota");
    }
  });
});
