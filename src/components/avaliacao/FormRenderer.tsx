import { useId, type AriaAttributes } from "react";
import type { Campo, Respostas, Secao } from "@/lib/avaliacao";
import { observacaoId, respostaTexto } from "@/lib/avaliacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type CampoInputProps = {
  c: Campo;
  v: Respostas[string] | undefined;
  onChange: (v: Respostas[string]) => void;
  id: string;
  a11y: AriaAttributes;
};

function CampoInput({ c, v, onChange, id, a11y }: CampoInputProps) {
  const grupo = { ...a11y, role: "group", tabIndex: a11y["aria-invalid"] ? -1 : undefined };
  const botao = "min-h-11 max-w-full break-words rounded-lg border px-3 py-2 text-left text-sm transition hover:bg-muted focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:font-semibold aria-pressed:text-rm-blue-deep";
  switch (c.tipo) {
    case "texto":
      return <Input id={id} {...a11y} value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} />;
    case "texto_longo":
      return <Textarea id={id} {...a11y} rows={3} value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} />;
    case "numero":
      return (
        <Input
          id={id}
          {...a11y}
          type="number"
          step="any"
          inputMode="decimal"
          value={typeof v === "number" ? v : ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          className="max-w-40"
        />
      );
    case "data":
      return <Input id={id} {...a11y} type="date" value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} className="max-w-48" />;
    case "sim_nao":
      return (
        <div {...grupo} className="flex gap-2 rounded-md">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              type="button"
              onClick={() => onChange(v === b ? null : b)}
              aria-pressed={v === b}
              className={botao}
            >
              {b ? "Sim" : "Não"}
            </button>
          ))}
        </div>
      );
    case "escolha_unica":
      return (
        <div {...grupo} className="flex flex-wrap gap-2 rounded-md">
          {(c.opcoes ?? []).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => onChange(v === o ? null : o)}
              aria-pressed={v === o}
              className={botao}
            >
              {o}
            </button>
          ))}
        </div>
      );
    case "multipla_escolha": {
      const arr = Array.isArray(v) ? v : [];
      return (
        <div {...grupo} className="flex flex-wrap gap-2 rounded-md">
          {(c.opcoes ?? []).map((o) => {
            const on = arr.includes(o);
            return (
              <button
                key={o}
                type="button"
                onClick={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])}
                aria-pressed={on}
                className={botao}
              >
                {o}
              </button>
            );
          })}
        </div>
      );
    }
    case "escala_0_10": {
      const nota = typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10 ? v : null;
      return (
        <div className="max-w-md rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
              {nota === null ? "Sem resposta" : `${nota}/10`}
            </span>
            {nota === null
              ? <Button type="button" variant="outline" size="sm" onClick={() => onChange(0)}>Marcar 0</Button>
              : <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>Limpar resposta</Button>}
          </div>
          <input
            id={id}
            {...a11y}
            type="range"
            min={0}
            max={10}
            step={1}
            value={nota ?? 0}
            aria-valuetext={nota === null ? "Sem resposta" : `${nota} de 10`}
            onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
            onClick={(e) => { if (nota === null) onChange(e.currentTarget.valueAsNumber); }}
            onKeyDown={(e) => {
              if (nota === null && (e.key === "Home" || e.key === "ArrowLeft" || e.key === "ArrowDown")) onChange(0);
            }}
            className="block h-11 w-full cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          <div aria-hidden="true" className="flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>0</span><span>5</span><span>10</span>
          </div>
        </div>
      );
    }
  }
}

export function FormRenderer({
  secoes,
  respostas,
  onChange,
  invalidos,
}: {
  secoes: Secao[];
  respostas: Respostas;
  onChange: (r: Respostas) => void;
  invalidos?: ReadonlySet<string>;
}) {
  const base = useId();
  return (
    <div className="space-y-6">
      {secoes.map((s) => (
        <section key={s.id} className="card-elegant p-4 sm:p-5">
          <h3 className="mb-4 font-semibold text-primary">{s.titulo}</h3>
          <div className="space-y-5">
            {s.campos.map((c) => {
              const id = `${base}-${s.id}-${c.id}`;
              const texto = c.tipo === "texto" || c.tipo === "texto_longo" || c.tipo === "numero" || c.tipo === "data";
              const observacao = c.observacao ? respostas[observacaoId(c.id)] : undefined;
              const invalido = invalidos?.has(c.id) ?? false;
              const rotulo = (
                <>
                  {c.rotulo}
                  {c.obrigatorio && <span className="text-destructive" aria-hidden="true"> *</span>}
                </>
              );
              const descricao = [c.ajuda && `${id}-ajuda`, invalido && `${id}-erro`].filter(Boolean).join(" ");
              return (
                <div key={c.id} data-campo-id={c.id} className="space-y-2">
                  {texto || c.tipo === "escala_0_10"
                    ? <label id={`${id}-rotulo`} htmlFor={id} className="block text-sm font-medium">{rotulo}</label>
                    : <div id={`${id}-rotulo`} className="text-sm font-medium">{rotulo}</div>}
                  {c.ajuda && <p id={`${id}-ajuda`} className="text-sm text-muted-foreground">{c.ajuda}</p>}
                  <CampoInput
                    c={c}
                    id={id}
                    a11y={{
                      "aria-labelledby": `${id}-rotulo`,
                      "aria-describedby": descricao || undefined,
                      "aria-invalid": invalido || undefined,
                      "aria-required": texto && c.obrigatorio ? true : undefined,
                    }}
                    v={respostas[c.id]}
                    onChange={(v) => onChange({ ...respostas, [c.id]: v })}
                  />
                  {invalido && <p id={`${id}-erro`} className="text-sm font-medium text-destructive">Preencha este campo obrigatório.</p>}
                  {c.observacao && (
                    <div className="space-y-1.5">
                      <label id={`${id}-observacao-rotulo`} htmlFor={`${id}-observacao`} className="block text-sm font-medium">
                        Observação (opcional)
                      </label>
                      <Textarea
                        id={`${id}-observacao`}
                        aria-labelledby={`${id}-observacao-rotulo ${id}-rotulo`}
                        rows={2}
                        maxLength={5000}
                        value={typeof observacao === "string" ? observacao : ""}
                        onChange={(e) => onChange({ ...respostas, [observacaoId(c.id)]: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function AvaliacaoLeitura({ secoes, respostas }: { secoes: Secao[]; respostas: Respostas }) {
  return (
    <div className="space-y-5">
      {secoes.map((s) => (
        <section key={s.id}>
          <h3 className="mb-2 border-b pb-1 text-sm font-semibold uppercase tracking-wide text-primary">{s.titulo}</h3>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {s.campos.map((c) => {
              const observacao = c.observacao ? respostas[observacaoId(c.id)] : undefined;
              return (
                <div key={c.id} className={c.tipo === "texto_longo" ? "sm:col-span-2" : ""}>
                  <dt className="text-xs text-muted-foreground">{c.rotulo}</dt>
                  <dd className="whitespace-pre-wrap break-words text-sm">
                    {respostaTexto(c, respostas[c.id])}
                    {typeof observacao === "string" && observacao.trim() && (
                      <p className="mt-1"><span className="font-medium">Observação</span><br />{observacao}</p>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
