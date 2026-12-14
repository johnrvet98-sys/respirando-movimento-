import { Field, NativeSelect } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TIPOS_CAMPO, type Campo, type TipoCampo } from "@/lib/avaliacao";
import { usaOpcoes } from "@/lib/editor-pergunta";

export function EditorPergunta({
  pergunta,
  onChange,
  focarEnunciado,
}: {
  pergunta: Campo;
  onChange: (pergunta: Campo) => void;
  focarEnunciado?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Field label="Enunciado da pergunta">
          <Input
            value={pergunta.rotulo}
            autoFocus={focarEnunciado}
            onChange={(e) => onChange({ ...pergunta, rotulo: e.target.value })}
            placeholder="Ex.: Qual é a intensidade da dor?"
          />
        </Field>
        <Field label="Formato da resposta">
          <NativeSelect
            value={pergunta.tipo}
            onChange={(e) => onChange({ ...pergunta, tipo: e.target.value as TipoCampo })}
            className="text-base sm:text-sm"
          >
            {TIPOS_CAMPO.map((tipo) => (
              <option key={tipo.value} value={tipo.value}>
                {tipo.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {usaOpcoes(pergunta.tipo) && (
        <Field label="Opções, uma por linha">
          <Textarea
            rows={3}
            value={(pergunta.opcoes ?? []).join("\n")}
            onChange={(e) => onChange({ ...pergunta, opcoes: e.target.value.split("\n") })}
            placeholder={"Repouso\nCaminhada\nSubir escadas"}
          />
        </Field>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-8">
          <input
            type="checkbox"
            checked={Boolean(pergunta.obrigatorio)}
            onChange={(e) => onChange({ ...pergunta, obrigatorio: e.target.checked })}
            className="size-4 accent-primary"
          />
          Resposta obrigatória
        </label>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-8">
          <input
            type="checkbox"
            checked={Boolean(pergunta.observacao)}
            onChange={(e) => onChange({ ...pergunta, observacao: e.target.checked })}
            className="size-4 accent-primary"
          />
          Permitir observação
        </label>
      </div>
    </div>
  );
}
