import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { lerDetalhesAnatomicos, type DetalhesAnatomicos } from "@/lib/detalhes-anatomicos";
import { desenharFigura, interpolarFigura, montarFigura, projetarPonto } from "@/lib/figura-corporal";
import { enquadrarPonto, normalizarGiro } from "@/lib/enquadramento-anatomico";
import type { VisualizadorAnatomico } from "@/lib/visualizador-anatomico";
import { pontosCorporais, pontosVisiveis, type PontoCorporal } from "@/lib/mapa-corporal";

const largura = 360;
const altura = 470;
const radianos = (graus: number) => graus * Math.PI / 180;

type Props = {
  angulo: number;
  zoom: number;
  alvo: PontoCorporal | undefined;
  selecionados: readonly string[];
  desabilitado: boolean;
  onSelecionar: (nome: string) => void;
  onGirar: (graus: number) => void;
  onIndisponivel: () => void;
};

type ProjecaoMarcador = { x: number; y: number; profundidade: number };

function posicionarMarcadores(
  elementos: Map<string, HTMLButtonElement>,
  canvas: HTMLCanvasElement,
  angulo: number,
  projetar: (ponto: PontoCorporal, indice: number) => ProjecaoMarcador | null,
) {
  const margemX = 14 / (canvas.clientWidth || largura);
  const margemY = 14 / (canvas.clientHeight || altura);
  const visiveis = new Set(pontosVisiveis(angulo).map(({ nome }) => nome));
  for (const [indice, ponto] of pontosCorporais.entries()) {
    const botao = elementos.get(ponto.nome);
    if (!botao) continue;
    const posicao = projetar(ponto, indice);
    if (!posicao) {
      botao.hidden = true;
      continue;
    }
    const { x, y, profundidade } = posicao;
    const naTela = x > margemX && x < 1 - margemX && y > margemY && y < 1 - margemY;
    botao.hidden = !naTela || !visiveis.has(ponto.nome);
    botao.style.left = `${100 * x}%`;
    botao.style.top = `${100 * y}%`;
    botao.style.zIndex = String(20 + Math.round(profundidade * 12));
  }
}

type Quadro = { modelo: ReturnType<typeof montarFigura>; angulo: number; zoom: number; foco: { x: number; y: number } };

