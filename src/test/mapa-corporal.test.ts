import { describe, expect, it } from "vitest";
import { montarFigura, interpolarFigura, projetarPonto } from "@/lib/figura-corporal";
import { pontosCorporais, pontosVisiveis } from "@/lib/mapa-corporal";

describe("Mapa corporal em 3D", () => {
  it("preserva os 32 rótulos e a lateralidade gravada no prontuário", () => {
    const nomes = pontosCorporais.map(({ nome }) => nome);
    expect(new Set(nomes).size).toBe(32);
    expect(nomes).toContain("Anterior · Tórax · Central");
    expect(nomes).toContain("Posterior · Dorso torácico · Central");
    expect(nomes).toContain("Posterior · Lombar · Central");
    for (const lado of ["Direita", "Esquerda"]) {
      const cartografia = pontosCorporais.filter((p) => p.regiao === "Ombro" && p.lateralidade === lado);
      expect(cartografia).toHaveLength(2);
      expect(cartografia.map(({ coordenada }) => coordenada[0])).toEqual(lado === "Direita" ? [-0.34, -0.34] : [0.34, 0.34]);
    }
  });

  it("mantém visíveis os pontos da face ou lateral voltada ao observador", () => {
    const faces = [
      { angulo: 0, lado: "Anterior", propriedade: "vista", quantidade: 16 },
      { angulo: Math.PI, lado: "Posterior", propriedade: "vista", quantidade: 16 },
      { angulo: Math.PI / 2, lado: "Direita", propriedade: "lateralidade", quantidade: 12 },
      { angulo: 3 * Math.PI / 2, lado: "Esquerda", propriedade: "lateralidade", quantidade: 12 },
    ] as const;
    for (const { angulo, lado, propriedade, quantidade } of faces) {
      const visiveis = pontosVisiveis(angulo);
      expect(visiveis).toHaveLength(quantidade);
      expect(visiveis.every((ponto) => ponto[propriedade] === lado)).toBe(true);
    }
  });

  it("mantém a malha e os pontos projetáveis em todas as poses", () => {
    const repouso = montarFigura();
    const todosProjetaveis = pontosCorporais.every((ponto) => {
      const pose = montarFigura(ponto);
      const parcial = interpolarFigura(repouso, pose, 0.4);
      const angulo = ponto.vista === "Anterior" ? 0 : Math.PI;
      return pose.faces.length === repouso.faces.length
        && parcial.faces.every((face) => face.vertices.every((vertices) => vertices.every(Number.isFinite)))
        && projetarPonto(parcial.posicao(ponto), angulo, 1.45, 360, 470, { x: 0, y: 0 }).every(Number.isFinite);
    });
    expect(todosProjetaveis).toBe(true);
  });
});
