import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { novoId, type Campo, type Secao } from "@/lib/avaliacao";
import { Field } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EditorPergunta } from "@/components/avaliacao/EditorPergunta";

function mover<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j] as T, c[i] as T];
  return c;
}

export function ModeloEditor({
  secoes,
  onChange,
}: {
  secoes: Secao[];
  onChange: (s: Secao[]) => void;
}) {
  const [perguntaNovaId, setPerguntaNovaId] = useState<string>();
  const setSecao = (i: number, patch: Partial<Secao>) =>
    onChange(secoes.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const setCampo = (i: number, j: number, pergunta: Campo) =>
    setSecao(i, { campos: (secoes[i]?.campos ?? []).map((c, k) => (k === j ? pergunta : c)) });

  function adicionarPergunta(secao: Secao, i: number) {
    const id = novoId();
    setPerguntaNovaId(id);
    setSecao(i, { campos: [...secao.campos, { id, rotulo: "", tipo: "texto" }] });
  }

  return (
    <div className="space-y-4">
      {secoes.map((secao, i) => (
        <section
          key={secao.id}
          aria-label={secao.titulo || "Seção sem título"}
          className="space-y-3 rounded-xl border bg-muted/30 p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Título da seção" className="min-w-[min(100%,14rem)] flex-1">
              <Input
                value={secao.titulo}
                onChange={(e) => setSecao(i, { titulo: e.target.value })}
                className="font-semibold"
              />
            </Field>
            <div className="flex gap-1">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={i === 0}
                onClick={() => onChange(mover(secoes, i, -1))}
                aria-label={`Subir seção ${i + 1}`}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={i >= secoes.length - 1}
                onClick={() => onChange(mover(secoes, i, 1))}
                aria-label={`Descer seção ${i + 1}`}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  // Remover a seção leva junto todas as perguntas dela: pede confirmação quando há perguntas
                  const n = secao.campos.length;
                  if (n > 0 && !confirm(`Remover a seção "${secao.titulo?.trim() || `Seção ${i + 1}`}" e ${n === 1 ? "a 1 pergunta dela" : `as ${n} perguntas dela`}?`)) return;
                  onChange(secoes.filter((_, k) => k !== i));
                }}
                aria-label={`Remover seção ${i + 1}`}
              >
                <Trash2 />
              </Button>
            </div>
          </div>

          {secao.campos.map((pergunta, j) => (
            <fieldset
              key={pergunta.id}
              className="min-w-0 space-y-2 rounded-lg border bg-card p-3"
              aria-label={`Pergunta ${j + 1}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">Pergunta {j + 1}</span>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={j === 0}
                    onClick={() => setSecao(i, { campos: mover(secao.campos, j, -1) })}
                    aria-label={`Subir pergunta ${j + 1} da seção ${i + 1}`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={j >= secao.campos.length - 1}
                    onClick={() => setSecao(i, { campos: mover(secao.campos, j, 1) })}
                    aria-label={`Descer pergunta ${j + 1} da seção ${i + 1}`}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => {
                      // Pergunta já escrita pede confirmação (antes sumia num clique); pergunta em branco sai direto
                      const texto = pergunta.rotulo.trim();
                      if (texto && !confirm(`Remover a pergunta "${texto.length > 60 ? `${texto.slice(0, 60)}…` : texto}"?`)) return;
                      setSecao(i, { campos: secao.campos.filter((_, k) => k !== j) });
                    }}
                    aria-label={`Remover pergunta ${j + 1} da seção ${i + 1}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <EditorPergunta
                pergunta={pergunta}
                onChange={(nova) => setCampo(i, j, nova)}
                focarEnunciado={pergunta.id === perguntaNovaId}
              />
            </fieldset>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => adicionarPergunta(secao, i)}
          >
            <Plus /> Adicionar pergunta
          </Button>
        </section>
      ))}
      <Button
        type="button"
        variant="secondary"
        onClick={() => onChange([...secoes, { id: novoId("s"), titulo: "Nova seção", campos: [] }])}
      >
        <Plus /> Adicionar seção
      </Button>
    </div>
  );
}
