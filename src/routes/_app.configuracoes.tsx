import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { CrmEtapaRow, ServicoRow } from "@/integrations/supabase/types";
import { unwrap, useEtapas, useServicos, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, lerValorBR } from "@/lib/format";
import { salvarChaveIA, statusIA } from "@/lib/importacao.functions";
import { Card, Field, Modal, NativeSelect, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/configuracoes")({ component: Configuracoes });

function Configuracoes() {
  const me = useMe();
  return (
    <div>
      <PageHeader title="Configurações" subtitle={me.isAdmin ? undefined : "Somente administradores podem alterar estas configurações."} />
      <p className="mb-3 text-sm text-muted-foreground">
        Fisioterapeutas, logins e aprovação de acessos ficam no menu <Link to="/fisioterapeutas" className="font-medium text-primary hover:underline">Fisioterapeutas</Link>.
      </p>
      <Tabs defaultValue="servicos">
        <TabsList className="flex-wrap">
          <TabsTrigger value="servicos">Serviços</TabsTrigger>
          <TabsTrigger value="funil">Etapas do funil</TabsTrigger>
          <TabsTrigger value="clinica">Clínica</TabsTrigger>
        </TabsList>
        <TabsContent value="servicos" className="mt-4"><Servicos /></TabsContent>
        <TabsContent value="funil" className="mt-4"><Etapas /></TabsContent>
        <TabsContent value="clinica" className="mt-4 space-y-4"><Clinica />{me.isAdmin && <ChaveIA />}</TabsContent>
      </Tabs>
    </div>
  );
}

function Servicos() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: servicos = [] } = useServicos();
  // valorTxt: o texto digitado ("150,50"); antes o campo virava número a cada tecla e a vírgula sumia (não dava para pôr centavos)
  const [edit, setEdit] = useState<(Partial<ServicoRow> & { valorTxt?: string }) | null>(null);
  const abrir = (s: Partial<ServicoRow>) => setEdit({ ...s, valorTxt: s.valor != null ? String(s.valor).replace(".", ",") : "" });
  async function salvar() {
    if (!edit?.nome?.trim()) return void toast.error("Informe o nome");
    const valor = lerValorBR(edit.valorTxt ?? "");
    if (Number.isNaN(valor)) return void toast.error("Valor inválido. Use, por exemplo, 150 ou 150,50.");
    const row = {
      nome: edit.nome.trim(),
      duracao_min: edit.duracao_min ?? 50,
      valor,
      cor: edit.cor ?? "#8DBA1E",
      ativo: edit.ativo ?? true,
      descricao: edit.descricao || null,
      agendamento_online: edit.agendamento_online ?? true,
    };
    const { error } = edit.id ? await supabase.from("servicos").update(row).eq("id", edit.id) : await supabase.from("servicos").insert(row);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["servicos"] });
    setEdit(null);
  }
  return (
    <div>
      {me.isAdmin && <Button className="mb-4" onClick={() => abrir({ duracao_min: 50, ativo: true })}><Plus /> Novo serviço</Button>}
      <Card className="p-0">
        <ul className="divide-y">
          {servicos.map((s) => (
            <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${s.ativo ? "" : "opacity-50"}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: s.cor }} />
              <span className="flex-1 text-sm font-medium">{s.nome}</span>
              <span className="text-sm text-muted-foreground">{s.duracao_min} min{s.agendamento_online ? " · online" : ""}{s.ativo ? "" : " · inativo"}</span>
              <span className="w-24 text-right text-sm">{s.valor != null ? s.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"}</span>
              {me.isAdmin && <Button size="sm" variant="ghost" onClick={() => abrir(s)}>Editar</Button>}
            </li>
          ))}
        </ul>
      </Card>
      <Modal open={edit !== null} onClose={() => setEdit(null)} title="Serviço">
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome" className="col-span-2"><Input value={edit.nome ?? ""} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} /></Field>
            <Field label="Duração (min)"><Input type="number" value={edit.duracao_min ?? 50} onChange={(e) => setEdit({ ...edit, duracao_min: Number(e.target.value) || 50 })} /></Field>
            <Field label="Valor (R$)"><Input inputMode="decimal" placeholder="Ex.: 150,00" value={edit.valorTxt ?? ""} onChange={(e) => setEdit({ ...edit, valorTxt: e.target.value })} /></Field>
            <Field label="Descrição (aparece no agendamento online)" className="col-span-2"><Input value={edit.descricao ?? ""} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} /></Field>
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.agendamento_online ?? true} onChange={(e) => setEdit({ ...edit, agendamento_online: e.target.checked })} /> Disponível no agendamento online</label>
            <Field label="Cor"><Input type="color" value={edit.cor ?? "#8DBA1E"} onChange={(e) => setEdit({ ...edit, cor: e.target.value })} className="h-9 p-1" /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={edit.ativo ?? true} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo</label>
            <div className="col-span-2 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}>Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Etapas() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: etapas = [] } = useEtapas();
  const [lista, setLista] = useState<CrmEtapaRow[]>([]);
  useEffect(() => setLista(etapas), [etapas]);
  const upd = (id: string, patch: Partial<CrmEtapaRow>) => setLista((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  async function salvar() {
    for (const [i, e] of lista.entries()) {
      const row = {
        nome: e.nome, cor: e.cor, tipo: e.tipo, ordem: i + 1, descricao: e.descricao || null, acao_padrao: e.acao_padrao || null,
        acao_prazo_horas: e.acao_prazo_horas ?? 24, dias_alerta: e.dias_alerta,
      };
      const { error } = e.id.startsWith("novo_")
        ? await supabase.from("crm_etapas").insert(row)
        : await supabase.from("crm_etapas").update(row).eq("id", e.id);
      if (error) return void toast.error(errMsg(error));
    }
    toast.success("Funil salvo");
    void qc.invalidateQueries({ queryKey: ["crm_etapas"] });
  }

  async function remover(e: CrmEtapaRow) {
    if (e.id.startsWith("novo_")) return setLista(lista.filter((x) => x.id !== e.id));
    if (e.chave) return void toast.error("Esta etapa é usada pelas automações (agenda/financeiro) e não pode ser removida. Você pode renomeá-la.");
    const { error } = await supabase.from("crm_etapas").delete().eq("id", e.id);
    if (error) return void toast.error("Mova os leads desta etapa antes de removê-la.");
    void qc.invalidateQueries({ queryKey: ["crm_etapas"] });
  }

  return (
    <div className="space-y-4">
      <Card>
        <p className="mb-3 text-sm text-muted-foreground">
          Cada etapa tem um <strong>critério de saída</strong> (quando avançar), uma <strong>ação padrão</strong> com prazo e um <strong>alerta de parado</strong>. As etapas com 🔗 são movidas automaticamente pela agenda e pelo financeiro.
        </p>
        <ul className="space-y-3">
          {lista.map((e, i) => (
            <li key={e.id} className="rounded-xl border p-3">
              <div className="flex items-center gap-2">
                <span className="w-6 text-xs text-muted-foreground">{i + 1}{e.chave ? " 🔗" : ""}</span>
                <Input type="color" value={e.cor} disabled={!me.isAdmin} onChange={(ev) => upd(e.id, { cor: ev.target.value })} className="h-9 w-12 p-1" />
                <Input value={e.nome} disabled={!me.isAdmin} onChange={(ev) => upd(e.id, { nome: ev.target.value })} />
                <NativeSelect value={e.tipo} disabled={!me.isAdmin || Boolean(e.chave)} onChange={(ev) => upd(e.id, { tipo: ev.target.value })} className="w-32">
                  <option value="aberta">Aberta</option><option value="ganho">Ganho</option><option value="perdido">Perdido</option>
                </NativeSelect>
                {me.isAdmin && (
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void remover(e)} aria-label="Remover etapa"><Trash2 /></Button>
                )}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_14rem_8rem_8rem]">
                <Input disabled={!me.isAdmin} placeholder="Critério de saída / o que significa" value={e.descricao ?? ""} onChange={(ev) => upd(e.id, { descricao: ev.target.value })} />
                <Input disabled={!me.isAdmin || e.tipo !== "aberta"} placeholder="Ação padrão" value={e.acao_padrao ?? ""} onChange={(ev) => upd(e.id, { acao_padrao: ev.target.value })} />
                <Input disabled={!me.isAdmin || e.tipo !== "aberta"} type="number" min={0} title="Prazo da ação (horas)" placeholder="Prazo (h)" value={e.acao_prazo_horas ?? 24} onChange={(ev) => upd(e.id, { acao_prazo_horas: Number(ev.target.value) || 0 })} />
                <Input disabled={!me.isAdmin || e.tipo !== "aberta"} type="number" min={0} title="Alerta de parado (dias)" placeholder="Parado (dias)" value={e.dias_alerta ?? ""} onChange={(ev) => upd(e.id, { dias_alerta: ev.target.value === "" ? null : Number(ev.target.value) })} />
              </div>
            </li>
          ))}
        </ul>
        {me.isAdmin && (
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setLista([
                  ...lista,
                  { id: `novo_${Date.now()}`, nome: "Nova etapa", cor: "#0784CC", tipo: "aberta", ordem: lista.length + 1, created_at: "", chave: null, descricao: null, acao_padrao: null, acao_prazo_horas: 24, dias_alerta: 3 },
                ])
              }
            >
              <Plus /> Etapa
            </Button>
            <Button onClick={() => void salvar()}>Salvar funil</Button>
          </div>
        )}
      </Card>
      <ListaSimples tabela="crm_motivos_perda" titulo="Motivos de perda" />
      <NumerosIgnorados />
      <MensagensProntas />
    </div>
  );
}

