import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlarmClock,
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  Ban,
  CircleHelp,
  Flame,
  Link2,
  MessageCircle,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { CrmEtapaRow, LeadRow } from "@/integrations/supabase/types";
import { unwrap, useEtapas } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, firstName, fmtDateTime, fmtMoney, formatPhone, normalizePhoneBR, waLink } from "@/lib/format";
import {
  aguardandoResposta,
  calcularIndicadores,
  diasNaEtapa,
  ORIGENS,
  parado,
  SLA_RESPOSTA_MIN,
  situacaoAcao,
  tempoCurto,
  TENTATIVAS_SUGERIR_PERDA,
} from "@/lib/crm";
import { Card, Empty, Field, Modal, NativeSelect, PageHeader, Pill, Stat } from "@/components/kit";
import { Conversa } from "@/components/Conversa";
import { EnviarFichaModal } from "@/components/EnviarFichaModal";
import { AgendamentoModal, type AgendamentoDraft } from "@/components/AgendamentoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/crm")({ component: Crm });

type Filtro = "todos" | "responder" | "atrasados" | "hoje" | "parados";

/** Datetime-local em horário de São Paulo. */
function paraInput(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return p.replace(" ", "T");
}
function deInput(v: string): string | null {
  const data = new Date(`${v}:00-03:00`);
  return Number.isNaN(data.getTime()) ? null : data.toISOString();
}

function useMotivos() {
  return useQuery({ queryKey: ["crm-motivos"], queryFn: () => unwrap(supabase.from("crm_motivos_perda").select("*").eq("ativo", true).order("ordem")) });
}
function useProntas() {
  return useQuery({ queryKey: ["crm-prontas"], queryFn: () => unwrap(supabase.from("crm_mensagens_prontas").select("*").eq("ativo", true).order("ordem")) });
}

// ---------------------------------------------------------------------------
// Mover de etapa com as regras: perda exige motivo; etapa aberta pede próxima ação.
// ---------------------------------------------------------------------------
type Movimento = { lead: LeadRow; etapa: CrmEtapaRow } | null;

