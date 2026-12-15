import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowUp, CalendarPlus, ClipboardList, Dumbbell, Link2, MessageCircle, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useModelos, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { abaDisponivel, lerBuscaPaciente, type PainelClinico } from "@/lib/navegacao-paciente";
import { parseEstrutura } from "@/lib/avaliacao";
import { errMsg, fmtDate, fmtDateTime, fmtTime, formatPhone, idade, STATUS_AGENDAMENTO, waLink } from "@/lib/format";
import { Card, Empty, Field, Modal, NativeSelect, Pill } from "@/components/kit";
import { ComprovanteServico } from "@/components/ComprovanteServico";
import { FotoPerfilPaciente } from "@/components/FotoPerfilPaciente";
import { PacienteFormModal } from "@/components/PacienteFormModal";
import { AgendamentoModal, draftFromRow, type AgendamentoDraft } from "@/components/AgendamentoModal";
import { EnviarFichaModal } from "@/components/EnviarFichaModal";
import { Conversa } from "@/components/Conversa";
import { RegistroUnico, CAMPOS_DIAGNOSTICO, CAMPOS_EXAME, CAMPOS_PLANO } from "@/components/prontuario/RegistroUnico";
import { RegistrosAssistente } from "@/components/AssistenteClinico";
import { Evolucoes } from "@/components/prontuario/Evolucoes";
import { Documentos } from "@/components/prontuario/Documentos";
import { Arquivos } from "@/components/prontuario/Arquivos";
import { PacienteFinanceiro } from "@/components/financeiro/PacienteFinanceiro";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { TopicosPaciente } from "@/components/TopicosPaciente";

export const Route = createFileRoute("/_app/pacientes/$id")({
  validateSearch: lerBuscaPaciente,
  component: PacienteDetalhe,
});

const registrosProntuario = [
  { aba: "diagnostico", tabela: "prontuario_diagnostico", titulo: "Diagnóstico", campos: CAMPOS_DIAGNOSTICO },
  { aba: "exame", tabela: "prontuario_exame_fisico", titulo: "Exame físico", campos: CAMPOS_EXAME },
  { aba: "plano", tabela: "prontuario_plano", titulo: "Plano terapêutico", campos: CAMPOS_PLANO },
] as const;