function ListaSimples({ tabela, titulo }: { tabela: "crm_motivos_perda"; titulo: string }) {
  const me = useMe();
  const q = useQuery({ queryKey: ["crm-motivos-config"], queryFn: () => unwrap(supabase.from(tabela).select("*").order("ordem")) });
  const [novo, setNovo] = useState("");
  async function add() {
    if (!novo.trim()) return;
    const { error } = await supabase.from(tabela).insert({ nome: novo.trim(), ordem: (q.data?.length ?? 0) + 1 });
    if (error) return void toast.error(errMsg(error));
    setNovo("");
    void q.refetch();
  }
  async function alternar(id: string, ativo: boolean) {
    await supabase.from(tabela).update({ ativo: !ativo }).eq("id", id);
    void q.refetch();
  }
  return (
    <Card>
      <h3 className="mb-2 text-base">{titulo}</h3>
      <div className="flex flex-wrap gap-2">
        {(q.data ?? []).map((m) => (
          <button key={m.id} disabled={!me.isAdmin} onClick={() => void alternar(m.id, m.ativo)} className={`rounded-full border px-3 py-1 text-sm ${m.ativo ? "" : "line-through opacity-50"}`} title="Tocar para ativar/desativar">
            {m.nome}
          </button>
        ))}
      </div>
      {me.isAdmin && (
        <div className="mt-3 flex gap-2">
          <Input placeholder="Novo motivo" value={novo} onChange={(e) => setNovo(e.target.value)} />
          <Button variant="outline" onClick={() => void add()}><Plus /> Adicionar</Button>
        </div>
      )}
    </Card>
  );
}

