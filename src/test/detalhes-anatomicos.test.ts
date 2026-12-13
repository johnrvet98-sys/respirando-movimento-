import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PersonagemCorporal } from "@/components/PersonagemCorporal";
import { lerDetalhesAnatomicos } from "@/lib/detalhes-anatomicos";
import { montarFigura, interpolarFigura, projetarPonto } from "@/lib/figura-corporal";
import { enquadrarPonto, zoomMaximoAnatomico } from "@/lib/enquadramento-anatomico";
import { pontosCorporais } from "@/lib/mapa-corporal";

describe("Malha anatômica adaptada", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renderiza a figura procedural e mantém os pontos selecionáveis após falha de rede", async () => {
    const requisitar = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", requisitar);
    const limpar = vi.fn();
    const indisponivel = vi.fn();
    const selecionar = vi.fn();
    const girar = vi.fn();
    const contexto = {
      scale: vi.fn(), clearRect: limpar, beginPath: vi.fn(), ellipse: vi.fn(),
      fill: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), stroke: vi.fn(),
    };
    const obterContexto = (tipo: string) => tipo === "2d" ? contexto : null;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      obterContexto as typeof HTMLCanvasElement.prototype.getContext,
    );
    render(createElement(PersonagemCorporal, {
      angulo: 0, zoom: 1, alvo: undefined, selecionados: [], desabilitado: false,
      onGirar: girar, onIndisponivel: indisponivel, onSelecionar: selecionar,
    }));
    const cabeca = await screen.findByRole("button", { name: "Anterior · Cabeça · Central" });
    await waitFor(() => expect(limpar).toHaveBeenCalled());
    expect(requisitar).toHaveBeenCalledWith("/modelos/corpo-anatomico-v1.json", expect.anything());
    expect(indisponivel).not.toHaveBeenCalled();
    fireEvent.click(cabeca);
    expect(selecionar).toHaveBeenCalledWith("Anterior · Cabeça · Central");
    const area = screen.getByRole("group", { name: "Modelo corporal. Use as setas esquerda e direita para girar." });
    fireEvent.keyDown(area, { key: "ArrowLeft" });
    expect(girar).toHaveBeenCalledWith(345);
    fireEvent.keyDown(area, { key: "ArrowRight" });
    expect(girar).toHaveBeenCalledWith(15);
    fireEvent.keyDown(cabeca, { key: "ArrowDown" });
    expect(girar).toHaveBeenCalledTimes(2);
  });

  it("mantém o alvo lateral no centro em zoom máximo e o corpo centralizado em tamanho normal", () => {
    const pulso = pontosCorporais.find((ponto) => ponto.nome === "Anterior · Punho · Direita")!;
    const angulo = Math.PI / 4;
    const posicao = montarFigura(pulso).posicao(pulso);
    const alvo = { x: posicao[0] * Math.cos(angulo) + posicao[2] * Math.sin(angulo), y: posicao[1] };
    const centro = { x: 0, y: 0 };
    const focoNormal = enquadrarPonto(1, centro, alvo);
    expect(focoNormal).toEqual(centro);
    const foco = enquadrarPonto(zoomMaximoAnatomico, centro, alvo);
    const [x, y] = projetarPonto(posicao, angulo, zoomMaximoAnatomico, 360, 470, foco);
    expect(x).toBeCloseTo(180);
    expect(y).toBeCloseTo(243, 0);
  });

  it("lê os detalhes locais e preserva topologia e marcadores ao articular os 32 pontos", () => {
    const dados: unknown = JSON.parse(readFileSync(resolve("public/modelos/corpo-anatomico-v1.json"), "utf8"));
    const detalhes = lerDetalhesAnatomicos(dados);
    expect(detalhes).not.toBeNull();
    const repouso = montarFigura(undefined, detalhes);
    const esquematica = montarFigura();
    expect(repouso.faces.length).toBeGreaterThan(esquematica.faces.length);
    expect(interpolarFigura(esquematica, repouso, 0.1)).toBe(repouso);
    for (const ponto of pontosCorporais) {
      const figura = montarFigura(ponto, detalhes);
      expect(figura.faces).toHaveLength(repouso.faces.length);
      expect(figura.posicao(ponto)).toEqual(montarFigura(ponto).posicao(ponto));
      expect(figura.faces.every(({ vertices }) => vertices.every((vertice) => vertice.every(Number.isFinite)))).toBe(true);
    }
  });

  it("empacota os 32 marcadores e animações do modelo texturizado sem recursos externos", () => {
    const arquivo = readFileSync(resolve("public/modelos/corpo-texturizado-v1.glb"));
    expect(arquivo.toString("ascii", 0, 4)).toBe("glTF");
    expect(arquivo.readUInt32LE(4)).toBe(2);
    expect(arquivo.readUInt32LE(8)).toBe(arquivo.length);
    const dados = JSON.parse(arquivo.toString("utf8", 20, 20 + arquivo.readUInt32LE(12))) as {
      nodes: { name?: string }[];
      animations: { name?: string }[];
      images: { bufferView?: number; uri?: string }[];
      buffers: { uri?: string }[];
    };
    expect(dados.animations.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["repouso", ...pontosCorporais.map((_, i) => `regiao:${i}`)]),
    );
    expect(dados.nodes.map(({ name }) => name)).toEqual(
      expect.arrayContaining(pontosCorporais.map((_, i) => `ponto_${i}`)),
    );
    expect(dados.images.length).toBeGreaterThan(0);
    expect(dados.images.every(({ bufferView, uri }) => bufferView !== undefined && !uri)).toBe(true);
    expect(dados.buffers.every(({ uri }) => !uri)).toBe(true);
  });

  it("recusa detalhes com índices fora da malha", () => {
    const parte = [[0, 0, 0], [0, 0, 127], [0, 1, 0, 0]];
    expect(lerDetalhesAnatomicos({ cabeca: [parte], mao: [parte] })).toBeNull();
  });
});
