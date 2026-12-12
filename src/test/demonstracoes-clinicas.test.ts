import { describe, expect, it } from "vitest";
import { conteudos } from "@/lib/assistente-conteudos";
import { localizarDemonstracaoClinica } from "@/lib/demonstracoes-clinicas";

describe("Demonstrações da biblioteca editorial", () => {
  it("liga os dois quadros demonstrativos a cada um dos 26 exercícios", () => {
    const exercicios = conteudos.filter(({ categoria }) => categoria === "Exercícios");
    expect(exercicios).toHaveLength(26);
    for (const { categoria, regiao, titulo } of exercicios) {
      const quadros = localizarDemonstracaoClinica(categoria, regiao, titulo);
      expect(
        quadros?.map((quadro) => quadro?.legenda),
        titulo,
      ).toEqual([expect.stringMatching(/\S/), expect.stringMatching(/\S/)]);
    }
  });

  it("distingue as 30 posições, as três regiões e a ficha sem representação", () => {
    const testes = conteudos.filter(({ categoria }) => categoria === "Testes especiais");
    expect(testes).toHaveLength(34);
    const posicoes: string[] = [];
    const regioes: string[] = [];
    const pendentes: string[] = [];

    for (const { categoria, regiao, titulo } of testes) {
      const quadros = localizarDemonstracaoClinica(categoria, regiao, titulo);
      if (!quadros) {
        pendentes.push(titulo);
        continue;
      }
      expect(quadros).toHaveLength(1);
      const [quadro] = quadros;
      expect(quadro.legenda).toMatch(/\S/);
      if ("somenteRegiao" in quadro && quadro.somenteRegiao) regioes.push(titulo);
      else posicoes.push(titulo);
    }

    expect(posicoes).toHaveLength(30);
    expect(regioes.sort()).toEqual(["Estresse em valgo", "Estresse em varo", "Spurling"]);
    expect(pendentes).toEqual(["Valsalva"]);
  });

  it("distingue testes homônimos pela região e mantém outros módulos sem quadros", () => {
    const joelho = localizarDemonstracaoClinica("Testes especiais", "Joelho", "Gaveta anterior");
    const tornozelo = localizarDemonstracaoClinica(
      "Testes especiais",
      "Tornozelo e pé",
      "Gaveta anterior",
    );
    expect(joelho?.[0]).toHaveProperty("pose");
    expect(tornozelo?.[0]).toHaveProperty("detalhe");
    expect(
      localizarDemonstracaoClinica("Protocolos", "Joelho", "Extensão de joelho"),
    ).toBeUndefined();
    expect(localizarDemonstracaoClinica("Exercícios", "Joelho", "constructor")).toBeUndefined();
  });
});
