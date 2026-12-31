import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, Play, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDateTime, formatPhone } from "@/lib/format";
import { desconectarWhatsAppQr, processarFilaAgora, statusWhatsAppQr, testarConexaoWhatsApp } from "@/lib/whatsapp.functions";
import { Card, Empty, Field, NativeSelect, PageHeader, Pill } from "@/components/kit";
import { Conversa } from "@/components/Conversa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ClinicSettingsRow } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_app/whatsapp")({ component: WhatsAppPage });

const FILA_STATUS: Record<string, string> = {
  pending: "bg-primary-soft text-primary",
  processing: "bg-primary-soft text-primary",
  sent: "bg-success-soft text-success",
  simulated: "bg-accent text-accent-foreground",
  failed: "bg-danger-soft text-destructive",
  cancelled: "bg-muted text-muted-foreground",
  skipped: "bg-warning-soft text-warning",
};
const FILA_LABEL: Record<string, string> = {
  pending: "Agendada", processing: "Enviando", sent: "Enviada", simulated: "Simulada",
  failed: "Falhou", cancelled: "Cancelada", skipped: "Ignorada",
};
const TIPO_LABEL: Record<string, string> = { lembrete_consulta: "Lembrete", boas_vindas: "Boas-vindas", manual: "Manual" };

const ABAS = ["conversas", "fila", "config", "conexao"];

function WhatsAppPage() {
  const { data: s } = useSettings();
  // "/whatsapp?aba=fila&status=failed" (link da Respira "mensagens com falha") já abre a Fila filtrada
  const busca = useLocation({ select: (l) => l.search as Record<string, unknown> });
  const abaPedida = typeof busca["aba"] === "string" && ABAS.includes(busca["aba"]) ? busca["aba"] : "conversas";
  const statusPedido = typeof busca["status"] === "string" && busca["status"] in FILA_LABEL ? busca["status"] : "todos";
  const [aba, setAba] = useState(abaPedida);
  useEffect(() => { setAba(abaPedida); }, [abaPedida]);
  return (
    <div>
      <PageHeader title="WhatsApp" subtitle="Conversas, lembretes automáticos e conexão do WhatsApp da clínica pelo QR code." />
      {s && s.whatsapp_provider === "simulated" && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-warning-soft px-4 py-3 text-sm">
          <strong>Modo simulado:</strong> o sistema registra tudo, mas nenhuma mensagem real é enviada. Conecte o WhatsApp da clínica pelo QR Code na aba Conexão.
        </div>
      )}
      <Tabs value={aba} onValueChange={setAba}>
        <TabsList>
          <TabsTrigger value="conversas">Conversas</TabsTrigger>
          <TabsTrigger value="fila">Fila de envio</TabsTrigger>
          <TabsTrigger value="config">Mensagens automáticas</TabsTrigger>
          <TabsTrigger value="conexao">Conexão</TabsTrigger>
        </TabsList>
        <TabsContent value="conversas" className="mt-4"><Conversas /></TabsContent>
        <TabsContent value="fila" className="mt-4"><Fila statusInicial={statusPedido} /></TabsContent>
        <TabsContent value="config" className="mt-4">{s && <Automacoes s={s} />}</TabsContent>
        <TabsContent value="conexao" className="mt-4">{s && <Conexao s={s} />}</TabsContent>
      </Tabs>
    </div>
  );
}

