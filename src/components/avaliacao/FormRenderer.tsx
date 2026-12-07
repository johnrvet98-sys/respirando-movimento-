import type { Campo, Respostas, Secao } from "@/lib/avaliacao";
import { respostaTexto } from "@/lib/avaliacao";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function CampoInput({ c, v, onChange }: { c: Campo; v: Respostas[string] | undefined; onChange: (v: Respostas[string]) => void }) {
  switch (c.tipo) {
    case "texto":
      return <Input value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} />;
    case "texto_longo":
      return <Textarea rows={3} value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} />;
    case "numero":
      return (
        <Input
          type="number"
          inputMode="decimal"
          value={typeof v === "number" ? v : ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          className="max-w-40"
        />
      );
    case "data":
      return <Input type="date" value={typeof v === "string" ? v : ""} onChange={(e) => onChange(e.target.value)} className="max-w-48" />;
    case "sim_nao":
      return (
        <div className="flex gap-2">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              type="button"
              onClick={() => onChange(v === b ? null : b)}
              className={`rounded-full border px-4 py-1.5 text-sm ${v === b ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {b ? "Sim" : "Não"}
            </button>
          ))}
        </div>
      );
    case "escolha_unica":
      return (
        <div className="flex flex-wrap gap-2">
          {(c.opcoes ?? []).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => onChange(v === o ? null : o)}
              className={`rounded-full border px-3 py-1.5 text-sm ${v === o ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {o}
            </button>
          ))}
        </div>
      );
    case "multipla_escolha": {
      const arr = Array.isArray(v) ? v : [];
      return (
        <div className="flex flex-wrap gap-2">
          {(c.opcoes ?? []).map((o) => {
            const on = arr.includes(o);
            return (
              <button
                key={o}
                type="button"
                onClick={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])}
                className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#7FA81A] bg-[#8DBA1E] text-white" : "hover:bg-muted"}`}
              >
                {o}
              </button>
            );
          })}
        </div>
      );
    }
    case "escala_0_10":
      return (
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(v === n ? null : n)}
              className={`h-9 w-9 rounded-md border text-sm font-medium ${
                v === n ? "border-primary bg-primary text-primary-foreground" : n >= 7 ? "hover:bg-red-50" : n >= 4 ? "hover:bg-amber-50" : "hover:bg-green-50"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      );
  }
}

export function FormRenderer({
  secoes,
  respostas,
  onChange,
}: {
  secoes: Secao[];
  respostas: Respostas;
  onChange: (r: Respostas) => void;
}) {
  return (
    <div className="space-y-6">
      {secoes.map((s) => (
        <section key={s.id} className="rounded-2xl border bg-card p-5 shadow-card">
          <h3 className="mb-4 font-semibold text-primary">{s.titulo}</h3>
          <div className="space-y-5">
            {s.campos.map((c) => (
              <div key={c.id} className="space-y-2">
                <div className="text-sm font-medium">
                  {c.rotulo}
                  {c.obrigatorio && <span className="text-destructive"> *</span>}
                </div>
                {c.ajuda && <div className="text-xs text-muted-foreground">{c.ajuda}</div>}
                <CampoInput c={c} v={respostas[c.id]} onChange={(v) => onChange({ ...respostas, [c.id]: v })} />
              </div>
            ))}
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
            {s.campos.map((c) => (
              <div key={c.id} className={c.tipo === "texto_longo" ? "sm:col-span-2" : ""}>
                <dt className="text-xs text-muted-foreground">{c.rotulo}</dt>
                <dd className="whitespace-pre-wrap text-sm">{respostaTexto(c, respostas[c.id])}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