function PacienteDetalhe() {
  const { id } = Route.useParams();
  const destino = Route.useSearch();
  const me = useMe();
  const navigate = useNavigate();
  const inicioSecao = useRef<HTMLDivElement>(null);
  const gradeTopicos = useRef<HTMLDivElement>(null);
  const { data: profs = [] } = useProfissionais(false);
  const { data: modelos = [] } = useModelos();
  const [editar, setEditar] = useState(false);
  const [draft, setDraft] = useState<AgendamentoDraft | null>(null);
  const [enviarFicha, setEnviarFicha] = useState(false);
  const [novaAv, setNovaAv] = useState(false);
  const [modeloId, setModeloId] = useState("");

  const pac = useQuery({ queryKey: ["paciente", id], queryFn: () => unwrap(supabase.from("pacientes").select("*").eq("id", id).single()) });
  const agenda = useQuery({
    queryKey: ["paciente-agenda", id],
    queryFn: () =>
      unwrap(supabase.from("agendamentos").select("*, servicos(nome), pacientes(nome, telefone, telefone_e164)").eq("paciente_id", id).order("inicio", { ascending: false })),
  });
  const avs = useQuery({
    queryKey: ["paciente-avaliacoes", id],
    queryFn: () => unwrap(supabase.from("avaliacoes").select("id, modelo_nome, data, status, origem, profissional_id, created_at").eq("paciente_id", id).order("data", { ascending: false })),
  });

  const p = pac.data;
  if (pac.isLoading) return <p role="status" className="text-sm text-muted-foreground">Carregando cadastro…</p>;
  if (pac.isError && !p) return (
    <Card className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm">Não foi possível abrir o cadastro.</p>
      <Button type="button" size="sm" variant="outline" disabled={pac.isFetching} onClick={() => void pac.refetch()}>
        Tentar novamente
      </Button>
      <Link to="/pacientes" className="text-sm text-primary underline">Voltar aos pacientes</Link>
    </Card>
  );
  if (!p) return <Empty>Paciente não encontrado.</Empty>;

  const profNome = (pid: string | null) => profs.find((x) => x.id === pid)?.nome ?? "—";
  const proximos = (agenda.data ?? []).filter((a) => new Date(a.inicio) > new Date() && a.status !== "cancelado").reverse();
  const sessoes = (agenda.data ?? []).filter((a) => a.status === "compareceu").length;
  const faltas = (agenda.data ?? []).filter((a) => a.status === "faltou").length;
  const wa = waLink(p.telefone_e164 ?? p.telefone);
  const aba = abaDisponivel(destino, me.isClinico);
  const abaLista = aba === "avaliacoes" || aba === "evolucoes" || aba === "documentos" ? aba : undefined;
  const painel = aba === "assistente" ? destino.painel ?? "mapa" : "mapa";

  function mostrarSecao() {
    if (window.matchMedia("(max-width: 639px)").matches) {
      requestAnimationFrame(() => inicioSecao.current?.scrollIntoView({ block: "start" }));
    }
  }

  function voltarAosTopicos() {
    const selecionado = gradeTopicos.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    selecionado?.focus({ preventScroll: true });
    selecionado?.scrollIntoView({ block: "center" });
  }

  function selecionarAba(valor: string) {
    const busca = lerBuscaPaciente({ aba: valor });
    if (busca.aba && abaDisponivel(busca, me.isClinico) === busca.aba) {
      void navigate({ to: "/pacientes/$id", params: { id }, search: busca, replace: true }).then(mostrarSecao);
    }
  }

  function selecionarPainel(painel: PainelClinico) {
    void navigate({ to: "/pacientes/$id", params: { id }, search: { aba: "assistente", painel }, replace: true });
  }

  async function criarAvaliacao() {
    const m = modelos.find((x) => x.id === (modeloId || modelos[0]?.id));
    if (!m) return;
    const { data, error } = await supabase
      .from("avaliacoes")
      .insert({
        paciente_id: id,
        modelo_id: m.id,
        modelo_nome: m.nome,
        modelo_snapshot: parseEstrutura(m.estrutura) as never,
        profissional_id: me.profissional?.id ?? null,
        created_by: me.userId,
      })
      .select("id")
      .single();
    if (error || !data) return void toast.error(errMsg(error));
    void navigate({ to: "/avaliacao/$id", params: { id: data.id } });
  }

  return (
    <div>
      <Link to="/pacientes" search={abaLista ? { aba: abaLista } : {}} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Pacientes
      </Link>

      <Card className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {me.isClinico && <FotoPerfilPaciente key={p.id} pacienteId={p.id} nome={p.nome} />}
            <h1 className="text-2xl font-semibold">{p.nome}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>{formatPhone(p.telefone_e164 ?? p.telefone)}</span>
              {p.data_nascimento && <span>{idade(p.data_nascimento)} anos ({fmtDate(p.data_nascimento)})</span>}
              {p.email && <span>{p.email}</span>}
              <span>Resp.: {profNome(p.profissional_responsavel_id)}</span>
            </div>
            <div className="mt-2 flex gap-2">
              <Pill className="bg-success-soft text-success">{sessoes} sessões</Pill>
              {faltas > 0 && <Pill className="bg-warning-soft text-warning">{faltas} faltas</Pill>}
              {!p.consentimento_whatsapp_at && <Pill className="bg-muted text-muted-foreground">sem autorização de WhatsApp</Pill>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditar(true)}><Pencil /> Editar</Button>
            <Button size="sm" onClick={() => setDraft({ paciente: { id: p.id, nome: p.nome, telefone: p.telefone_e164 ?? p.telefone } })}>
              <CalendarPlus /> Agendar
            </Button>
            <Button size="sm" variant="outline" onClick={() => setNovaAv(true)}><ClipboardList /> Nova avaliação</Button>
            <Button size="sm" variant="outline" onClick={() => setEnviarFicha(true)}><Link2 /> Enviar ficha</Button>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
          </div>
        </div>
      </Card>

      <Tabs key={p.id} value={aba} onValueChange={selecionarAba} activationMode="manual">
        <div ref={gradeTopicos}>
          <TopicosPaciente clinico={me.isClinico} ativa={aba} mostrarSecao={mostrarSecao} />
        </div>
        <div ref={inicioSecao} className="scroll-mt-20 pt-3 sm:hidden">
          <Button type="button" size="sm" variant="ghost" onClick={voltarAosTopicos}>
            <ArrowUp aria-hidden="true" /> Voltar aos tópicos
          </Button>
        </div>

        {me.isClinico && (
          <TabsContent value="prontuario" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2" aria-label="Atalhos do prontuário">
              <Button asChild size="sm" variant="outline">
                <Link to="/pacientes/$id" params={{ id }} search={{ aba: "assistente", painel: "acompanhamento" }} replace>
                  <ClipboardList aria-hidden="true" /> Acompanhamento
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/pacientes/$id" params={{ id }} search={{ aba: "assistente", painel: "exercicios" }} replace>
                  <Dumbbell aria-hidden="true" /> Prescrição de exercícios
                </Link>
              </Button>
            </div>
            {registrosProntuario.map(({ aba, ...registro }) => (
              <RegistroUnico key={aba} {...registro} pacienteId={p.id} pacienteNome={p.nome} />
            ))}
          </TabsContent>
        )}
        {me.isClinico && registrosProntuario.map(({ aba, ...registro }) => (
          <TabsContent key={aba} value={aba} className="mt-4">
            <RegistroUnico {...registro} pacienteId={p.id} pacienteNome={p.nome} />
          </TabsContent>
        ))}
        {me.isClinico && (
          <TabsContent value="evolucoes" className="mt-4"><Evolucoes pacienteId={p.id} pacienteNome={p.nome} /></TabsContent>
        )}
        {me.isClinico && (
          <TabsContent value="documentos" className="mt-4"><Documentos paciente={p} /></TabsContent>
        )}
        {me.isClinico && (
          <TabsContent value="arquivos" className="mt-4"><Arquivos pacienteId={p.id} /></TabsContent>
        )}
        {me.isClinico && (
          <TabsContent value="assistente" className="mt-4">
            <RegistrosAssistente paciente={p} painel={painel} onPainelChange={selecionarPainel} />
          </TabsContent>
        )}
        <TabsContent value="comprovante" className="mt-4"><ComprovanteServico key={p.id} paciente={p} /></TabsContent>
        <TabsContent value="financeiro" className="mt-4"><PacienteFinanceiro paciente={p} /></TabsContent>

        <TabsContent value="avaliacoes" className="mt-4">
          {(avs.data ?? []).length === 0 ? (
            <Empty>Nenhuma avaliação ainda. Use “Nova avaliação” ou “Enviar ficha” para o paciente preencher pelo celular.</Empty>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(avs.data ?? []).map((a) => (
                <Link key={a.id} to="/avaliacao/$id" params={{ id: a.id }} className="card-elegant p-4 hover:ring-1 hover:ring-primary">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{a.modelo_nome}</span>
                    <Pill className={a.status === "finalizada" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}>
                      {a.status === "finalizada" ? "Finalizada" : "Rascunho"}
                    </Pill>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {fmtDate(a.data)} · {a.origem === "link_publico" ? "preenchida pelo paciente" : profNome(a.profissional_id)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="agenda" className="mt-4">
          {proximos.length > 0 && (
            <Card className="mb-4">
              <h3 className="mb-2 text-sm font-semibold">Próximos</h3>
              {proximos.map((a) => (
                <button key={a.id} onClick={() => setDraft(draftFromRow(a))} className="flex w-full items-center justify-between py-1.5 text-left text-sm hover:text-primary">
                  <span>{fmtDate(a.inicio)} {fmtTime(a.inicio)} · {a.servicos?.nome ?? "Atendimento"} · {profNome(a.profissional_id)}</span>
                  <Pill className={STATUS_AGENDAMENTO[a.status]?.cls ?? ""}>{STATUS_AGENDAMENTO[a.status]?.label}</Pill>
                </button>
              ))}
            </Card>
          )}
          <Card>
            <h3 className="mb-2 text-sm font-semibold">Histórico</h3>
            {(agenda.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem agendamentos.</p>
            ) : (
              <ul className="divide-y text-sm">
                {(agenda.data ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2">
                    <button className="text-left hover:text-primary" onClick={() => setDraft(draftFromRow(a))}>
                      {fmtDateTime(a.inicio)} · {a.servicos?.nome ?? "Atendimento"} · {profNome(a.profissional_id)}
                    </button>
                    <Pill className={STATUS_AGENDAMENTO[a.status]?.cls ?? ""}>{STATUS_AGENDAMENTO[a.status]?.label}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="dados" className="mt-4">
          <Card>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                ["CPF", p.cpf], ["Sexo", p.sexo], ["Profissão", p.profissao], ["Endereço", p.endereco],
                ["Contato de emergência", p.contato_emergencia], ["Origem", p.origem],
                ["Autorização WhatsApp", p.consentimento_whatsapp_at ? `Sim, desde ${fmtDate(p.consentimento_whatsapp_at)}` : "Não"],
                ["Cadastro", fmtDate(p.created_at)],
              ].map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></div>
              ))}
              <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Observações</dt><dd className="whitespace-pre-wrap">{p.observacoes || "—"}</dd></div>
            </dl>
          </Card>
        </TabsContent>

        <TabsContent value="whatsapp" className="mt-4">
          <Card>
            {p.telefone_e164 ? (
              <Conversa telefone={p.telefone_e164} pacienteId={p.id} />
            ) : (
              <p className="text-sm text-muted-foreground">Cadastre um celular válido para conversar pelo WhatsApp.</p>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <PacienteFormModal open={editar} onClose={() => setEditar(false)} paciente={p} />
      <AgendamentoModal draft={draft} onClose={() => setDraft(null)} />
      <EnviarFichaModal
        open={enviarFicha}
        onClose={() => setEnviarFicha(false)}
        destino={{ pacienteId: p.id, nome: p.nome, telefone: p.telefone_e164 ?? p.telefone }}
      />
      <Modal open={novaAv} onClose={() => setNovaAv(false)} title="Nova avaliação">
        <div className="space-y-4">
          <Field label="Ficha">
            <NativeSelect value={modeloId} onChange={(e) => setModeloId(e.target.value)}>
              {modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </NativeSelect>
          </Field>
          <div className="flex justify-end">
            <Button onClick={() => void criarAvaliacao()} disabled={modelos.length === 0}>Começar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