function Conversas() {
  const qc = useQueryClient();
  const [sel, setSel] = useState<string | null>(null);
  const { data: msgs = [] } = useQuery({
    queryKey: ["whatsapp-recentes"],
    queryFn: () =>
      unwrap(
        supabase
          .from("whatsapp_mensagens")
          .select("telefone_e164, corpo, direcao, created_at, lead_id, paciente_id, leads(nome), pacientes(nome)")
          .order("created_at", { ascending: false })
          .limit(500),
      ),
  });
  useEffect(() => {
    const ch = supabase
      .channel("wa-recentes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "whatsapp_mensagens" }, () => void qc.invalidateQueries({ queryKey: ["whatsapp-recentes"] }))
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [qc]);

  const contatos = useMemo(() => {
    const m = new Map<string, (typeof msgs)[number]>();
    for (const x of msgs) if (!m.has(x.telefone_e164)) m.set(x.telefone_e164, x);
    return [...m.values()];
  }, [msgs]);
  const atual = contatos.find((c) => c.telefone_e164 === sel);

  if (contatos.length === 0) return <Empty>Nenhuma conversa ainda. Depois de conectar o WhatsApp em “Conexão” (QR code), as mensagens recebidas aparecem aqui e viram leads no CRM.</Empty>;

  return (
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      <Card className="max-h-[32rem] overflow-y-auto p-2">
        {contatos.map((c) => (
          <button
            key={c.telefone_e164}
            onClick={() => setSel(c.telefone_e164)}
            className={`w-full rounded-lg px-3 py-2 text-left hover:bg-muted ${sel === c.telefone_e164 ? "bg-primary-soft" : ""}`}
          >
            <div className="flex justify-between text-sm font-medium">
              <span className="truncate">{c.pacientes?.nome ?? c.leads?.nome ?? formatPhone(c.telefone_e164)}</span>
              {c.direcao === "in" && <span className="h-2 w-2 shrink-0 rounded-full bg-[#25D366]" />}
            </div>
            <div className="truncate text-xs text-muted-foreground">{c.corpo}</div>
          </button>
        ))}
      </Card>
      <Card>
        {atual ? (
          <>
            <div className="mb-2 text-sm font-semibold">
              {atual.pacientes?.nome ?? atual.leads?.nome ?? ""} <span className="font-normal text-muted-foreground">{formatPhone(atual.telefone_e164)}</span>
            </div>
            <Conversa telefone={atual.telefone_e164} leadId={atual.lead_id} pacienteId={atual.paciente_id} />
          </>
        ) : (
          <p className="py-16 text-center text-sm text-muted-foreground">Escolha uma conversa.</p>
        )}
      </Card>
    </div>
  );
}

function Fila({ statusInicial = "todos" }: { statusInicial?: string }) {
  const [status, setStatus] = useState(statusInicial);
  useEffect(() => { setStatus(statusInicial); }, [statusInicial]);
  const [rodando, setRodando] = useState(false);
  const fila = useQuery({
    queryKey: ["fila", status],
    queryFn: () => {
      let q = supabase.from("message_queue").select("*, pacientes(nome), leads(nome)").order("scheduled_for", { ascending: false }).limit(200);
      if (status !== "todos") q = q.eq("status", status);
      return unwrap(q);
    },
  });

  async function rodar() {
    setRodando(true);
    try {
      const r = await processarFilaAgora();
      toast.success(`Processadas: ${r.claimed} · enviadas ${r.sent} · simuladas ${r.simulated} · falhas ${r.failed}`);
      void fila.refetch();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setRodando(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
          <option value="todos">Todos os status</option>
          {Object.entries(FILA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <Button variant="outline" onClick={() => void fila.refetch()}><RefreshCw /> Atualizar</Button>
        <Button onClick={() => void rodar()} disabled={rodando}><Play /> Processar agora</Button>
      </div>
      {(fila.data ?? []).length === 0 ? (
        <Empty>Fila vazia. Cada agendamento gera um lembrete automático.</Empty>
      ) : (
        <div className="overflow-x-auto card-elegant">
          <table className="w-full text-sm">
            <thead className="bg-rm-blue-soft/50 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <tr><th className="px-3 py-2">Para</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Quando</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Detalhe</th></tr>
            </thead>
            <tbody className="divide-y">
              {(fila.data ?? []).map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2">{m.pacientes?.nome ?? m.leads?.nome ?? "—"}<div className="text-xs text-muted-foreground">{formatPhone(m.telefone_e164)}</div></td>
                  <td className="px-3 py-2">{TIPO_LABEL[m.tipo] ?? m.tipo}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmtDateTime(m.sent_at ?? m.scheduled_for)}</td>
                  <td className="px-3 py-2"><Pill className={FILA_STATUS[m.status] ?? ""}>{FILA_LABEL[m.status] ?? m.status}</Pill></td>
                  <td className="max-w-xs px-3 py-2 text-xs text-muted-foreground">{m.last_error ?? m.corpo_preview ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function useSalvarSettings() {
  const qc = useQueryClient();
  return async (patch: Partial<ClinicSettingsRow>) => {
    const { error } = await supabase.from("clinic_settings").update(patch).eq("id", 1);
    if (error) return void toast.error(errMsg(error));
    toast.success("Configurações salvas");
    void qc.invalidateQueries({ queryKey: ["settings"] });
  };
}

function Automacoes({ s }: { s: ClinicSettingsRow }) {
  const me = useMe();
  const salvar = useSalvarSettings();
  const [f, setF] = useState(s);
  useEffect(() => setF(s), [s]);
  const dis = !me.isAdmin;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h3 className="mb-3 font-semibold">Lembrete de consulta</h3>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm"><Switch disabled={dis} checked={f.lembrete_ativo} onCheckedChange={(v) => setF({ ...f, lembrete_ativo: v })} /> Enviar lembrete automático</label>
          <Field label="Quantas horas antes">
            <Input disabled={dis} type="number" min={1} max={168} value={f.lembrete_horas_antes} onChange={(e) => setF({ ...f, lembrete_horas_antes: Number(e.target.value) || 3 })} className="w-32" />
          </Field>
          <Field label="Texto (variáveis: {paciente} {servico} {quando} {clinica} {data} {hora} {profissional})">
            <Textarea disabled={dis} rows={4} value={f.lembrete_texto} onChange={(e) => setF({ ...f, lembrete_texto: e.target.value })} />
          </Field>
          <Field label="Nome do template aprovado na Meta (obrigatório para envio real)">
            <Input disabled={dis} placeholder="ex.: lembrete_consulta" value={f.lembrete_template_name ?? ""} onChange={(e) => setF({ ...f, lembrete_template_name: e.target.value || null })} />
          </Field>
          <p className="text-xs text-muted-foreground">No template da Meta, use 4 variáveis nesta ordem: {"{{1}}"} paciente, {"{{2}}"} data, {"{{3}}"} hora, {"{{4}}"} profissional. O paciente pode responder “CONFIRMO” e o agendamento é confirmado sozinho.</p>
        </div>
      </Card>
      <Card>
        <h3 className="mb-3 font-semibold">Novo contato (CRM)</h3>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm"><Switch disabled={dis} checked={f.crm_criar_lead_automatico} onCheckedChange={(v) => setF({ ...f, crm_criar_lead_automatico: v })} /> Criar lead automaticamente quando alguém novo chamar</label>
          <Field label="Resposta de boas-vindas (variáveis: {nome} {clinica})">
            <Textarea disabled={dis} rows={3} value={f.boas_vindas_texto} onChange={(e) => setF({ ...f, boas_vindas_texto: e.target.value })} />
          </Field>
        </div>
      </Card>
      {me.isAdmin && (
        <div className="lg:col-span-2">
          <Button
            onClick={() =>
              void salvar({
                lembrete_ativo: f.lembrete_ativo,
                lembrete_horas_antes: f.lembrete_horas_antes,
                lembrete_texto: f.lembrete_texto,
                lembrete_template_name: f.lembrete_template_name,
                crm_criar_lead_automatico: f.crm_criar_lead_automatico,
                boas_vindas_texto: f.boas_vindas_texto,
              })
            }
          >
            Salvar
          </Button>
        </div>
      )}
    </div>
  );
}

function ConexaoQr() {
  const me = useMe();
  const q = useQuery({ queryKey: ["whatsapp-qr"], queryFn: () => statusWhatsAppQr(), refetchInterval: 3000 });
  const d = q.data;
  const NOMES: Record<string, [string, string]> = {
    conectado: ["Conectado", "bg-success-soft text-success"],
    aguardando_qr: ["Aguardando leitura do QR", "bg-warning-soft text-warning"],
    desconectado: ["Desconectado — reconectando…", "bg-danger-soft text-destructive"],
  };
  const st = d && "status" in d ? (NOMES[d.status] ?? [d.status, "bg-muted text-muted-foreground"]) : null;

  async function desconectar() {
    if (!confirm("Desconectar este número? Vai aparecer um QR novo para conectar outro aparelho.")) return;
    try {
      await desconectarWhatsAppQr();
      toast.success("Desconectado. Leia o novo QR Code.");
      void q.refetch();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <Card className="lg:col-span-2">
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-64 flex-1">
          <h3 className="font-semibold">WhatsApp por QR Code</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Conecta o WhatsApp da clínica como o WhatsApp Web, sem API da Meta. No celular: <strong>WhatsApp → Aparelhos conectados → Conectar aparelho</strong> e aponte para o QR.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!d ? (
              <Pill className="bg-muted text-muted-foreground">Verificando…</Pill>
            ) : !d.configurado ? (
              <Pill className="bg-muted text-muted-foreground">Servidor do WhatsApp ainda não configurado</Pill>
            ) : !d.online ? (
              <Pill className="bg-danger-soft text-destructive">Servidor fora do ar: {d.erro}</Pill>
            ) : (
              st && <Pill className={st[1]}>{st[0]}</Pill>
            )}
            {d && "numero" in d && d.numero && <span className="text-sm">Número: <strong>{formatPhone(d.numero)}</strong></span>}
          </div>
          {d && "status" in d && d.status === "conectado" && me.isAdmin && (
            <Button size="sm" variant="outline" className="mt-3" onClick={() => void desconectar()}>Desconectar / trocar número</Button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Depois de conectar, escolha “WhatsApp por QR Code” como provedor abaixo e ligue o envio. Use um número só da clínica e evite mensagens em massa para não ser bloqueado.
          </p>
        </div>
        {d && "qr" in d && d.qr && (
          <img src={d.qr} alt="QR Code do WhatsApp" className="h-64 w-64 rounded-xl border bg-white p-2" />
        )}
      </div>
    </Card>
  );
}

function Conexao({ s }: { s: ClinicSettingsRow }) {
  const me = useMe();
  const salvar = useSalvarSettings();
  const [f, setF] = useState(s);
  useEffect(() => setF(s), [s]);
  const [teste, setTeste] = useState<Awaited<ReturnType<typeof testarConexaoWhatsApp>> | null>(null);
  const webhook = typeof window !== "undefined" ? `${window.location.origin}/api/public/whatsapp/webhook` : "";
  const dis = !me.isAdmin;

  const Item = ({ ok, children }: { ok: boolean | undefined; children: React.ReactNode }) => (
    <li className="flex items-start gap-2">
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <span>{children}</span>
    </li>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ConexaoQr />
      <Card>
        <h3 className="mb-3 font-semibold">Envio</h3>
        <div className="space-y-3">
          <Field label="Provedor">
            <NativeSelect disabled={dis} value={f.whatsapp_provider} onChange={(e) => setF({ ...f, whatsapp_provider: e.target.value })}>
              <option value="simulated">Simulado (não envia)</option>
              <option value="qr_code">WhatsApp por QR Code (celular da clínica)</option>
              <option value="meta_cloud">Meta — WhatsApp Business Cloud API</option>
            </NativeSelect>
          </Field>
          <label className="flex items-center gap-2 text-sm"><Switch disabled={dis} checked={f.whatsapp_envio_ativo} onCheckedChange={(v) => setF({ ...f, whatsapp_envio_ativo: v })} /> Envio real ativado</label>
          <label className="flex items-center gap-2 text-sm"><Switch disabled={dis} checked={f.whatsapp_modo_teste} onCheckedChange={(v) => setF({ ...f, whatsapp_modo_teste: v })} /> Modo teste (tudo vai para o número abaixo)</label>
          <Field label="Número de teste"><Input disabled={dis} value={f.whatsapp_numero_teste ?? ""} onChange={(e) => setF({ ...f, whatsapp_numero_teste: e.target.value || null })} placeholder="(31) 99999-9999" /></Field>
          {me.isAdmin && (
            <Button
              onClick={() =>
                void salvar({
                  whatsapp_provider: f.whatsapp_provider,
                  whatsapp_envio_ativo: f.whatsapp_envio_ativo,
                  whatsapp_modo_teste: f.whatsapp_modo_teste,
                  whatsapp_numero_teste: f.whatsapp_numero_teste,
                })
              }
            >
              Salvar
            </Button>
          )}
        </div>
      </Card>
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Checklist da Meta</h3>
          <Button size="sm" variant="outline" onClick={() => void testarConexaoWhatsApp().then(setTeste).catch((e) => toast.error(errMsg(e)))}>Testar</Button>
        </div>
        <ul className="space-y-2 text-sm">
          <Item ok={teste?.configurado.token}>WHATSAPP_ACCESS_TOKEN no servidor</Item>
          <Item ok={teste?.configurado.phoneNumberId}>WHATSAPP_PHONE_NUMBER_ID no servidor</Item>
          <Item ok={teste?.configurado.appSecret}>META_APP_SECRET (valida o webhook)</Item>
          <Item ok={teste?.configurado.verifyToken}>WHATSAPP_VERIFY_TOKEN (verificação do webhook)</Item>
          <Item ok={teste?.configurado.cron}>CRON_SECRET (fila automática)</Item>
          <Item ok={teste?.conexao?.ok}>
            Conexão com a Meta{" "}
            {teste?.conexao && (teste.conexao.ok ? `— ${teste.conexao.nome ?? ""} ${teste.conexao.numero}` : `— ${teste.conexao.error}`)}
          </Item>
        </ul>
        <div className="mt-4 rounded-lg bg-muted p-3 text-xs">
          <div className="font-medium">URL do webhook para colar na Meta:</div>
          <code className="break-all">{webhook}</code>
          <div className="mt-1 text-muted-foreground">Assine o campo “messages”.</div>
        </div>
      </Card>
    </div>
  );
}
