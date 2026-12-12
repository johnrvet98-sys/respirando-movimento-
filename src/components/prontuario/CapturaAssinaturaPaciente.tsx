import { useId, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/kit";

export type AssinaturaPacienteRascunho = {
  nome: string;
  papel: "paciente" | "responsavel";
  tracos: number[][];
};

type Props = {
  pacienteNome: string;
  onChange: (valor: AssinaturaPacienteRascunho | null) => void;
  disabled?: boolean;
};

const MAX_TRACOS = 48;
const MAX_PONTOS_POR_TRACO = 384;

function pontosSvg(traco: number[]): string {
  const pontos: string[] = [];
  for (let indice = 0; indice < traco.length - 1; indice += 2) {
    const x = traco[indice];
    const y = traco[indice + 1];
    if (typeof x !== "number" || typeof y !== "number" || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x > 1000 || y < 0 || y > 1000) return "";
    pontos.push(`${x},${y}`);
  }
  return pontos.join(" ");
}

export function imagemAssinaturaPaciente(tracos: unknown): string | null {
  if (!Array.isArray(tracos) || tracos.length > MAX_TRACOS) return null;
  const linhas = tracos.flatMap((traco) => {
    if (!Array.isArray(traco) || traco.length < 4 || traco.length > MAX_PONTOS_POR_TRACO * 2 || traco.length % 2 !== 0) return [];
    const pontos = pontosSvg(traco);
    return pontos ? [`<polyline points="${pontos}" vector-effect="non-scaling-stroke"/>`] : [];
  });
  if (!linhas.length) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" width="600" height="180" fill="none" stroke="#253545" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${linhas.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function CapturaAssinaturaPaciente({ pacienteNome, onChange, disabled }: Props) {
  const id = useId();
  const [papel, setPapel] = useState<AssinaturaPacienteRascunho["papel"]>("paciente");
  const [nomeResponsavel, setNomeResponsavel] = useState("");
  const [tracos, setTracos] = useState<number[][]>([]);
  const [confirmado, setConfirmado] = useState(false);
  const ativo = useRef<number | null>(null);
  const atual = useRef<number[][]>([]);
  const nome = papel === "paciente" ? pacienteNome : nomeResponsavel;
  const temTraco = tracos.some((traco) => traco.length >= 4);

  function invalidar() {
    setConfirmado(false);
    onChange(null);
  }

  function coordenadas(event: PointerEvent<SVGSVGElement>): [number, number] {
    const medida = event.currentTarget.getBoundingClientRect();
    const limitar = (v: number) => Math.min(1000, Math.max(0, Math.round(v * 1000)));
    return [limitar((event.clientX - medida.left) / medida.width), limitar((event.clientY - medida.top) / medida.height)];
  }

  function iniciar(event: PointerEvent<SVGSVGElement>) {
    if (disabled || ativo.current !== null || event.button !== 0 || atual.current.length >= MAX_TRACOS) return;
    invalidar();
    ativo.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    atual.current = [...atual.current, coordenadas(event)];
    setTracos(atual.current);
  }

  function mover(event: PointerEvent<SVGSVGElement>) {
    if (disabled || ativo.current !== event.pointerId) return;
    const anterior = atual.current.at(-1);
    if (!anterior || anterior.length >= MAX_PONTOS_POR_TRACO * 2) return;
    const [x, y] = coordenadas(event);
    if (x === anterior.at(-2) && y === anterior.at(-1)) return;
    atual.current = [...atual.current.slice(0, -1), [...anterior, x, y]];
    setTracos(atual.current);
  }

  function terminar(event: PointerEvent<SVGSVGElement>) {
    if (ativo.current !== event.pointerId) return;
    mover(event);
    ativo.current = null;
    atual.current = atual.current.filter((traco) => traco.length >= 4);
    setTracos(atual.current);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-4" disabled={disabled}>
      <legend className="px-1 text-sm font-semibold">Assinatura manuscrita</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Quem assina">
          <NativeSelect
            value={papel}
            onChange={(event) => {
              setPapel(event.target.value === "responsavel" ? "responsavel" : "paciente");
              atual.current = [];
              setTracos([]);
              invalidar();
            }}
          >
            <option value="paciente">Paciente</option>
            <option value="responsavel">Responsável legal</option>
          </NativeSelect>
        </Field>
        <Field label="Nome completo">
          <Input
            value={nome}
            readOnly={papel === "paciente"}
            maxLength={160}
            onChange={(event) => {
              setNomeResponsavel(event.target.value);
              atual.current = [];
              setTracos([]);
              invalidar();
            }}
          />
        </Field>
      </div>
      <p id={id} className="text-sm text-muted-foreground">Assine com o dedo, uma caneta ou o mouse.</p>
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        role="img"
        aria-label="Área para desenhar a assinatura"
        aria-describedby={id}
        className="h-36 w-full touch-none rounded-lg border border-dashed border-primary/40 bg-white text-rm-blue-deep"
        onPointerDown={iniciar}
        onPointerMove={mover}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        onLostPointerCapture={terminar}
      >
        {tracos.map((traco, indice) => (
          <polyline
            key={indice}
            points={pontosSvg(traco)}
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!tracos.length || disabled}
        onClick={() => {
          atual.current = [];
          setTracos([]);
          invalidar();
        }}
      >
        Limpar assinatura
      </Button>
      <label className="flex items-start gap-2 text-sm">
        <input
          className="mt-1"
          type="checkbox"
          checked={confirmado}
          disabled={!temTraco || !nome.trim() || disabled}
          onChange={(event) => {
            const aceitar = event.target.checked;
            setConfirmado(aceitar);
            onChange(aceitar ? { nome: nome.trim(), papel, tracos: atual.current } : null);
          }}
        />
        Li esta versão e autorizo o registro da minha assinatura manuscrita no prontuário.
      </label>
    </fieldset>
  );
}
