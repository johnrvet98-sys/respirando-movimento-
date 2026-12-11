import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, PageHeader } from "@/components/kit";
import { BibliotecaClinica } from "@/components/AssistenteClinico";
import { useMe } from "@/lib/session";

export const Route = createFileRoute("/_app/assistente-clinico")({ component: Assistente });

function Assistente() {
  const me = useMe();
  if (!me.isClinico) return <Card>Acesso reservado à equipe clínica.</Card>;
  return <div>
    <PageHeader title="Assistente clínico" subtitle="Biblioteca clínica e planejamento integrados ao Respirando Movimento." />
    <BibliotecaClinica />
    <Card className="mt-4"><h2 className="font-semibold">Atendimento individual</h2><p className="mt-2 text-sm text-muted-foreground">Abra um paciente e selecione Assistente clínico para registrar informações no prontuário complementar.</p><div className="mt-3 flex flex-wrap gap-3"><Link className="text-primary underline" to="/pacientes">Pacientes e prontuários</Link><Link className="text-primary underline" to="/avaliacoes">Fichas de avaliação</Link><Link className="text-primary underline" to="/agenda">Agenda</Link></div></Card>
  </div>;
}
