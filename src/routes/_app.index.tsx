import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { addDaysISO, fmtTime, formatPhone, localToISO, STATUS_AGENDAMENTO, todayISO } from "@/lib/format";
import { Card, Empty, PageHeader, Pill, Stat } from "@/components/kit";

export const Route = createFileRoute("/_app/")({ component: Dashboard });

function Dashboard() {
  const me = useMe();
  const hoje = todayISO();
  const { data: profs = [] } = useProfissionais(false);

  const agenda = useQuery({
    queryKey: ["dashboard-agenda", hoje],
    queryFn: () =>
      unwrap(
        supabase
          .from("agendamentos")
          .select("*, pacientes(nome, telefone), servicos(nome)")
          .gte("inicio", localToISO(hoje, "00:00"))
          .lt("inicio", localToISO(addDaysISO(hoje, 1), "00:00"))
          .neq("status", "cancelado")
          .order("inicio"),
      ),
  });

  const leads = useQuery({
    queryKey: ["dashboard-leads"],
    queryFn: () =>
      unwrap(supabase.from("leads").select("*, crm_etapas(nome, cor, tipo)").order("ultima_interacao_at", { ascending: false }).limit(6)),
  });

  const fila = useQuery({
    queryKey: ["dashboard-fila"],
    queryFn: async () => {
      const { count } = await supabase.from("message_queue").select("id", { count: "exact", head: true }).eq("status", "pending");
      return count ?? 0;
    },
  });

  const itens = agenda.data ?? [];
  const meus = me.profissional ? itens.filter((a) => a.profissional_id === me.profissional?.id) : [];
  const leadsAbertos = (leads.data ?? []).filter((l) => l.crm_etapas?.tipo === "aberta");
  const profNome = (id: string) => profs.find((p) => p.id === id);

  return (
    <div>
      <PageHeader
        title={`Olá, ${me.nome.split(" ")[0] || "bem-vindo"}!`}
        subtitle={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" })}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Atendimentos hoje" value={itens.length} hint={me.profissional ? `${meus.length} com você` : undefined} />
        <Stat label="Confirmados" value={itens.filter((a) => a.status === "confirmado").length} />
        <Stat label="Leads em aberto" value={leadsAbertos.length} hint="no funil" />
        <Stat label="Mensagens na fila" value={fila.data ?? "—"} hint="WhatsApp agendado" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Agenda de hoje</h2>
            <Link to="/agenda" className="text-sm text-primary hover:underline">Ver agenda</Link>
          </div>
          {itens.length === 0 ? (
            <Empty>Nenhum atendimento hoje.</Empty>
          ) : (
            <ul className="divide-y">
              {itens.map((a) => {
                const p = profNome(a.profissional_id);
                const st = STATUS_AGENDAMENTO[a.status];
                return (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <div className="w-14 text-sm font-semibold tabular-nums">{fmtTime(a.inicio)}</div>
                    <div className="h-8 w-1 rounded-full" style={{ background: p?.cor ?? "#ccc" }} />
                    <div className="min-w-0 flex-1">
                      <Link to="/pacientes/$id" params={{ id: a.paciente_id }} className="truncate text-sm font-medium hover:text-primary">
                        {a.pacientes?.nome ?? "Paciente"}
                      </Link>
                      <div className="truncate text-xs text-muted-foreground">
                        {a.servicos?.nome ?? "Atendimento"} · {p?.nome ?? "—"}
                      </div>
                    </div>
                    {st && <Pill className={st.cls}>{st.label}</Pill>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Últimos contatos</h2>
            <Link to="/crm" className="text-sm text-primary hover:underline">Abrir funil</Link>
          </div>
          {(leads.data ?? []).length === 0 ? (
            <Empty>Nenhum lead ainda.</Empty>
          ) : (
            <ul className="space-y-3">
              {(leads.data ?? []).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">
                      {l.nome}
                      {l.nao_lidas > 0 && <span className="ml-2 rounded-full bg-[#25D366] px-1.5 text-[10px] text-white">{l.nao_lidas}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatPhone(l.telefone_e164 ?? l.telefone)}</div>
                  </div>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: l.crm_etapas?.cor ?? "#999" }}>
                    {l.crm_etapas?.nome}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