export function PersonagemCorporal({
  angulo, zoom, alvo, selecionados, desabilitado, onSelecionar, onGirar, onIndisponivel,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const canvasTexturizado = useRef<HTMLCanvasElement>(null);
  const visualizador = useRef<VisualizadorAnatomico | null>(null);
  const [texturizado, setTexturizado] = useState(false);
  const marcadores = useRef(new Map<string, HTMLButtonElement>());
  const arrasto = useRef<{ id: number; x: number; angulo: number; largura: number } | null>(null);
  const giro = radianos(angulo);
  const indiceAlvo = alvo ? pontosCorporais.findIndex((ponto) => ponto.nome === alvo.nome) : -1;
  const vistaAtual = useRef({ angulo: giro, zoom, alvo: indiceAlvo < 0 ? null : indiceAlvo });
  const [detalhes, setDetalhes] = useState<DetalhesAnatomicos | null>(null);
  const modelo = useMemo(() => montarFigura(alvo, detalhes), [alvo, detalhes]);
  const quadro = useRef<Quadro>({ modelo, angulo: giro, zoom, foco: { x: 0, y: 0 } });
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const imagem = new Image();
    imagem.onload = () => setLogo(imagem);
    imagem.src = "/logo.png";
    return () => { imagem.onload = null; };
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    void fetch("/modelos/corpo-anatomico-v1.json", { signal: controle.signal })
      .then((resposta) => resposta.ok ? resposta.json() as Promise<unknown> : null)
      .then((dados) => {
        if (!controle.signal.aborted) setDetalhes(lerDetalhesAnatomicos(dados));
      })
      .catch(() => { /* A figura procedural permanece disponível. */ });
    return () => controle.abort();
  }, []);

  useEffect(() => {
    const elemento = canvasTexturizado.current;
    if (!elemento) return;
    const controle = new AbortController();
    void import("@/lib/visualizador-anatomico")
      .then(({ carregarVisualizadorAnatomico }) => carregarVisualizadorAnatomico(elemento, {
        signal: controle.signal,
        aoDesenhar: () => {
          const instancia = visualizador.current;
          if (instancia) posicionarMarcadores(marcadores.current, elemento, vistaAtual.current.angulo,
            (_, indice) => instancia.projetarPonto(indice));
        },
        aoPerderContexto: () => {
          visualizador.current = null;
          setTexturizado(false);
        },
      }))
      .then((instancia) => {
        if (controle.signal.aborted) {
          instancia.descartar();
          return;
        }
        visualizador.current = instancia;
        instancia.desenhar(vistaAtual.current);
        setTexturizado(true);
      })
      .catch(() => { /* O modelo alternativo permanece disponível. */ });
    return () => {
      controle.abort();
      visualizador.current?.descartar();
      visualizador.current = null;
    };
  }, []);

  useEffect(() => {
    vistaAtual.current = { angulo: giro, zoom, alvo: indiceAlvo < 0 ? null : indiceAlvo };
    visualizador.current?.desenhar(vistaAtual.current);
  }, [giro, indiceAlvo, zoom]);

  useEffect(() => {
    if (texturizado) return;
    const elemento = canvas.current;
    const ctx = elemento?.getContext("2d");
    if (!elemento || !ctx) {
      onIndisponivel();
      return;
    }

    const escala = Math.min(2, window.devicePixelRatio || 1);
    elemento.width = largura * escala;
    elemento.height = altura * escala;
    ctx.scale(escala, escala);
    const anterior = quadro.current;
    const diferenca = Math.atan2(Math.sin(giro - anterior.angulo), Math.cos(giro - anterior.angulo));
    const posicao = alvo ? modelo.posicao(alvo) : null;
    const foco = enquadrarPonto(zoom, { x: 0, y: 0 }, posicao ? {
      x: posicao[0] * Math.cos(giro) + posicao[2] * Math.sin(giro),
      y: posicao[1],
    } : undefined);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duracao = reduzido || arrasto.current ? 0 : 280;
    let inicio: number | undefined;
    let frame: number;

    const desenhar = (agora: number) => {
      inicio ??= agora;
      const tempo = duracao ? Math.min(1, (agora - inicio) / duracao) : 1;
      const t = 1 - (1 - tempo) ** 3;
      const corpo = anterior.modelo === modelo || tempo === 1 ? modelo : interpolarFigura(anterior.modelo, modelo, t);
      const atual = {
        modelo: corpo,
        angulo: anterior.angulo + diferenca * t,
        zoom: anterior.zoom + (zoom - anterior.zoom) * t,
        foco: {
          x: anterior.foco.x + (foco.x - anterior.foco.x) * t,
          y: anterior.foco.y + (foco.y - anterior.foco.y) * t,
        },
      };
      quadro.current = atual;
      desenharFigura(ctx, corpo, atual.angulo, atual.zoom, largura, altura, atual.foco, logo);

      posicionarMarcadores(marcadores.current, elemento, atual.angulo, (ponto) => {
        const [x, y, profundidade] = projetarPonto(corpo.posicao(ponto), atual.angulo, atual.zoom, largura, altura, atual.foco);
        return { x: x / largura, y: y / altura, profundidade };
      });
      if (tempo < 1) frame = requestAnimationFrame(desenhar);
    };

    frame = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(frame);
  }, [alvo, giro, logo, modelo, onIndisponivel, texturizado, zoom]);

  function mover(event: PointerEvent<HTMLDivElement>) {
    const inicio = arrasto.current;
    if (!inicio || event.pointerId !== inicio.id) return;
    const proximo = inicio.angulo + (event.clientX - inicio.x) * 360 / inicio.largura;
    onGirar(normalizarGiro(proximo));
  }

  function finalizarArrasto(event: PointerEvent<HTMLDivElement>) {
    if (arrasto.current?.id === event.pointerId) arrasto.current = null;
  }

  return (
    <div
      data-modelo={texturizado ? "texturizado" : "esquemático"}
      role="group"
      aria-label="Modelo corporal. Use as setas esquerda e direita para girar."
      tabIndex={desabilitado ? -1 : 0}
      className="relative mx-auto aspect-[36/47] w-full max-w-xs overflow-hidden rounded-xl border bg-linear-to-b from-white to-rm-blue-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      onKeyDown={(event) => {
        if (desabilitado || event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        onGirar(normalizarGiro(angulo + (event.key === "ArrowRight" ? 15 : -15)));
      }}
      onPointerDown={(event) => {
        if (desabilitado || arrasto.current || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
        arrasto.current = {
          id: event.pointerId, x: event.clientX, angulo,
          largura: event.currentTarget.clientWidth || largura,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={mover}
      onPointerUp={finalizarArrasto}
      onPointerCancel={finalizarArrasto}
      onLostPointerCapture={finalizarArrasto}
    >
      <canvas
        ref={canvas}
        className={`block size-full touch-pan-y cursor-grab active:cursor-grabbing ${texturizado ? "invisible" : ""}`}
        width={largura}
        height={altura}
        aria-hidden="true"
      />
      <canvas
        ref={canvasTexturizado}
        className={`absolute inset-0 size-full touch-pan-y cursor-grab active:cursor-grabbing ${texturizado ? "" : "invisible"}`}
        width={largura}
        height={altura}
        aria-hidden="true"
      />
      {pontosCorporais.map((ponto) => {
        const selecionado = selecionados.includes(ponto.nome);
        return (
          <button
            key={ponto.nome}
            ref={(elemento) => {
              if (elemento) marcadores.current.set(ponto.nome, elemento);
              else marcadores.current.delete(ponto.nome);
            }}
            type="button"
            className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:size-7"
            style={{ backgroundColor: selecionado ? "var(--destructive)" : "var(--primary)" }}
            aria-label={ponto.nome}
            aria-pressed={selecionado}
            title={ponto.nome}
            disabled={desabilitado}
            hidden
            onClick={() => onSelecionar(ponto.nome)}
          />
        );
      })}
    </div>
  );
}
