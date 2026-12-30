import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { addDaysISO, firstName, fmtTime, formatPhone, localToISO, STATUS_AGENDAMENTO, todayISO, TZ } from "@/lib/format";
import { Card, Empty, PageHeader, Pill, Stat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Check, ClipboardPen } from "lucide-react";
import { AniversariantesCard } from "@/components/AniversariantesCard";

export const Route = createFileRoute("/_app/")({ component: Dashboard });

function Dashboard() {
  const me = useMe();
  const [hoje, setHoje] = useState(() => todayISO());
  useEffect(() => {
    const atualizar = () => setHoje(todayISO());
    const relogio = window.setInterval(atualizar, 60_000);
    window.addEventListener("focus", atualizar);
    return () => {
      window.clearInterval(relogio);
      window.removeEventListener("focus", atualizar);
    };
  }, []);
  const { data: profs = [] } = useProfissionais(false);

  const agenda = useQuery({
    queryKey: ["dashboard-agenda", hoje],
    queryFn: () =>
      unwrap(
        supabase
          .from("agendamentos")
          .select("id, inicio, status, paciente_id, profissional_id, pacientes(nome), servicos(nome)")
          .gte("inicio", localToISO(hoje, "00:00"))
          .lt("inicio", localToISO(addDaysISO(hoje, 1), "00:00"))
          .neq("status", "cancelado")
          .order("inicio"),
      ),
  });

  // Evoluções já escritas para os atendimentos de hoje (só para quem é da equipe clínica)
  const idsHoje = (agenda.data ?? []).map((a) => a.id);
  const evoluidos = useQuery({
    queryKey: ["dashboard-evoluidos", hoje, idsHoje.join(",")],
    enabled: me.isClinico && idsHoje.length > 0,
    queryFn: async () => {
      const linhas = await unwrap(supabase.from("evolucoes").select("agendamento_id").in("agendamento_id", idsHoje).is("deleted_at", null));
      return new Set(linhas.map((l) => l.agendamento_id));
    },
  });

  const leads = useQuery({
    queryKey: ["dashboard-leads"],
    queryFn: () =>
      unwrap(supabase.from("leads")
        .select("id, nome, nao_lidas, telefone_e164, telefone, crm_etapas(nome, cor)")
        .order("ultima_interacao_at", { ascending: false }).limit(6)),
  });

  const leadsAbertos = useQuery({
    queryKey: ["dashboard-leads-abertos"],
    queryFn: async () => {
      const { count, error } = await supabase.from("leads")
        .select("id, crm_etapas!inner(tipo)", { count: "exact", head: true }).eq("crm_etapas.tipo", "aberta");
      if (error) throw error;
      return count ?? 0;
    },
  });

  const fila = useQuery({
    queryKey: ["dashboard-fila"],
    queryFn: async () => {
      const { count, error } = await supabase.from("message_queue").select("id", { count: "exact", head: true }).eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });

  const itens = agenda.data ?? [];
  const meus = me.profissional ? itens.filter((a) => a.profissional_id === me.profissional?.id) : [];
  const profNome = (id: string) => profs.find((p) => p.id === id);

  return (
    <div>
      <PageHeader
        title={`Olá, ${firstName(me.nome) || "bem-vindo"}!`}
        subtitle={new Date(localToISO(hoje, "12:00")).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ })}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Atendimentos hoje" value={agenda.isSuccess ? itens.length : "—"} hint={agenda.isSuccess && me.profissional ? `${meus.length} com você` : undefined} />
        <Stat label="Confirmados" value={agenda.isSuccess ? itens.filter((a) => a.status === "confirmado").length : "—"} />
        <Stat label="Leads em aberto" value={leadsAbertos.isSuccess ? leadsAbertos.data : "—"} hint="no funil" />
        <Stat label="Mensagens na fila" value={fila.isSuccess ? fila.data : "—"} hint="WhatsApp agendado" />
      </div>

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="font-semibold">Agenda de hoje</h2>
            <Link to="/agenda" className="text-sm text-primary hover:underline">Ver agenda</Link>
          </div>
          {agenda.isPending ? <p role="status" className="py-3 text-sm text-muted-foreground">Carregando atendimentos…</p>
            : agenda.isError ? <FalhaPainel texto="Não foi possível carregar a agenda de hoje." carregando={agenda.isFetching} tentar={() => void agenda.refetch()} />
              : itens.length === 0 ? <Empty>Nenhum atendimento hoje.</Empty> : (
            <ul className="divide-y">
              {itens.map((a) => {
                const p = profNome(a.profissional_id);
                const st = STATUS_AGENDAMENTO[a.status];
                return (
                  <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                    <div className="flex items-center gap-2.5 pt-0.5 sm:pt-0">
                      <span aria-hidden="true" className="h-5 w-1 shrink-0 rounded-full" style={{ background: p?.cor ?? "var(--color-border)" }} />
                      <time dateTime={a.inicio} className="text-sm font-semibold tabular-nums">{fmtTime(a.inicio)}</time>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <Link to="/pacientes/$id" params={{ id: a.paciente_id }} className="block break-words text-sm font-medium hover:text-primary hover:underline">
                        {a.pacientes?.nome ?? "Paciente"}
                      </Link>
                      <p className="break-words text-xs text-muted-foreground">
                        {a.servicos?.nome ?? "Atendimento"}{p?.nome ? ` · ${p.nome}` : ""}
                      </p>
                    </div>
                    <div className="col-start-2 flex flex-wrap items-center gap-2 justify-self-start sm:col-start-3 sm:justify-self-end">
                      {st && <Pill className={st.cls}>{st.label}</Pill>}
                      {me.isClinico && a.status !== "faltou" && (evoluidos.data?.has(a.id) ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success"><Check aria-hidden="true" className="size-3.5" /> Evoluído</span>
                      ) : (
                        <Button asChild size="sm" variant="outline" className="h-8">
                          <Link to="/pacientes/$id" params={{ id: a.paciente_id }} search={{ aba: "evolucoes", nova: a.id }} aria-label={`Escrever evolução de ${a.pacientes?.nome ?? "paciente"}`}>
                            <ClipboardPen aria-hidden="true" /> Evoluir
                          </Link>
                        </Button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-4">
        <AniversariantesCard />
        <Card className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="font-semibold">Últimos contatos</h2>
            <Link to="/crm" className="text-sm text-primary hover:underline">Abrir funil</Link>
          </div>
          {leads.isPending ? <p role="status" className="py-3 text-sm text-muted-foreground">Carregando contatos…</p>
            : leads.isError ? <FalhaPainel texto="Não foi possível carregar os contatos." carregando={leads.isFetching} tentar={() => void leads.refetch()} />
              : leads.data.length === 0 ? <Empty>Nenhum contato ainda.</Empty> : (
            <ul className="space-y-3">
              {(leads.data ?? []).map((l) => (
                <li key={l.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3">
                  <div className="min-w-0">
                    <div className="break-words text-sm font-medium">
                      {l.nome}
                      {l.nao_lidas > 0 && (
                        <span aria-label={`${l.nao_lidas} mensagens não lidas`} className="ml-2 rounded-full bg-success-soft px-1.5 text-[11px] font-semibold text-success">
                          {l.nao_lidas}
                        </span>
                      )}
                    </div>
                    <div className="break-words text-xs text-muted-foreground">{formatPhone(l.telefone_e164 ?? l.telefone)}</div>
                  </div>
                  {l.crm_etapas?.nome && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full border" style={{ background: l.crm_etapas.cor ?? undefined }} />
                      {l.crm_etapas.nome}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        </div>
      </div>
    </div>
  );
}

function FalhaPainel({ texto, carregando, tentar }: { texto: string; carregando: boolean; tentar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <p role="alert" className="text-sm">{texto}</p>
      <Button type="button" size="sm" variant="outline" disabled={carregando} onClick={tentar}>Tentar novamente</Button>
    </div>
  );
}
