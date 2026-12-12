import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { lerDetalhesAnatomicos, type DetalhesAnatomicos } from "@/lib/detalhes-anatomicos";
import { desenharFigura, interpolarFigura, montarFigura, projetarPonto } from "@/lib/figura-corporal";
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

type Quadro = { modelo: ReturnType<typeof montarFigura>; angulo: number; zoom: number; foco: number };

export function PersonagemCorporal({
  angulo, zoom, alvo, selecionados, desabilitado, onSelecionar, onGirar, onIndisponivel,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marcadores = useRef(new Map<string, HTMLButtonElement>());
  const arrasto = useRef<{ x: number; angulo: number } | null>(null);
  const giro = radianos(angulo);
  const [detalhes, setDetalhes] = useState<DetalhesAnatomicos | null>(null);
  const modelo = useMemo(() => montarFigura(alvo, detalhes), [alvo, detalhes]);
  const quadro = useRef<Quadro>({ modelo, angulo: giro, zoom, foco: 0 });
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
    const foco = alvo ? modelo.posicao(alvo)[1] * Math.min(1, Math.max(0, (zoom - 1) * 1.6)) : 0;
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
        foco: anterior.foco + (foco - anterior.foco) * t,
      };
      quadro.current = atual;
      desenharFigura(ctx, corpo, atual.angulo, atual.zoom, largura, altura, atual.foco, logo);

      const visiveis = new Set(pontosVisiveis(atual.angulo).map(({ nome }) => nome));
      for (const ponto of pontosCorporais) {
        const botao = marcadores.current.get(ponto.nome);
        if (!botao) continue;
        const [x, y, z] = projetarPonto(corpo.posicao(ponto), atual.angulo, atual.zoom, largura, altura, atual.foco);
        const naTela = x > 12 && x < largura - 12 && y > 12 && y < altura - 12;
        botao.hidden = !naTela || !visiveis.has(ponto.nome);
        botao.style.left = `${100 * x / largura}%`;
        botao.style.top = `${100 * y / altura}%`;
        botao.style.zIndex = String(20 + Math.round(z * 12));
      }
      if (tempo < 1) frame = requestAnimationFrame(desenhar);
    };

    frame = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(frame);
  }, [alvo, giro, logo, modelo, onIndisponivel, zoom]);

  function mover(event: PointerEvent<HTMLCanvasElement>) {
    if (!arrasto.current) return;
    const proximo = arrasto.current.angulo + (event.clientX - arrasto.current.x) * 1.25;
    onGirar((Math.round(proximo) % 360 + 360) % 360);
  }

  return (
    <div className="relative mx-auto aspect-[36/47] w-full max-w-xs overflow-hidden rounded-xl border bg-linear-to-b from-white to-rm-blue-soft/60">
      <canvas
        ref={canvas}
        className="block size-full touch-pan-y cursor-grab active:cursor-grabbing"
        width={largura}
        height={altura}
        aria-hidden="true"
        onPointerDown={(event) => {
          if (desabilitado || event.button !== 0) return;
          arrasto.current = { x: event.clientX, angulo };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={mover}
        onLostPointerCapture={() => { arrasto.current = null; }}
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
