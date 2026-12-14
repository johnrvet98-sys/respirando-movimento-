import {
  Activity, CalendarDays, ChartNoAxesCombined, ChevronRight, ClipboardList, FileText,
  FolderOpen, HeartPulse, LayoutGrid, ListChecks, MessageCircle, ReceiptText, Stethoscope,
  UserRound, Wallet,
} from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { abaDisponivel, type AbaPaciente } from "@/lib/navegacao-paciente";

const topicos = [
  { id: "prontuario", rotulo: "Prontuário", Icon: LayoutGrid },
  { id: "dados", rotulo: "Dados pessoais", Icon: UserRound },
  { id: "avaliacoes", rotulo: "Fichas de avaliação", Icon: ClipboardList },
  { id: "diagnostico", rotulo: "Diagnóstico", Icon: HeartPulse },
  { id: "exame", rotulo: "Exame físico", Icon: Activity },
  { id: "plano", rotulo: "Plano terapêutico", Icon: ListChecks },
  { id: "evolucoes", rotulo: "Evoluções", Icon: ChartNoAxesCombined },
  { id: "assistente", rotulo: "Assistente clínico", Icon: Stethoscope },
  { id: "documentos", rotulo: "Documentos", Icon: FileText },
  { id: "arquivos", rotulo: "Arquivos", Icon: FolderOpen },
  { id: "agenda", rotulo: "Agenda", Icon: CalendarDays },
  { id: "comprovante", rotulo: "Comprovante de serviço", Icon: ReceiptText },
  { id: "financeiro", rotulo: "Financeiro", Icon: Wallet },
  { id: "whatsapp", rotulo: "Conversa", Icon: MessageCircle },
] as const satisfies readonly { id: AbaPaciente; rotulo: string; Icon: typeof Activity }[];

export function TopicosPaciente({ clinico, ativa, mostrarSecao }: {
  clinico: boolean;
  ativa: AbaPaciente;
  mostrarSecao: () => void;
}) {
  return (
    <TabsList
      aria-label="Tópicos do paciente"
      className="grid h-auto w-full auto-rows-fr grid-cols-2 items-stretch gap-2.5 rounded-none bg-transparent p-0 sm:grid-cols-3 xl:grid-cols-4"
    >
      {topicos.filter(({ id }) => abaDisponivel({ aba: id }, clinico) === id).map(({ id, rotulo, Icon }) => (
        <TabsTrigger
          key={id}
          value={id}
          onClick={() => { if (ativa === id) mostrarSecao(); }}
          className="group min-h-23 min-w-0 flex-col items-start justify-start gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-left text-foreground shadow-sm whitespace-normal hover:border-primary/50 data-[state=active]:border-primary/70 data-[state=active]:bg-primary-soft data-[state=active]:text-primary sm:min-h-24 sm:px-4 sm:py-3"
        >
          <span className="flex w-full items-center justify-between gap-1">
            <span className="grid size-8 place-items-center rounded-md bg-primary-soft text-primary group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-primary/70" />
          </span>
          <span className="text-sm leading-snug font-semibold">{rotulo}</span>
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
