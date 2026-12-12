import { createElement } from "react";
import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemonstracaoClinicaRascunho } from "@/components/DemonstracaoClinicaRascunho";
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

  it("distingue as 30 fichas ilustradas, as três regiões e o fluxo de relato", () => {
    const testes = conteudos.filter(({ categoria }) => categoria === "Testes especiais");
    expect(testes).toHaveLength(34);
    const posicoes: string[] = [];
    const regioes: string[] = [];
    const fluxos: string[] = [];

    for (const { categoria, regiao, titulo } of testes) {
      const quadros = localizarDemonstracaoClinica(categoria, regiao, titulo);
      expect(quadros, titulo).toBeDefined();
      if (!quadros) continue;
      expect(quadros).toHaveLength(1);
      const [quadro] = quadros;
      expect(quadro.legenda).toMatch(/\S/);
      if ("etapas" in quadro) fluxos.push(titulo);
      else if ("somenteRegiao" in quadro && quadro.somenteRegiao) regioes.push(titulo);
      else posicoes.push(titulo);
    }

    expect(posicoes).toHaveLength(30);
    expect(regioes.sort()).toEqual(["Estresse em valgo", "Estresse em varo", "Spurling"]);
    expect(fluxos).toEqual(["Valsalva"]);
  });

  it("apresenta Valsalva como fluxo de relato, sem posição ou instrução de execução", () => {
    const quadro = localizarDemonstracaoClinica("Testes especiais", "Coluna", "Valsalva")?.[0];
    expect(quadro?.legenda).toMatch(/sem técnica de execução/);
    expect(quadro).not.toHaveProperty("pose");
    expect(quadro).not.toHaveProperty("detalhe");
    expect(quadro && "etapas" in quadro && quadro.etapas.map(({ titulo }) => titulo)).toEqual([
      "Esforço relatado",
      "Sintomas relatados",
      "Avaliação profissional",
    ]);
  });

  it("renderiza o relato de Valsalva como uma sequência acessível", () => {
    const { container, getByRole } = render(
      createElement(DemonstracaoClinicaRascunho, {
        categoria: "Testes especiais",
        regiao: "Coluna",
        titulo: "Valsalva",
      }),
    );
    const fluxo = getByRole("list", { name: "Fluxo do relato clínico" });
    expect(within(fluxo).getAllByRole("listitem")).toHaveLength(3);
    expect(container).toHaveTextContent("Registro do relato clínico · sem técnica de execução");
    expect(container.querySelector("canvas")).toBeNull();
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
