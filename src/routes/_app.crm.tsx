import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, Link2, MessageCircle, Plus, Search, UserCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { LeadRow } from "@/integrations/supabase/types";
import { unwrap, useEtapas } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDateTime, fmtMoney, formatPhone, normalizePhoneBR, waLink } from "@/lib/format";
import { Card, Field, Modal, NativeSelect, PageHeader, Pill } from "@/components/kit";
import { Conversa } from "@/components/Conversa";
import { EnviarFichaModal } from "@/components/EnviarFichaModal";
import { AgendamentoModal, type AgendamentoDraft } from "@/components/AgendamentoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/crm")({ component: Crm });

const ORIGENS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  indicacao: "Indicação",
  site: "Site",
  google: "Google",
  outro: "Outro",
};

function tempoDesde(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

function Crm() {
  const qc = useQueryClient();
  const { data: etapas = [] } = useEtapas();
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<LeadRow | null>(null);
  const [novo, setNovo] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => unwrap(supabase.from("leads").select("*").order("ultima_interacao_at", { ascending: false }).limit(1000)),
  });

  useEffect(() => {
    const ch = supabase
      .channel("crm-leads")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => void qc.invalidateQueries({ queryKey: ["leads"] }))
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [qc]);

  async function mover(lead: LeadRow, etapaId: string) {
    if (lead.etapa_id === etapaId) return;
    qc.setQueryData<LeadRow[]>(["leads"], (old) => old?.map((l) => (l.id === lead.id ? { ...l, etapa_id: etapaId } : l)));
    const { error } = await supabase.from("leads").update({ etapa_id: etapaId }).eq("id", lead.id);
    if (error) toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["leads"] });
  }

  const q = busca.trim().toLowerCase();
  const filtrados = q ? leads.filter((l) => l.nome.toLowerCase().includes(q) || (l.telefone_e164 ?? "").includes(q.replace(/\D/g, "") || "§")) : leads;
  const ganho = etapas.find((e) => e.tipo === "ganho");
  const totalFechados = ganho ? leads.filter((l) => l.etapa_id === ganho.id).length : 0;
  const taxa = leads.length ? Math.round((totalFechados / leads.length) * 100) : 0;

  return (
    <div>
      <PageHeader
        title="CRM — Funil de vendas"
        subtitle={`Quem chama no WhatsApp entra automaticamente em “${etapas[0]?.nome ?? "Novo contato"}”. Arraste os cards entre as etapas. Conversão: ${taxa}%`}
        actions={<Button onClick={() => setNovo(true)}><Plus /> Novo lead</Button>}
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar lead" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {etapas.map((et) => {
          const doEt = filtrados.filter((l) => l.etapa_id === et.id);
          const valor = doEt.reduce((n, l) => n + (l.valor_estimado ?? 0), 0);
          return (
            <div
              key={et.id}
              className="w-72 shrink-0 rounded-2xl bg-muted/60 p-3"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const l = leads.find((x) => x.id === arrastando);
                if (l) void mover(l, et.id);
                setArrastando(null);
              }}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: et.cor }} />
                  {et.nome}
                  <span className="text-xs font-normal text-muted-foreground">{doEt.length}</span>
                </div>
                {valor > 0 && <span className="text-xs text-muted-foreground">{fmtMoney(valor)}</span>}
              </div>
              <div className="min-h-24 space-y-2">
                {doEt.map((l) => (
                  <div
                    key={l.id}
                    draggable
                    onDragStart={() => setArrastando(l.id)}
                    onClick={() => setAberto(l)}
                    className="cursor-pointer rounded-xl border bg-card p-3 shadow-sm hover:ring-1 hover:ring-primary"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="truncate text-sm font-medium">{l.nome}</div>
                      {l.nao_lidas > 0 && <span className="rounded-full bg-[#25D366] px-1.5 text-[10px] font-semibold text-white">{l.nao_lidas}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatPhone(l.telefone_e164 ?? l.telefone)}</div>
                    {l.interesse && <div className="mt-1 truncate text-xs">{l.interesse}</div>}
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{ORIGENS[l.origem] ?? l.origem}</span>
                      <span>há {tempoDesde(l.ultima_interacao_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <LeadModal lead={aberto} onClose={() => setAberto(null)} onMover={mover} />
      <NovoLeadModal open={novo} onClose={() => setNovo(false)} etapaId={etapas[0]?.id ?? ""} />
    </div>
  );
}

function NovoLeadModal({ open, onClose, etapaId }: { open: boolean; onClose: () => void; etapaId: string }) {
  const qc = useQueryClient();
  const me = useMe();
  const [f, setF] = useState({ nome: "", telefone: "", origem: "instagram", interesse: "", valor: "" });
  async function salvar() {
    if (!f.nome.trim()) return void toast.error("Informe o nome");
    const e164 = f.telefone ? normalizePhoneBR(f.telefone) : null;
    if (f.telefone && !e164) return void toast.error("Telefone inválido");
    const { error } = await supabase.from("leads").insert({
      nome: f.nome.trim(),
      telefone: f.telefone || null,
      telefone_e164: e164,
      origem: f.origem,
      interesse: f.interesse || null,
      valor_estimado: f.valor ? Number(f.valor.replace(",", ".")) : null,
      etapa_id: etapaId,
      responsavel_id: me.userId,
    });
    if (error) return void toast.error(errMsg(error));
    toast.success("Lead criado");
    setF({ nome: "", telefone: "", origem: "instagram", interesse: "", valor: "" });
    void qc.invalidateQueries({ queryKey: ["leads"] });
    onClose();
  }
  return (
    <Modal open={open} onClose={onClose} title="Novo lead">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" className="sm:col-span-2"><Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field label="WhatsApp"><Input value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Field>
        <Field label="Origem">
          <NativeSelect value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value })}>
            {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Interesse" className="sm:col-span-2"><Input placeholder="Ex.: Pilates 2x/semana, dor lombar…" value={f.interesse} onChange={(e) => setF({ ...f, interesse: e.target.value })} /></Field>
        <Field label="Valor estimado (R$)"><Input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => void salvar()}>Salvar</Button>
      </div>
    </Modal>
  );
}

