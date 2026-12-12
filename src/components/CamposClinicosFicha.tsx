import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { normalizarBusca } from "@/lib/assistente-clinico";
import { cn } from "@/lib/utils";

const destaques = {
  fazer: { Icon: CircleCheck, cartao: "bg-success-soft", icone: "text-success" },
  evitar: {
    Icon: CircleX,
    cartao: "border border-destructive/30 bg-destructive/5",
    icone: "text-destructive",
  },
  contraindicacoes: {
    Icon: CircleAlert,
    cartao: "border border-destructive/30 bg-destructive/5",
    icone: "text-destructive",
  },
  "sinais de alerta": {
    Icon: CircleAlert,
    cartao: "border border-warning/30 bg-warning-soft",
    icone: "text-warning",
  },
  precaucoes: {
    Icon: CircleAlert,
    cartao: "border border-warning/30 bg-warning-soft",
    icone: "text-warning",
  },
} as const;
type Destaque = keyof typeof destaques;

const ordemGuias = ["contexto", "fazer", "evitar", "sinais de alerta", "encaminhamento"];
const ordemTestes = ["objetivo", "execucao", "interpretacao", "limitacoes", "contraindicacoes"];

function posicao(campo: string, ordem: readonly string[]) {
  const indice = ordem.indexOf(normalizarBusca(campo));
  return indice === -1 ? ordem.length : indice;
}

export function CamposClinicosFicha({
  conteudo,
  categoria,
}: {
  conteudo: Record<string, string>;
  categoria?: string | undefined;
}) {
  const guia = categoria === "Guias rápidos";
  const teste = categoria === "Testes especiais";
  const entradas = Object.entries(conteudo ?? {});
  const ordem = guia ? ordemGuias : teste ? ordemTestes : undefined;
  if (ordem) entradas.sort(([a], [b]) => posicao(a, ordem) - posicao(b, ordem));

  return (
    <dl className={cn("grid gap-3", !teste && "sm:grid-cols-2")}>
      {entradas.map(([campo, valor]) => {
        const chave = normalizarBusca(campo);
        const destaque = Object.hasOwn(destaques, chave) ? destaques[chave as Destaque] : undefined;
        const Icon = destaque?.Icon;

        return (
          <div
            key={campo}
            className={cn(
              "min-w-0 rounded-lg p-3",
              destaque?.cartao ?? "bg-muted/60",
              guia && chave === "contexto" && "sm:col-span-2",
            )}
          >
            <dt className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
              {Icon && (
                <Icon className={cn("size-4 shrink-0", destaque.icone)} aria-hidden="true" />
              )}
              {campo}
            </dt>
            <dd className="break-words whitespace-pre-wrap text-sm">{String(valor)}</dd>
          </div>
        );
      })}
    </dl>
  );
}
