import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { novoId, TIPOS_CAMPO, type Campo, type Secao, type TipoCampo } from "@/lib/avaliacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/kit";

function mover<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j] as T, c[i] as T];
  return c;
}

const COM_OPCOES: TipoCampo[] = ["escolha_unica", "multipla_escolha"];

/** Editor visual das seções e perguntas de um modelo de avaliação. */
export function ModeloEditor({ secoes, onChange }: { secoes: Secao[]; onChange: (s: Secao[]) => void }) {
  const setSecao = (i: number, patch: Partial<Secao>) => onChange(secoes.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const setCampo = (i: number, j: number, patch: Partial<Campo>) =>
    setSecao(i, { campos: (secoes[i]?.campos ?? []).map((c, k) => (k === j ? { ...c, ...patch } : c)) });

  return (
    <div className="space-y-4">
      {secoes.map((s, i) => (
        <div key={s.id} className="rounded-xl border bg-muted/30 p-4">
          <div className="flex items-center gap-2">
            <Input value={s.titulo} onChange={(e) => setSecao(i, { titulo: e.target.value })} placeholder="Título da seção" className="font-semibold" />
            <Button size="icon" variant="ghost" onClick={() => onChange(mover(secoes, i, -1))} aria-label="Subir seção"><ArrowUp /></Button>
            <Button size="icon" variant="ghost" onClick={() => onChange(mover(secoes, i, 1))} aria-label="Descer seção"><ArrowDown /></Button>
            <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onChange(secoes.filter((_, k) => k !== i))} aria-label="Remover seção">
              <Trash2 />
            </Button>
          </div>

          <div className="mt-3 space-y-2">
            {s.campos.map((c, j) => (
              <div key={c.id} className="rounded-lg border bg-card p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Input value={c.rotulo} onChange={(e) => setCampo(i, j, { rotulo: e.target.value })} placeholder="Pergunta" className="min-w-48 flex-1" />
                  <NativeSelect value={c.tipo} onChange={(e) => setCampo(i, j, { tipo: e.target.value as TipoCampo })} className="w-44">
                    {TIPOS_CAMPO.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </NativeSelect>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={Boolean(c.obrigatorio)} onChange={(e) => setCampo(i, j, { obrigatorio: e.target.checked })} />
                    Obrigatória
                  </label>
                  <Button size="icon" variant="ghost" onClick={() => setSecao(i, { campos: mover(s.campos, j, -1) })} aria-label="Subir"><ArrowUp /></Button>
                  <Button size="icon" variant="ghost" onClick={() => setSecao(i, { campos: mover(s.campos, j, 1) })} aria-label="Descer"><ArrowDown /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setSecao(i, { campos: s.campos.filter((_, k) => k !== j) })}
                    aria-label="Remover pergunta"
                  >
                    <Trash2 />
                  </Button>
                </div>
                {COM_OPCOES.includes(c.tipo) && (
                  <Textarea
                    rows={2}
                    className="mt-2 text-xs"
                    placeholder="Opções, uma por linha"
                    value={(c.opcoes ?? []).join("\n")}
                    onChange={(e) => setCampo(i, j, { opcoes: e.target.value.split("\n").map((x) => x.trimStart()).filter((x, k, a) => x !== "" || k === a.length - 1) })}
                  />
                )}
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSecao(i, { campos: [...s.campos, { id: novoId(), rotulo: "", tipo: "texto" }] })}
            >
              <Plus /> Pergunta
            </Button>
          </div>
        </div>
      ))}
      <Button variant="secondary" onClick={() => onChange([...secoes, { id: novoId("s"), titulo: "Nova seção", campos: [] }])}>
        <Plus /> Adicionar seção
      </Button>
    </div>
  );
}

/** Remove linhas vazias das opções antes de salvar. */
export function limparEstrutura(secoes: Secao[]): Secao[] {
  return secoes.map((s) => ({
    ...s,
    titulo: s.titulo.trim(),
    campos: s.campos
      .filter((c) => c.rotulo.trim())
      .map((c) => ({ ...c, rotulo: c.rotulo.trim(), ...(c.opcoes ? { opcoes: c.opcoes.map((o) => o.trim()).filter(Boolean) } : {}) })),
  }));
}