function MoverModal({ mov, onClose, onAgendar }: { mov: Movimento; onClose: () => void; onAgendar: (l: LeadRow) => void }) {
  const qc = useQueryClient();
  const { data: motivos = [] } = useMotivos();
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const [acao, setAcao] = useState("");
  const [quando, setQuando] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mov) return;
    setMotivo("");
    setNota("");
    setAcao(mov.etapa.acao_padrao ?? "");
    setQuando(paraInput(new Date(Date.now() + (mov.etapa.acao_prazo_horas ?? 24) * 3600000).toISOString()));
  }, [mov]);

  if (!mov) return null;
  const { lead, etapa } = mov;

  async function confirmar() {
    if (busy) return;
    if (etapa.tipo === "perdido" && !motivo) return void toast.error("Escolha o motivo da perda");
    if (etapa.tipo === "aberta" && !acao.trim()) return void toast.error("Defina a próxima ação — todo lead aberto precisa de uma");
    const patch: Partial<LeadRow> = { etapa_id: etapa.id };
    if (etapa.tipo === "perdido") patch.motivo_perda = motivo;
    if (etapa.tipo === "aberta") {
      const prazo = deInput(quando);
      if (!prazo) return void toast.error("Informe a data e o horário da próxima ação.");
      patch.proxima_acao = acao.trim();
      patch.proxima_acao_em = prazo;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.from("leads").update(patch).eq("id", lead.id)
        .eq("etapa_id", lead.etapa_id).select("id").maybeSingle();
      if (error) throw error;
      void qc.invalidateQueries({ queryKey: ["leads"] });
      if (!data) {
        toast.error("O contato mudou de etapa. Abra o cartão novamente para continuar.");
        onClose();
        return;
      }
      if (nota.trim()) {
        const registro = await supabase.from("lead_atividades").insert({ lead_id: lead.id, tipo: "nota", descricao: nota.trim() });
        if (registro.error) toast.error("Etapa atualizada. A anotação não foi registrada.");
        void qc.invalidateQueries({ queryKey: ["lead-atividades", lead.id] });
      }
      toast.success(`${lead.nome} → ${etapa.nome}`);
      onClose();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={() => { if (!busy) onClose(); }} title={`Mover ${firstName(lead.nome)} para “${etapa.nome}”`}>
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
        {etapa.descricao && <p className="rounded-lg bg-rm-blue-soft/50 p-3 text-xs text-rm-ink">{etapa.descricao}</p>}

        {etapa.chave === "avaliacao_agendada" && (
          <div className="rounded-lg border border-dashed p-3 text-sm">
            O melhor jeito é <strong>agendar na agenda</strong>: o lead vai para esta etapa sozinho e o lembrete do WhatsApp já fica programado.
            <Button size="sm" className="mt-2 w-full" onClick={() => { onAgendar(lead); onClose(); }}>
              <CalendarPlus /> Agendar avaliação agora
            </Button>
          </div>
        )}

        {etapa.tipo === "perdido" && (
          <Field label="Motivo da perda (obrigatório)">
            <NativeSelect value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              <option value="">Selecione…</option>
              {motivos.map((m) => <option key={m.id} value={m.nome}>{m.nome}</option>)}
            </NativeSelect>
          </Field>
        )}

        {etapa.tipo === "ganho" && (
          <p className="text-sm text-muted-foreground">
            Normalmente o lead fecha sozinho quando o pagamento ou a forma de pagamento é registrada no Financeiro. Marque manualmente só se o pagamento foi registrado por fora.
          </p>
        )}

        {etapa.tipo === "aberta" && (
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <Field label="Próxima ação">
              <Input value={acao} onChange={(e) => setAcao(e.target.value)} />
            </Field>
            <Field label="Quando">
              <Input type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
            </Field>
          </div>
        )}

        <Field label="Anotação (opcional)">
          <Textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que foi combinado?" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={busy} onClick={() => void confirmar()}>{busy ? "Salvando…" : "Confirmar"}</Button>
        </div>
      </fieldset>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
function Crm() {
  const qc = useQueryClient();
  const etapasConsulta = useEtapas();
  const etapas = etapasConsulta.data ?? [];
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [origem, setOrigem] = useState("todas");
  const [fechados, setFechados] = useState(false);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  // "/crm?novo=1" (Respira: "cadastrar lead") já abre o formulário de Novo lead
  const novoPedido = useLocation({ select: (l) => (l.search as Record<string, unknown>)["novo"] });
  useEffect(() => {
    if (novoPedido === 1 || novoPedido === "1" || novoPedido === true) setNovo(true);
  }, [novoPedido]);
  // "/crm?busca=Maria" (links da Respira para um lead) já abre o CRM filtrado por esse nome
  const buscaPedida = useLocation({ select: (l) => (l.search as Record<string, unknown>)["busca"] });
  useEffect(() => {
    if (typeof buscaPedida === "string" || typeof buscaPedida === "number") setBusca(String(buscaPedida));
  }, [buscaPedida]);
  const [ajuda, setAjuda] = useState(false);
  const [indicadores, setIndicadores] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [mov, setMov] = useState<Movimento>(null);
  const [agendar, setAgendar] = useState<AgendamentoDraft | null>(null);
  const [, forcarTique] = useState(0);

  // Atualiza os contadores de "sem resposta há X min" a cada 30 s.
  useEffect(() => {
    const t = setInterval(() => forcarTique((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const leadsConsulta = useQuery({
    queryKey: ["leads"],
    queryFn: () => unwrap(supabase.from("leads").select("*").order("ultima_interacao_at", { ascending: false }).limit(2000)),
  });
  const leads = leadsConsulta.data ?? [];
  const falhaConsulta = etapasConsulta.isError || leadsConsulta.isError;
  const carregando = etapasConsulta.isPending || leadsConsulta.isPending;

  useEffect(() => {
    const ch = supabase
      .channel("crm-leads")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => void qc.invalidateQueries({ queryKey: ["leads"] }))
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [qc]);

  const etapaDe = useMemo(() => new Map(etapas.map((e) => [e.id, e])), [etapas]);
  const lead = leads.find((l) => l.id === abertoId) ?? null;

  function pedirMover(l: LeadRow, etapaId: string) {
    const e = etapaDe.get(etapaId);
    if (!e || l.etapa_id === etapaId) return;
    setMov({ lead: l, etapa: e });
  }

  async function agendarAvaliacao(l: LeadRow) {
    let pid = l.paciente_id;
    if (!pid) {
      const { data, error } = await supabase.rpc("converter_lead_em_paciente", { _lead_id: l.id });
      if (error || !data) return void toast.error(errMsg(error));
      pid = data;
      void qc.invalidateQueries({ queryKey: ["leads"] });
    }
    setAgendar({ paciente: { id: pid, nome: l.nome, telefone: l.telefone_e164 ?? l.telefone } });
  }

  // Filtros
  const q = busca.trim().toLowerCase();
  const digitos = q.replace(/\D/g, "");
  const visiveis = leads.filter((l) => {
    const e = etapaDe.get(l.etapa_id);
    if (q && !(l.nome.toLowerCase().includes(q) || (digitos && (l.telefone_e164 ?? "").includes(digitos)))) return false;
    if (origem !== "todas" && l.origem !== origem) return false;
    if (!fechados && e && e.tipo !== "aberta" && l.fechado_em && Date.now() - new Date(l.fechado_em).getTime() > 30 * 86400000) return false;
    if (filtro === "responder") return (aguardandoResposta(l) ?? -1) >= 0;
    if (filtro === "atrasados") return situacaoAcao(l) === "vencida";
    if (filtro === "hoje") return situacaoAcao(l) === "hoje";
    if (filtro === "parados") return parado(l, e);
    return true;
  });

  const abertos = leads.filter((l) => etapaDe.get(l.etapa_id)?.tipo === "aberta");
  const nResponder = abertos.filter((l) => l.aguardando_desde).length;
  const nAtrasados = abertos.filter((l) => situacaoAcao(l) === "vencida").length;
  const nHoje = abertos.filter((l) => situacaoAcao(l) === "hoje").length;
  const nParados = abertos.filter((l) => parado(l, etapaDe.get(l.etapa_id))).length;

  const chips: [Filtro, string, number | null, string][] = [
    ["todos", "Todos", null, ""],
    ["responder", "Responder agora", nResponder, "bg-destructive text-white"],
    ["atrasados", "Ações atrasadas", nAtrasados, "bg-destructive text-white"],
    ["hoje", "Para hoje", nHoje, "bg-warning text-white"],
    ["parados", "Parados", nParados, "bg-muted-foreground text-white"],
  ];

  return (
    <div>
      <PageHeader
        title="CRM — Funil de vendas"
        subtitle="Cada lead tem uma etapa, uma próxima ação e um prazo. Quem chama no WhatsApp entra sozinho; agenda e financeiro movem o funil automaticamente."
        actions={
          <>
            <Button variant="outline" onClick={() => setAjuda(true)}><CircleHelp /> Como usar</Button>
            <Button variant="outline" onClick={() => setIndicadores(true)}><BarChart3 /> Indicadores</Button>
            <Button disabled={!etapas.length} onClick={() => setNovo(true)}><Plus /> Novo lead</Button>
          </>
        }
      />

      {(nResponder > 0 || nAtrasados > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-danger-soft px-4 py-3 text-sm">
          <Flame className="h-4 w-4 text-destructive" />
          {nResponder > 0 && <span><strong>{nResponder}</strong> {nResponder === 1 ? "pessoa esperando" : "pessoas esperando"} resposta no WhatsApp.</span>}
          {nAtrasados > 0 && <span><strong>{nAtrasados}</strong> {nAtrasados === 1 ? "ação atrasada" : "ações atrasadas"}.</span>}
          <span className="text-muted-foreground">Responder em até {SLA_RESPOSTA_MIN} minutos multiplica as chances de agendar.</span>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {chips.map(([k, label, n, cls]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filtro === k}
            onClick={() => setFiltro(k)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${filtro === k ? "border-rm-blue bg-rm-blue text-white" : "bg-card hover:bg-muted"}`}
          >
            {label}
            {n != null && n > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold ${filtro === k ? "bg-white/25" : cls}`}>{n}</span>}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label="Buscar por nome ou telefone" className="pl-9" placeholder="Buscar nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <NativeSelect aria-label="Origem do contato" value={origem} onChange={(e) => setOrigem(e.target.value)} className="w-44">
          <option value="todas">Todas as origens</option>
          {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input type="checkbox" checked={fechados} onChange={(e) => setFechados(e.target.checked)} /> Fechados antigos
        </label>
      </div>

      {falhaConsulta && (
        <Card className="mb-3 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm">Não foi possível carregar todo o funil.</p>
          <Button size="sm" variant="outline" disabled={etapasConsulta.isFetching || leadsConsulta.isFetching} onClick={() => {
            void etapasConsulta.refetch();
            void leadsConsulta.refetch();
          }}>Tentar novamente</Button>
        </Card>
      )}
      {carregando && <p role="status" className="mb-3 text-sm text-muted-foreground">Carregando contatos e etapas…</p>}
      {!falhaConsulta && !carregando && !visiveis.length && <Empty>Nenhum contato corresponde aos filtros.</Empty>}
      <section aria-label="Etapas do funil" tabIndex={etapas.length ? 0 : undefined} className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 focus-visible:outline-ring lg:mx-0 lg:px-0">
        {etapas.map((et) => {
          const doEt = visiveis.filter((l) => l.etapa_id === et.id);
          const valor = doEt.reduce((n, l) => n + (l.valor_estimado ?? 0), 0);
          return (
            <div
              key={et.id}
              className={`w-72 shrink-0 rounded-2xl p-2.5 ${arrastando ? "ring-1 ring-dashed ring-rm-blue/30" : ""} bg-muted/60`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const l = leads.find((x) => x.id === arrastando);
                if (l) pedirMover(l, et.id);
                setArrastando(null);
              }}
            >
              <div className="mb-2 px-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: et.cor }} />
                    {et.nome}
                    <span className="text-xs font-normal text-muted-foreground">{doEt.length}</span>
                  </div>
                  {valor > 0 && <span className="text-xs text-muted-foreground">{fmtMoney(valor)}</span>}
                </div>
                {et.descricao && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground" title={et.descricao}>{et.descricao}</p>}
              </div>
              <div className="min-h-24 space-y-2">
                {doEt.map((l) => (
                  <CardLead key={l.id} l={l} etapa={et} onOpen={() => setAbertoId(l.id)} onDrag={() => setArrastando(l.id)} onDragEnd={() => setArrastando(null)} />
                ))}
              </div>
            </div>
          );
        })}
      </section>

      {lead && (
        <LeadModal
          lead={lead}
          etapa={etapaDe.get(lead.etapa_id)}
          etapas={etapas}
          onClose={() => setAbertoId(null)}
          onMover={(id) => pedirMover(lead, id)}
          onAgendar={() => void agendarAvaliacao(lead)}
        />
      )}
      <MoverModal mov={mov} onClose={() => setMov(null)} onAgendar={(l) => void agendarAvaliacao(l)} />
      <NovoLeadModal open={novo} onClose={() => setNovo(false)} etapa={etapas.find((e) => e.chave === "novo") ?? etapas[0]} />
      <AjudaModal open={ajuda} onClose={() => setAjuda(false)} etapas={etapas} />
      <IndicadoresModal open={indicadores} onClose={() => setIndicadores(false)} etapas={etapas} />
      <AgendamentoModal draft={agendar} onClose={() => setAgendar(null)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
function CardLead({ l, etapa, onOpen, onDrag, onDragEnd }: { l: LeadRow; etapa: CrmEtapaRow; onOpen: () => void; onDrag: () => void; onDragEnd: () => void }) {
  const espera = aguardandoResposta(l);
  const sit = situacaoAcao(l);
  const estaParado = parado(l, etapa);
  const dias = diasNaEtapa(l);
  const borda = espera != null && espera >= SLA_RESPOSTA_MIN ? "border-l-destructive" : estaParado ? "border-l-warning" : "border-l-transparent";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Abrir contato de ${l.nome}`}
      draggable
      onDragStart={onDrag}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (!event.repeat) onOpen();
        }
      }}
      className={`cursor-pointer rounded-xl border border-l-4 bg-card p-3 shadow-sm transition hover:ring-1 hover:ring-primary focus-visible:outline-2 focus-visible:outline-ring ${borda}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="truncate text-sm font-semibold">{l.nome}</div>
        {l.nao_lidas > 0 && <span className="rounded-full bg-[#25D366] px-1.5 text-[10px] font-bold text-white">{l.nao_lidas}</span>}
      </div>
      <div className="text-xs text-muted-foreground">{formatPhone(l.telefone_e164 ?? l.telefone)} · {ORIGENS[l.origem] ?? l.origem}</div>
      {l.interesse && <div className="mt-1 truncate text-xs">{l.interesse}</div>}

      {espera != null && etapa.tipo === "aberta" && (
        <div className={`mt-2 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${espera >= SLA_RESPOSTA_MIN ? "bg-danger-soft text-destructive" : "bg-warning-soft text-warning"}`}>
          <MessageCircle className="h-3 w-3" /> Sem resposta há {tempoCurto(espera)}
        </div>
      )}

      {etapa.tipo === "aberta" && l.proxima_acao && (
        <div
          className={`mt-2 flex items-start gap-1 text-[11px] ${sit === "vencida" ? "font-semibold text-destructive" : sit === "hoje" ? "font-semibold text-warning" : "text-muted-foreground"}`}
        >
          <AlarmClock className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="line-clamp-2">
            {l.proxima_acao}
            {l.proxima_acao_em && ` · ${sit === "vencida" ? "atrasada " : ""}${fmtDateTime(l.proxima_acao_em)}`}
          </span>
        </div>
      )}
      {etapa.tipo === "aberta" && !l.proxima_acao && (
        <div className="mt-2 text-[11px] font-semibold text-destructive">⚠ Sem próxima ação</div>
      )}
      {etapa.tipo === "perdido" && l.motivo_perda && <div className="mt-1 text-[11px] text-muted-foreground">Motivo: {l.motivo_perda}</div>}

      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span className={estaParado ? "font-semibold text-warning" : ""}>{dias === 0 ? "entrou hoje" : `${dias} d na etapa`}{estaParado ? " · parado" : ""}</span>
        {l.tentativas_sem_resposta > 0 && etapa.tipo === "aberta" && (
          <span className={l.tentativas_sem_resposta >= TENTATIVAS_SUGERIR_PERDA ? "font-semibold text-destructive" : ""}>
            {l.tentativas_sem_resposta} tentativa{l.tentativas_sem_resposta > 1 ? "s" : ""} s/ retorno
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
function LeadModal({
  lead: l,
  etapa,
  etapas,
  onClose,
  onMover,
  onAgendar,
}: {
  lead: LeadRow;
  etapa: CrmEtapaRow | undefined;
  etapas: CrmEtapaRow[];
  onClose: () => void;
  onMover: (etapaId: string) => void;
  onAgendar: () => void;
}) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: prontasTodas = [] } = useProntas();
  const [f, setF] = useState<LeadRow>(l);
  const [acao, setAcao] = useState({ texto: l.proxima_acao ?? "", quando: paraInput(l.proxima_acao_em) });
  const [nota, setNota] = useState("");
  const [ficha, setFicha] = useState(false);
  const [ignorar, setIgnorar] = useState(false);
  const [motivoIgnorar, setMotivoIgnorar] = useState("Fornecedor / empresa");

  async function confirmarIgnorar() {
    const { error } = await supabase.rpc("ignorar_contato_crm", { _lead_id: l.id, _motivo: motivoIgnorar });
    if (error) return void toast.error(errMsg(error));
    toast.success(`${l.nome} saiu do funil. Mensagens desse número não viram mais lead.`);
    void qc.invalidateQueries({ queryKey: ["leads"] });
    setIgnorar(false);
    onClose();
  }

  useEffect(() => {
    setF(l);
    setAcao({ texto: l.proxima_acao ?? "", quando: paraInput(l.proxima_acao_em) });
  }, [l]);

  useEffect(() => {
    if (l.nao_lidas > 0) void supabase.from("leads").update({ nao_lidas: 0 }).eq("id", l.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l.id]);

  const atividades = useQuery({
    queryKey: ["lead-atividades", l.id],
    queryFn: () => unwrap(supabase.from("lead_atividades").select("*").eq("lead_id", l.id).order("created_at", { ascending: false }).limit(100)),
  });

  const prontas = prontasTodas
    .filter((m) => m.etapa_chave === etapa?.chave || m.etapa_chave === null)
    .map((m) => ({ titulo: m.titulo, texto: m.texto.replace(/\{nome\}/g, firstName(l.nome)) }));

  const aberto = etapa?.tipo === "aberta";
  const wa = waLink(l.telefone_e164 ?? l.telefone);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["leads"] });
    void atividades.refetch();
  };

  async function salvarAcao(concluir: boolean) {
    if (!acao.texto.trim()) return void toast.error("Descreva a próxima ação");
    const prazo = deInput(acao.quando);
    if (!prazo) return void toast.error("Informe a data e o horário da próxima ação.");
    if (concluir && l.proxima_acao) {
      await supabase.from("lead_atividades").insert({ lead_id: l.id, tipo: "tarefa", descricao: `Concluído: ${l.proxima_acao}`, created_by: me.userId });
    }
    const { error } = await supabase.from("leads").update({ proxima_acao: acao.texto.trim(), proxima_acao_em: prazo }).eq("id", l.id);
    if (error) return void toast.error(errMsg(error));
    toast.success(concluir ? "Ação concluída e próxima agendada" : "Próxima ação salva");
    refresh();
  }

  async function registrarTentativa(tipo: "ligacao" | "tentativa", descricao: string) {
    await supabase.from("lead_atividades").insert({ lead_id: l.id, tipo, descricao, created_by: me.userId });
    const { error } = await supabase
      .from("leads")
      .update({
        tentativas_sem_resposta: l.tentativas_sem_resposta + 1,
        aguardando_desde: null,
        ultima_interacao_at: new Date().toISOString(),
        ...(l.primeira_mensagem_em && !l.primeira_resposta_em ? { primeira_resposta_em: new Date().toISOString() } : {}),
      })
      .eq("id", l.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Tentativa registrada");
    refresh();
  }

  async function salvarDados() {
    const e164 = f.telefone ? normalizePhoneBR(f.telefone) : null;
    if (f.telefone && !e164) return void toast.error("Telefone inválido");
    const { error } = await supabase
      .from("leads")
      .update({ nome: f.nome, telefone: f.telefone, telefone_e164: e164, email: f.email, origem: f.origem, interesse: f.interesse, valor_estimado: f.valor_estimado, observacoes: f.observacoes })
      .eq("id", l.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Lead atualizado");
    refresh();
  }

  async function addNota() {
    if (!nota.trim()) return;
    const { error } = await supabase.from("lead_atividades").insert({ lead_id: l.id, tipo: "nota", descricao: nota.trim(), created_by: me.userId });
    if (error) return void toast.error(errMsg(error));
    setNota("");
    void atividades.refetch();
  }

  const proximaEtapa = etapas.filter((e) => e.tipo === "aberta" && etapa && e.ordem > etapa.ordem).sort((a, b) => a.ordem - b.ordem)[0];
  const perdido = etapas.find((e) => e.tipo === "perdido");

  return (
    <>
      <Modal open onClose={onClose} title={l.nome} wide>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <NativeSelect value={l.etapa_id} onChange={(e) => onMover(e.target.value)} className="w-56">
            {etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </NativeSelect>
          {aberto && proximaEtapa && (
            <Button size="sm" variant="outline" onClick={() => onMover(proximaEtapa.id)}>Avançar → {proximaEtapa.nome}</Button>
          )}
          {aberto && perdido && (
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onMover(perdido.id)}><XCircle /> Perdido</Button>
          )}
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setIgnorar(true)} title="Fornecedor, contato pessoal, propaganda…">
            <Ban /> Não é cliente
          </Button>
          {!aberto && (
            <Button size="sm" variant="outline" onClick={() => { const e = etapas.find((x) => x.chave === "qualificacao"); if (e) onMover(e.id); }}>
              <RotateCcw /> Reabrir
            </Button>
          )}
        </div>

        {aberto && (
          <div className="mb-3 rounded-xl border bg-rm-blue-soft/40 p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><AlarmClock className="h-4 w-4 text-rm-blue" /> Próxima ação</div>
            <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
              <Input value={acao.texto} onChange={(e) => setAcao({ ...acao, texto: e.target.value })} placeholder="Ex.: Ligar para oferecer horários" />
              <Input type="datetime-local" value={acao.quando} onChange={(e) => setAcao({ ...acao, quando: e.target.value })} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void salvarAcao(false)}>Salvar</Button>
              <Button size="sm" variant="outline" onClick={() => void salvarAcao(true)}><CheckCircle2 /> Concluí a anterior · agendar esta</Button>
              <Button size="sm" variant="ghost" onClick={() => void registrarTentativa("ligacao", "Ligação feita")}><PhoneCall /> Liguei</Button>
              <Button size="sm" variant="ghost" onClick={() => void registrarTentativa("tentativa", "Mensagem enviada fora do sistema")}>Mandei msg por fora</Button>
            </div>
            {l.tentativas_sem_resposta >= TENTATIVAS_SUGERIR_PERDA && (
              <p className="mt-2 text-xs text-destructive">
                Já foram {l.tentativas_sem_resposta} tentativas sem retorno. Quase todas as conversões acontecem até a 6ª tentativa: considere marcar como perdido (“Sem resposta após várias tentativas”) e reativar mais tarde.
              </p>
            )}
          </div>
        )}

        <div className="mb-3 flex flex-wrap gap-2">
          {l.paciente_id ? (
            <Link to="/pacientes/$id" params={{ id: l.paciente_id }} className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-sm text-primary">
              <UserCheck className="h-4 w-4" /> Ver paciente
            </Link>
          ) : null}
          <Button size="sm" variant="outline" onClick={onAgendar}><CalendarPlus /> Agendar avaliação</Button>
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
            {l.telefone_e164 ? (
              <Conversa telefone={l.telefone_e164} leadId={l.id} pacienteId={l.paciente_id} prontas={prontas} />
            ) : (
              <p className="text-sm text-muted-foreground">Cadastre o WhatsApp do lead em Dados.</p>
            )}
          </TabsContent>
          <TabsContent value="dados" className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome"><Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
              <Field label="WhatsApp"><Input value={f.telefone ?? ""} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Field>
              <Field label="E-mail"><Input value={f.email ?? ""} onChange={(e) => setF({ ...f, email: e.target.value || null })} /></Field>
              <Field label="Origem">
                <NativeSelect value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value })}>
                  {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Queixa / interesse" className="sm:col-span-2">
                <Input value={f.interesse ?? ""} onChange={(e) => setF({ ...f, interesse: e.target.value || null })} placeholder="Ex.: dor lombar, Pilates 2x/semana" />
              </Field>
              <Field label="Valor estimado (R$)">
                <Input inputMode="decimal" value={f.valor_estimado ?? ""} onChange={(e) => setF({ ...f, valor_estimado: e.target.value ? Number(e.target.value.replace(",", ".")) : null })} />
              </Field>
              <Field label="Observações" className="sm:col-span-2">
                <Textarea rows={3} value={f.observacoes ?? ""} onChange={(e) => setF({ ...f, observacoes: e.target.value || null })} />
              </Field>
            </div>
            <div className="mt-3 flex justify-end"><Button onClick={() => void salvarDados()}>Salvar</Button></div>
          </TabsContent>
          <TabsContent value="historico" className="mt-3">
            <div className="mb-3 flex gap-2">
              <Input placeholder="Anotar (ligação, combinado, objeção…)" value={nota} onChange={(e) => setNota(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addNota()} />
              <Button onClick={() => void addNota()}>Anotar</Button>
            </div>
            <Card className="p-3">
              <ul className="space-y-2 text-sm">
                {(atividades.data ?? []).map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="w-28 shrink-0 text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</span>
                    <span><Pill className="mr-1 bg-muted text-muted-foreground">{a.tipo.replace("_", " ")}</Pill>{a.descricao}</span>
                  </li>
                ))}
                {(atividades.data ?? []).length === 0 && <li className="text-muted-foreground">Sem registros.</li>}
              </ul>
            </Card>
          </TabsContent>
        </Tabs>
      </Modal>
      <Modal open={ignorar} onClose={() => setIgnorar(false)} title={`${l.nome} não é cliente?`}>
        <p className="text-sm text-muted-foreground">
          O contato sai do funil e novas mensagens desse número não criam lead (continuam aparecendo em WhatsApp → Conversas). Dá para desfazer em Configurações → Funil.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Fornecedor / empresa", "Contato pessoal", "Propaganda / spam", "Já é paciente"].map((m) => (
            <button key={m} type="button" onClick={() => setMotivoIgnorar(m)} className={`rounded-full border px-3 py-1 text-xs ${motivoIgnorar === m ? "border-primary bg-primary text-primary-foreground" : ""}`}>
              {m}
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIgnorar(false)}>Cancelar</Button>
          <Button variant="destructive" onClick={() => void confirmarIgnorar()}>Tirar do funil</Button>
        </div>
      </Modal>
      <EnviarFichaModal
        open={ficha}
        onClose={() => setFicha(false)}
        destino={{ leadId: l.id, pacienteId: l.paciente_id, nome: l.nome, telefone: l.telefone_e164 ?? l.telefone }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
function NovoLeadModal({ open, onClose, etapa }: { open: boolean; onClose: () => void; etapa: CrmEtapaRow | undefined }) {
  const qc = useQueryClient();
  const me = useMe();
  const vazio = { nome: "", telefone: "", origem: "instagram", interesse: "", valor: "" };
  const [f, setF] = useState(vazio);
  async function salvar() {
    if (!etapa) return;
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
      etapa_id: etapa.id,
      responsavel_id: me.userId,
    });
    if (error) return void toast.error(errMsg(error));
    toast.success("Lead criado — a próxima ação já foi definida");
    setF(vazio);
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
        <Field label="Queixa / interesse" className="sm:col-span-2"><Input value={f.interesse} onChange={(e) => setF({ ...f, interesse: e.target.value })} /></Field>
        <Field label="Valor estimado (R$)"><Input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => void salvar()}>Salvar</Button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
function AjudaModal({ open, onClose, etapas }: { open: boolean; onClose: () => void; etapas: CrmEtapaRow[] }) {
  return (
    <Modal open={open} onClose={onClose} title="Como usar o funil" wide>
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-1 pl-5">
          <li><strong>Responda rápido.</strong> Card com faixa vermelha = alguém esperando resposta. A meta é responder em até {SLA_RESPOSTA_MIN} minutos.</li>
          <li><strong>Todo lead aberto tem uma próxima ação com data.</strong> Comece o dia pelo filtro “Ações atrasadas” e depois “Para hoje”.</li>
          <li><strong>Mude de etapa só quando o critério de saída acontecer</strong> (veja abaixo). Agendar, marcar “compareceu” e registrar pagamento movem o lead sozinhos.</li>
          <li><strong>Insista com educação.</strong> Use as mensagens prontas de follow-up (1 dia, 3 dias, 7 dias). Depois de ~6 tentativas sem retorno, marque como perdido.</li>
          <li><strong>Perdeu? Diga o porquê.</strong> O motivo é obrigatório e aparece nos Indicadores para a clínica melhorar preço, horários e abordagem.</li>
        </ol>
        <div className="space-y-2">
          {etapas.map((e) => (
            <div key={e.id} className="rounded-lg border p-3">
              <div className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: e.cor }} />{e.nome}</div>
              {e.descricao && <p className="mt-1 text-muted-foreground">{e.descricao}</p>}
              {e.acao_padrao && <p className="mt-1 text-xs">Ação padrão: <strong>{e.acao_padrao}</strong>{e.dias_alerta ? ` · alerta de parado após ${e.dias_alerta} dia(s)` : ""}</p>}
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
function IndicadoresModal({ open, onClose, etapas }: { open: boolean; onClose: () => void; etapas: CrmEtapaRow[] }) {
  const [dias, setDias] = useState(30);
  const desde = new Date(Date.now() - dias * 86400000).toISOString();
  const q = useQuery({
    queryKey: ["crm-indicadores", dias],
    enabled: open,
    queryFn: () => unwrap(supabase.from("leads").select("*").gte("created_at", desde).limit(5000)),
  });
  const r = useMemo(() => calcularIndicadores(q.data ?? [], etapas), [q.data, etapas]);
  const max = Math.max(1, ...r.porEtapa.map((p) => p.alcancaram));

  return (
    <Modal open={open} onClose={onClose} title="Indicadores do funil" wide>
      <div className="mb-4 flex items-center gap-2 text-sm">
        Leads que entraram nos últimos
        <NativeSelect value={dias} onChange={(e) => setDias(Number(e.target.value))} className="w-28">
          <option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option><option value={365}>12 meses</option>
        </NativeSelect>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Leads" value={r.total} />
        <Stat label="Viraram pacientes" value={`${r.conversao}%`} hint={`${r.ganhos} fechados`} />
        <Stat label="Comparecimento" value={r.comparecimento == null ? "—" : `${r.comparecimento}%`} hint="avaliação agendada → realizada" />
        <Stat label="1ª resposta" value={r.respostaMediaMin == null ? "—" : tempoCurto(r.respostaMediaMin)} hint={r.respondidosEm5 == null ? "" : `${r.respondidosEm5}% em até ${SLA_RESPOSTA_MIN} min`} />
      </div>

      <h3 className="mb-2 mt-5 text-base">Onde o funil perde gente</h3>
      <div className="space-y-1.5">
        {r.porEtapa.map((p) => (
          <div key={p.etapa.id} className="flex items-center gap-2 text-sm">
            <span className="w-40 shrink-0 truncate">{p.etapa.nome}</span>
            <div className="h-5 flex-1 rounded bg-muted">
              <div className="flex h-5 items-center rounded px-2 text-[11px] font-semibold text-white" style={{ width: `${Math.max(6, (p.alcancaram / max) * 100)}%`, background: p.etapa.cor }}>
                {p.alcancaram}
              </div>
            </div>
            <span className="w-10 text-right text-xs text-muted-foreground">{p.pct}%</span>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-base">Motivos de perda</h3>
          {r.motivos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum lead perdido no período.</p> : (
            <ul className="space-y-1 text-sm">
              {r.motivos.map(([m, n]) => <li key={m} className="flex justify-between"><span>{m}</span><strong>{n}</strong></li>)}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-2 text-base">Por origem</h3>
          <ul className="space-y-1 text-sm">
            {r.origens.map((o) => (
              <li key={o.origem} className="flex justify-between">
                <span>{ORIGENS[o.origem] ?? o.origem}</span>
                <span>{o.leads} leads · <strong>{o.pct}%</strong> fecham</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
