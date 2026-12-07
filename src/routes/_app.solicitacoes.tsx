import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardCheck, Copy, MessageCircle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, firstName, fmtDate, fmtDateTime, fmtTime, formatPhone, waLink } from "@/lib/format";
import { Card, Empty, PageHeader, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_app/solicitacoes")({ component: Solicitacoes });

function Solicitacoes() {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const [avisar, setAvisar] = useState<Record<string, string>>({});

  const pedidos = useQuery({
    queryKey: ["solicitacoes"],
    queryFn: () =>
      unwrap(supabase.from("agendamentos").select("*, pacientes(id, nome, telefone_e164, created_at), servicos(nome)").eq("status", "solicitado").order("inicio")),
  });
  const fichas = useQuery({
    queryKey: ["fichas-recebidas"],
    queryFn: () =>
      unwrap(
        supabase
          .from("avaliacoes")
          .select("id, modelo_nome, created_at, paciente_id, pacientes(nome)")
          .eq("origem", "link_publico")
          .is("revisada_em", null)
          .order("created_at", { ascending: false }),
      ),
  });

  async function decidir(id: string, aprovar: boolean) {
    const a = (pedidos.data ?? []).find((x) => x.id === id);
    const { error } = await supabase.from("agendamentos").update({ status: aprovar ? "agendado" : "cancelado" }).eq("id", id);
    if (error) return void toast.error(errMsg(error));
    toast.success(aprovar ? "Horário confirmado — o lembrete automático já foi agendado" : "Pedido recusado");
    if (a?.pacientes?.telefone_e164) {
      const prof = profs.find((p) => p.id === a.profissional_id)?.nome ?? "";
      const msg = aprovar
        ? `Olá ${firstName(a.pacientes.nome)}! Seu horário na ${settings?.nome ?? "clínica"} está confirmado: ${a.servicos?.nome ?? "atendimento"} em ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)} com ${prof}. Até lá! 💙`
        : `Olá ${firstName(a.pacientes.nome)}! Infelizmente não conseguimos confirmar o horário de ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)}. Podemos te oferecer outro? É só responder esta mensagem.`;
      const link = waLink(a.pacientes.telefone_e164, msg);
      if (link) setAvisar((x) => ({ ...x, [id]: link }));
    }
    void qc.invalidateQueries({ queryKey: ["solicitacoes"] });
    void qc.invalidateQueries({ queryKey: ["agenda"] });
  }

  async function revisada(id: string) {
    const { error } = await supabase.from("avaliacoes").update({ revisada_em: new Date().toISOString(), revisada_por: me.userId }).eq("id", id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["fichas-recebidas"] });
  }

  const linkAgendar = typeof window !== "undefined" ? `${window.location.origin}/agendar` : "/agendar";

  return (
    <div>
      <PageHeader
        title="Aguardando aprovação"
        subtitle="Pedidos feitos pelo agendamento online e fichas preenchidas pelos pacientes."
        actions={
          <Button variant="outline" onClick={() => { void navigator.clipboard.writeText(linkAgendar); toast.success("Link do agendamento copiado — cole no Instagram ou WhatsApp"); }}>
            <Copy /> Copiar link de agendamento
          </Button>
        }
      />

      <h2 className="mb-3 text-lg">Pedidos de horário</h2>
      {(pedidos.data ?? []).length === 0 && Object.keys(avisar).length === 0 ? (
        <Empty>Nenhum pedido pendente.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {(pedidos.data ?? []).map((a) => {
            const novo = a.pacientes && Date.now() - new Date(a.pacientes.created_at).getTime() < 7 * 86400000;
            return (
              <Card key={a.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {a.pacientes && <Link to="/pacientes/$id" params={{ id: a.pacientes.id }} className="font-medium hover:text-primary">{a.pacientes.nome}</Link>}
                    <div className="text-xs text-muted-foreground">{formatPhone(a.pacientes?.telefone_e164)}</div>
                  </div>
                  {novo && <Pill className="bg-accent text-accent-foreground">Paciente novo</Pill>}
                </div>
                <div className="mt-2 text-sm">
                  <strong>{fmtDate(a.inicio)} às {fmtTime(a.inicio)}</strong> · {a.servicos?.nome ?? "Atendimento"}
                  <div className="text-xs text-muted-foreground">{profs.find((p) => p.id === a.profissional_id)?.nome}</div>
                  {a.observacoes && <p className="mt-1 text-xs text-muted-foreground">{a.observacoes}</p>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => void decidir(a.id, true)}><Check /> Confirmar</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => void decidir(a.id, false)}><X /> Recusar</Button>
                </div>
              </Card>
            );
          })}
          {Object.entries(avisar).map(([id, link]) => (
            <Card key={id} className="flex items-center justify-between gap-2 p-4">
              <span className="text-sm">Avisar o paciente da decisão:</span>
              <div className="flex gap-2">
                <a href={link} target="_blank" rel="noreferrer" onClick={() => setAvisar(({ [id]: _, ...r }) => r)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
                <Button size="sm" variant="ghost" onClick={() => setAvisar(({ [id]: _, ...r }) => r)}>Dispensar</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-8 text-lg">Fichas recebidas pelo link</h2>
      {(fichas.data ?? []).length === 0 ? (
        <Empty>Nenhuma ficha nova.</Empty>
      ) : (
        <Card className="p-0">
          <ul className="divide-y">
            {(fichas.data ?? []).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <ClipboardCheck className="h-5 w-5 text-rm-green" />
                <div className="min-w-48 flex-1">
                  <div className="font-medium">{f.pacientes?.nome}</div>
                  <div className="text-xs text-muted-foreground">{f.modelo_nome} · {fmtDateTime(f.created_at)}</div>
                </div>
                <Link to="/avaliacao/$id" params={{ id: f.id }} className="text-sm font-medium text-primary hover:underline">Ver ficha</Link>
                <Button size="sm" variant="outline" onClick={() => void revisada(f.id)}><Check /> Marcar como vista</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