function MensagensProntas() {
  const me = useMe();
  const { data: etapas = [] } = useEtapas();
  const q = useQuery({ queryKey: ["crm-prontas-config"], queryFn: () => unwrap(supabase.from("crm_mensagens_prontas").select("*").order("ordem")) });
  const [edit, setEdit] = useState<{ id?: string; etapa_chave: string; titulo: string; texto: string } | null>(null);
  const qc = useQueryClient();
  async function salvar() {
    if (!edit || !edit.titulo.trim() || !edit.texto.trim()) return void toast.error("Preencha título e texto");
    const row = { etapa_chave: edit.etapa_chave || null, titulo: edit.titulo.trim(), texto: edit.texto.trim() };
    const { error } = edit.id ? await supabase.from("crm_mensagens_prontas").update(row).eq("id", edit.id) : await supabase.from("crm_mensagens_prontas").insert(row);
    if (error) return void toast.error(errMsg(error));
    setEdit(null);
    void q.refetch();
    void qc.invalidateQueries({ queryKey: ["crm-prontas"] });
  }
  async function remover(id: string) {
    await supabase.from("crm_mensagens_prontas").delete().eq("id", id);
    void q.refetch();
  }
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-base">Mensagens prontas do CRM</h3>
        {me.isAdmin && <Button size="sm" variant="outline" onClick={() => setEdit({ etapa_chave: "", titulo: "", texto: "" })}><Plus /> Nova</Button>}
      </div>
      <p className="mb-2 text-xs text-muted-foreground">Use {"{nome}"} para o primeiro nome. Elas aparecem na conversa do lead, conforme a etapa.</p>
      <ul className="divide-y text-sm">
        {(q.data ?? []).map((m) => (
          <li key={m.id} className="flex items-start gap-2 py-2">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{m.titulo} <span className="text-xs font-normal text-muted-foreground">· {etapas.find((e) => e.chave === m.etapa_chave)?.nome ?? "Todas as etapas"}</span></div>
              <div className="line-clamp-2 text-xs text-muted-foreground">{m.texto}</div>
            </div>
            {me.isAdmin && (
              <>
                <Button size="sm" variant="ghost" onClick={() => setEdit({ id: m.id, etapa_chave: m.etapa_chave ?? "", titulo: m.titulo, texto: m.texto })}>Editar</Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void remover(m.id)} aria-label="Remover"><Trash2 /></Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <Modal open={edit !== null} onClose={() => setEdit(null)} title="Mensagem pronta">
        {edit && (
          <div className="space-y-3">
            <Field label="Etapa">
              <NativeSelect value={edit.etapa_chave} onChange={(e) => setEdit({ ...edit, etapa_chave: e.target.value })}>
                <option value="">Todas as etapas</option>
                {etapas.filter((e) => e.chave).map((e) => <option key={e.id} value={e.chave ?? ""}>{e.nome}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Título"><Input value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} /></Field>
            <Field label="Texto"><Textarea rows={5} value={edit.texto} onChange={(e) => setEdit({ ...edit, texto: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}>Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}

function Clinica() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: s } = useSettings();
  const [f, setF] = useState({ nome: "", subtitulo: "", telefone: "", endereco: "", cidade: "", cnpj: "", online: true, antecedencia: 2, diasMax: 30 });
  useEffect(() => {
    if (s)
      setF({
        nome: s.nome, subtitulo: s.subtitulo, telefone: s.telefone ?? "", endereco: s.endereco ?? "", cidade: s.cidade ?? "", cnpj: s.cnpj ?? "",
        online: s.agendamento_online_ativo, antecedencia: s.agendamento_antecedencia_horas, diasMax: s.agendamento_dias_max,
      });
  }, [s]);
  async function salvar() {
    const { error } = await supabase.from("clinic_settings").update({
        nome: f.nome, subtitulo: f.subtitulo, telefone: f.telefone || null, endereco: f.endereco || null, cidade: f.cidade || null, cnpj: f.cnpj || null,
        agendamento_online_ativo: f.online, agendamento_antecedencia_horas: f.antecedencia, agendamento_dias_max: f.diasMax,
      }).eq("id", 1);
    if (error) return void toast.error(errMsg(error));
    toast.success("Dados salvos");
    void qc.invalidateQueries({ queryKey: ["settings"] });
  }
  return (
    <Card className="max-w-xl">
      <div className="mb-4 flex items-center gap-3">
        <img src="/logo.png" alt="" className="h-20 w-20 object-contain" />
        <p className="text-xs text-muted-foreground">Para trocar a logo, substitua o arquivo public/logo.png no repositório.</p>
      </div>
      <div className="space-y-3">
        <Field label="Nome"><Input disabled={!me.isAdmin} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Field>
        <Field label="Subtítulo"><Input disabled={!me.isAdmin} value={f.subtitulo} onChange={(e) => setF({ ...f, subtitulo: e.target.value })} /></Field>
        <Field label="Telefone"><Input disabled={!me.isAdmin} value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Field>
        <Field label="Endereço"><Input disabled={!me.isAdmin} value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} /></Field>
        <Field label="Cidade/UF (sai nos documentos)"><Input disabled={!me.isAdmin} value={f.cidade} onChange={(e) => setF({ ...f, cidade: e.target.value })} placeholder="Belo Horizonte/MG" /></Field>
        <Field label="CNPJ"><Input disabled={!me.isAdmin} value={f.cnpj} onChange={(e) => setF({ ...f, cnpj: e.target.value })} /></Field>
        <div className="rounded-lg border p-3">
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" disabled={!me.isAdmin} checked={f.online} onChange={(e) => setF({ ...f, online: e.target.checked })} /> Agendamento online ativo (página /agendar)</label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Antecedência mínima (horas)"><Input type="number" min={0} max={168} disabled={!me.isAdmin} value={f.antecedencia} onChange={(e) => setF({ ...f, antecedencia: Number(e.target.value) || 0 })} /></Field>
            <Field label="Até quantos dias à frente"><Input type="number" min={1} max={180} disabled={!me.isAdmin} value={f.diasMax} onChange={(e) => setF({ ...f, diasMax: Number(e.target.value) || 30 })} /></Field>
          </div>
        </div>
        {me.isAdmin && <Button onClick={() => void salvar()}>Salvar</Button>}
      </div>
    </Card>
  );
}

function ChaveIA() {
  const q = useQuery({ queryKey: ["status-ia"], queryFn: () => statusIA() });
  const [chave, setChave] = useState("");
  const [busy, setBusy] = useState(false);
  async function salvar(valor: string) {
    setBusy(true);
    try {
      await salvarChaveIA({ data: { chave: valor } });
      toast.success(valor ? "IA ativada: Respira e leitura de fichas" : "Chave removida");
      setChave("");
      void q.refetch();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <h3 className="mb-1 text-base">Inteligência artificial: Respira e leitura de fichas</h3>
      <p className="mb-3 text-sm text-muted-foreground">
        Ativa a assistente Respira (bolinha flutuante) e o botão “Fazer upload de dados do paciente”, em Pacientes.
        Status: {q.data?.configurada ? <strong className="text-rm-green-deep">ativada</strong> : <strong className="text-destructive">desativada</strong>}
      </p>
      <div className="flex flex-wrap gap-2">
        <Input type="password" autoComplete="off" placeholder="Chave da Anthropic (sk-ant-…)" value={chave} onChange={(e) => setChave(e.target.value)} className="max-w-md" />
        <Button disabled={busy || !chave.trim()} onClick={() => void salvar(chave.trim())}>Salvar chave</Button>
        {q.data?.configurada && <Button variant="ghost" disabled={busy} onClick={() => void salvar("")}>Remover</Button>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Crie em console.anthropic.com → API Keys (precisa de créditos). A chave fica guardada só no servidor e não aparece mais na tela.
      </p>
    </Card>
  );
}

function NumerosIgnorados() {
  const q = useQuery({ queryKey: ["crm-ignorados"], queryFn: () => unwrap(supabase.from("crm_contatos_ignorados").select("*").order("created_at", { ascending: false })) });
  async function remover(tel: string) {
    const { error } = await supabase.from("crm_contatos_ignorados").delete().eq("telefone_e164", tel);
    if (error) return void toast.error(errMsg(error));
    toast.success("Esse número volta a virar lead na próxima mensagem");
    void q.refetch();
  }
  return (
    <Card>
      <h3 className="mb-1 text-base">Números que não são clientes</h3>
      <p className="mb-2 text-xs text-muted-foreground">Fornecedores e contatos pessoais marcados com “Não é cliente” no CRM. Mensagens deles não criam lead nem recebem boas-vindas.</p>
      {(q.data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum número ignorado.</p>
      ) : (
        <ul className="divide-y text-sm">
          {(q.data ?? []).map((c) => (
            <li key={c.telefone_e164} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="font-medium">{c.nome ?? c.telefone_e164}</span>
                <span className="ml-2 text-xs text-muted-foreground">{c.telefone_e164}{c.motivo ? ` · ${c.motivo}` : ""}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => void remover(c.telefone_e164)}>Desfazer</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