function LeadModal({ lead, onClose, onMover }: { lead: LeadRow | null; onClose: () => void; onMover: (l: LeadRow, etapaId: string) => Promise<void> }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: etapas = [] } = useEtapas();
  const [l, setL] = useState<LeadRow | null>(null);
  const [nota, setNota] = useState("");
  const [ficha, setFicha] = useState(false);
  const [draft, setDraft] = useState<AgendamentoDraft | null>(null);

  useEffect(() => {
    setL(lead);
    if (lead && lead.nao_lidas > 0) void supabase.from("leads").update({ nao_lidas: 0 }).eq("id", lead.id);
  }, [lead]);

  const atividades = useQuery({
    queryKey: ["lead-atividades", lead?.id],
    enabled: Boolean(lead),
    queryFn: () => unwrap(supabase.from("lead_atividades").select("*").eq("lead_id", lead?.id ?? "").order("created_at", { ascending: false }).limit(100)),
  });

  if (!l) return null;
  const wa = waLink(l.telefone_e164 ?? l.telefone);

  async function salvarCampos() {
    if (!l) return;
    const e164 = l.telefone ? normalizePhoneBR(l.telefone) : null;
    const { error } = await supabase
      .from("leads")
      .update({ nome: l.nome, telefone: l.telefone, telefone_e164: e164, email: l.email, origem: l.origem, interesse: l.interesse, valor_estimado: l.valor_estimado, observacoes: l.observacoes, motivo_perda: l.motivo_perda })
      .eq("id", l.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Lead atualizado");
    void qc.invalidateQueries({ queryKey: ["leads"] });
  }

  async function addNota() {
    if (!l || !nota.trim()) return;
    const { error } = await supabase.from("lead_atividades").insert({ lead_id: l.id, tipo: "nota", descricao: nota.trim(), created_by: me.userId });
    if (error) return void toast.error(errMsg(error));
    setNota("");
    void atividades.refetch();
  }

  async function converter(): Promise<string | null> {
    if (!l) return null;
    const { data, error } = await supabase.rpc("converter_lead_em_paciente", { _lead_id: l.id });
    if (error || !data) {
      toast.error(errMsg(error));
      return null;
    }
    toast.success("Agora é paciente!");
    setL({ ...l, paciente_id: data });
    void qc.invalidateQueries({ queryKey: ["leads"] });
    void qc.invalidateQueries({ queryKey: ["pacientes"] });
    return data;
  }

  async function agendar() {
    if (!l) return;
    const pid = l.paciente_id ?? (await converter());
    if (pid) setDraft({ paciente: { id: pid, nome: l.nome, telefone: l.telefone_e164 ?? l.telefone } });
  }

  return (
    <>
      <Modal open={lead !== null} onClose={onClose} title={l.nome} wide>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <NativeSelect
            value={l.etapa_id}
            onChange={(e) => {
              setL({ ...l, etapa_id: e.target.value });
              void onMover(l, e.target.value).then(() => atividades.refetch());
            }}
            className="w-56"
          >
            {etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </NativeSelect>
          {l.paciente_id ? (
            <Link to="/pacientes/$id" params={{ id: l.paciente_id }} className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-sm text-primary">
              <UserCheck className="h-4 w-4" /> Ver paciente
            </Link>
          ) : (
            <Button size="sm" variant="outline" onClick={() => void converter()}><UserCheck /> Virar paciente</Button>
          )}
          <Button size="sm" variant="outline" onClick={() => void agendar()}><CalendarPlus /> Agendar avaliação</Button>
          <Button size="sm" variant="outline" onClick={() => setFicha(true)}><Link2 /> Enviar ficha</Button>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
              <MessageCircle className="h-4 w-4" /> Abrir no WhatsApp
            </a>
          )}
        </div>

        <Tabs defaultValue={l.telefone_e164 ? "conversa" : "dados"}>
          <TabsList>
            <TabsTrigger value="conversa">Conversa</TabsTrigger>
            <TabsTrigger value="dados">Dados</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
          </TabsList>
          <TabsContent value="conversa" className="mt-3">
            {l.telefone_e164 ? <Conversa telefone={l.telefone_e164} leadId={l.id} pacienteId={l.paciente_id} /> : <p className="text-sm text-muted-foreground">Sem telefone.</p>}
          </TabsContent>
          <TabsContent value="dados" className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome"><Input value={l.nome} onChange={(e) => setL({ ...l, nome: e.target.value })} /></Field>
              <Field label="WhatsApp"><Input value={l.telefone ?? ""} onChange={(e) => setL({ ...l, telefone: e.target.value })} /></Field>
              <Field label="E-mail"><Input value={l.email ?? ""} onChange={(e) => setL({ ...l, email: e.target.value || null })} /></Field>
              <Field label="Origem">
                <NativeSelect value={l.origem} onChange={(e) => setL({ ...l, origem: e.target.value })}>
                  {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Interesse" className="sm:col-span-2"><Input value={l.interesse ?? ""} onChange={(e) => setL({ ...l, interesse: e.target.value || null })} /></Field>
              <Field label="Valor estimado (R$)">
                <Input inputMode="decimal" value={l.valor_estimado ?? ""} onChange={(e) => setL({ ...l, valor_estimado: e.target.value ? Number(e.target.value.replace(",", ".")) : null })} />
              </Field>
              <Field label="Motivo da perda"><Input value={l.motivo_perda ?? ""} onChange={(e) => setL({ ...l, motivo_perda: e.target.value || null })} /></Field>
              <Field label="Observações" className="sm:col-span-2"><Textarea rows={3} value={l.observacoes ?? ""} onChange={(e) => setL({ ...l, observacoes: e.target.value || null })} /></Field>
            </div>
            <div className="mt-3 flex justify-end"><Button onClick={() => void salvarCampos()}>Salvar</Button></div>
          </TabsContent>
          <TabsContent value="historico" className="mt-3">
            <div className="mb-3 flex gap-2">
              <Input placeholder="Adicionar anotação (ligação, retorno…)" value={nota} onChange={(e) => setNota(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addNota()} />
              <Button onClick={() => void addNota()}>Anotar</Button>
            </div>
            <Card className="p-3">
              <ul className="space-y-2 text-sm">
                {(atividades.data ?? []).map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="w-28 shrink-0 text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</span>
                    <span>
                      <Pill className="mr-1 bg-muted text-muted-foreground">{a.tipo.replace("_", " ")}</Pill>
                      {a.descricao}
                    </span>
                  </li>
                ))}
                {(atividades.data ?? []).length === 0 && <li className="text-muted-foreground">Sem registros.</li>}
              </ul>
            </Card>
          </TabsContent>
        </Tabs>
      </Modal>
      <EnviarFichaModal
        open={ficha}
        onClose={() => setFicha(false)}
        destino={{ leadId: l.id, pacienteId: l.paciente_id, nome: l.nome, telefone: l.telefone_e164 ?? l.telefone }}
      />
      <AgendamentoModal draft={draft} onClose={() => setDraft(null)} />
    </>
  );
}
