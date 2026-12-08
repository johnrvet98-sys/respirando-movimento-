import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole, CrmEtapaRow, ProfissionalRow, ServicoRow } from "@/integrations/supabase/types";
import { unwrap, useEtapas, useProfissionais, useServicos, useSettings } from "@/lib/queries";
import { ROLE_LABEL, useMe } from "@/lib/session";
import { errMsg } from "@/lib/format";
import { enviarArquivo, urlAssinada } from "@/lib/storage";
import { Card, Field, Modal, NativeSelect, PageHeader, Pill } from "@/components/kit";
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
      <Tabs defaultValue="profissionais">
        <TabsList className="flex-wrap">
          <TabsTrigger value="profissionais">Profissionais</TabsTrigger>
          <TabsTrigger value="servicos">Serviços</TabsTrigger>
          <TabsTrigger value="funil">Etapas do funil</TabsTrigger>
          <TabsTrigger value="clinica">Clínica</TabsTrigger>
          {me.isAdmin && <TabsTrigger value="usuarios">Usuários</TabsTrigger>}
        </TabsList>
        <TabsContent value="profissionais" className="mt-4"><Profissionais /></TabsContent>
        <TabsContent value="servicos" className="mt-4"><Servicos /></TabsContent>
        <TabsContent value="funil" className="mt-4"><Etapas /></TabsContent>
        <TabsContent value="clinica" className="mt-4"><Clinica /></TabsContent>
        {me.isAdmin && <TabsContent value="usuarios" className="mt-4"><Usuarios /></TabsContent>}
      </Tabs>
    </div>
  );
}

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function Profissionais() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: profs = [] } = useProfissionais(false);
  const [edit, setEdit] = useState<Partial<ProfissionalRow> | null>(null);
  const horarios = useQuery({ queryKey: ["horarios"], queryFn: () => unwrap(supabase.from("profissional_horarios").select("*").order("dia_semana")) });
  const [novoH, setNovoH] = useState({ dia: "1", inicio: "08:00", fim: "18:00" });

  async function salvar() {
    if (!edit?.nome?.trim()) return void toast.error("Informe o nome");
    const row = {
      nome: edit.nome.trim(),
      especialidade: edit.especialidade || null,
      registro: edit.registro || null,
      telefone: edit.telefone || null,
      email: edit.email || null,
      cor: edit.cor || "#0784CC",
      ativo: edit.ativo ?? true,
      cpf: edit.cpf || null,
      endereco: edit.endereco || null,
    };
    const { error } = edit.id ? await supabase.from("profissionais").update(row).eq("id", edit.id) : await supabase.from("profissionais").insert(row);
    if (error) return void toast.error(errMsg(error));
    toast.success("Profissional salvo");
    void qc.invalidateQueries({ queryKey: ["profissionais"] });
    setEdit(null);
  }

  async function addHorario() {
    if (!edit?.id) return;
    const { error } = await supabase.from("profissional_horarios").insert({ profissional_id: edit.id, dia_semana: Number(novoH.dia), inicio: novoH.inicio, fim: novoH.fim });
    if (error) return void toast.error(errMsg(error));
    void horarios.refetch();
  }

  return (
    <div>
      {me.isAdmin && <Button className="mb-4" onClick={() => setEdit({ cor: "#0784CC", ativo: true })}><Plus /> Novo profissional</Button>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {profs.map((p) => (
          <Card key={p.id} className={p.ativo ? "" : "opacity-60"}>
            <div className="flex items-center gap-3">
              <FotoProfissional prof={p} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{p.nome}</div>
                <div className="text-xs text-muted-foreground">{[p.especialidade, p.registro].filter(Boolean).join(" · ") || "—"}</div>
              </div>
              {me.isAdmin && <Button size="sm" variant="outline" onClick={() => setEdit(p)}>Editar</Button>}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {(horarios.data ?? []).filter((h) => h.profissional_id === p.id).map((h) => `${DIAS[h.dia_semana]} ${h.inicio.slice(0, 5)}–${h.fim.slice(0, 5)}`).join(" · ") || "Horários não definidos"}
            </div>
          </Card>
        ))}
      </div>

      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? "Editar profissional" : "Novo profissional"}>
        {edit && (
          <div className="space-y-3">
            <Field label="Nome"><Input value={edit.nome ?? ""} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Especialidade"><Input value={edit.especialidade ?? ""} onChange={(e) => setEdit({ ...edit, especialidade: e.target.value })} placeholder="Fisioterapia, Pilates…" /></Field>
              <Field label="CREFITO"><Input value={edit.registro ?? ""} onChange={(e) => setEdit({ ...edit, registro: e.target.value })} /></Field>
              <Field label="Telefone"><Input value={edit.telefone ?? ""} onChange={(e) => setEdit({ ...edit, telefone: e.target.value })} /></Field>
              <Field label="E-mail"><Input value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
              <Field label="CPF"><Input value={edit.cpf ?? ""} onChange={(e) => setEdit({ ...edit, cpf: e.target.value })} /></Field>
              <Field label="Endereço"><Input value={edit.endereco ?? ""} onChange={(e) => setEdit({ ...edit, endereco: e.target.value })} /></Field>
              <Field label="Cor na agenda"><Input type="color" value={edit.cor ?? "#0784CC"} onChange={(e) => setEdit({ ...edit, cor: e.target.value })} className="h-9 p-1" /></Field>
              <label className="flex items-end gap-2 pb-2 text-sm">
                <input type="checkbox" checked={edit.ativo ?? true} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo
              </label>
            </div>
            {edit.id && <FotoAssinatura prof={edit as ProfissionalRow} onChange={(patch) => setEdit({ ...edit, ...patch })} />}
            {edit.id && (
              <div className="rounded-lg border p-3">
                <div className="mb-2 text-sm font-medium">Horários de atendimento (usados no agendamento online)</div>
                <ul className="mb-2 space-y-1 text-sm">
                  {(horarios.data ?? []).filter((h) => h.profissional_id === edit.id).map((h) => (
                    <li key={h.id} className="flex items-center justify-between">
                      {DIAS[h.dia_semana]} {h.inicio.slice(0, 5)}–{h.fim.slice(0, 5)}
                      <button className="text-destructive" aria-label="Remover horário" onClick={() => void supabase.from("profissional_horarios").delete().eq("id", h.id).then(() => horarios.refetch())}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <NativeSelect value={novoH.dia} onChange={(e) => setNovoH({ ...novoH, dia: e.target.value })} className="w-24">
                    {DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </NativeSelect>
                  <Input type="time" value={novoH.inicio} onChange={(e) => setNovoH({ ...novoH, inicio: e.target.value })} />
                  <Input type="time" value={novoH.fim} onChange={(e) => setNovoH({ ...novoH, fim: e.target.value })} />
                  <Button size="sm" variant="outline" onClick={() => void addHorario()}>Adicionar</Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}>Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function FotoProfissional({ prof }: { prof: ProfissionalRow }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void urlAssinada(prof.foto_path).then((u) => vivo && setUrl(u));
    return () => {
      vivo = false;
    };
  }, [prof.foto_path]);
  return url ? (
    <img src={url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" style={{ boxShadow: `0 0 0 2px #fff, 0 0 0 4px ${prof.cor}` }} />
  ) : (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: prof.cor }}>
      {prof.nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

function FotoAssinatura({ prof, onChange }: { prof: ProfissionalRow; onChange: (p: Partial<ProfissionalRow>) => void }) {
  const qc = useQueryClient();
  const [assinUrl, setAssinUrl] = useState<string | null>(null);
  useEffect(() => {
    void urlAssinada(prof.assinatura_path).then(setAssinUrl);
  }, [prof.assinatura_path]);

  async function enviar(campo: "foto_path" | "assinatura_path", file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Envie uma imagem (PNG ou JPG)");
    try {
      const up = await enviarArquivo(`profissionais/${prof.id}`, file);
      const { error } = await supabase.from("profissionais").update({ [campo]: up.path }).eq("id", prof.id);
      if (error) throw error;
      onChange({ [campo]: up.path });
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      toast.success(campo === "foto_path" ? "Foto atualizada" : "Assinatura atualizada");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <div className="flex items-center gap-3">
        <FotoProfissional prof={prof} />
        <label className="cursor-pointer text-sm font-medium text-primary hover:underline">
          Trocar foto
          <input type="file" accept="image/*" className="hidden" onChange={(e) => void enviar("foto_path", e.target.files?.[0])} />
        </label>
      </div>
      <div>
        <div className="mb-1 text-xs text-muted-foreground">Assinatura digitalizada (sai nos documentos)</div>
        <div className="flex items-center gap-3">
          {assinUrl ? <img src={assinUrl} alt="Assinatura" className="h-12 max-w-40 rounded border bg-white object-contain" /> : <span className="text-xs text-muted-foreground">Nenhuma</span>}
          <label className="cursor-pointer text-sm font-medium text-primary hover:underline">
            Enviar
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => void enviar("assinatura_path", e.target.files?.[0])} />
          </label>
        </div>
      </div>
    </div>
  );
}

function Servicos() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: servicos = [] } = useServicos();
  const [edit, setEdit] = useState<Partial<ServicoRow> | null>(null);
  async function salvar() {
    if (!edit?.nome?.trim()) return void toast.error("Informe o nome");
    const row = {
      nome: edit.nome.trim(),
      duracao_min: edit.duracao_min ?? 50,
      valor: edit.valor ?? null,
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
      {me.isAdmin && <Button className="mb-4" onClick={() => setEdit({ duracao_min: 50, ativo: true })}><Plus /> Novo serviço</Button>}
      <Card className="p-0">
        <ul className="divide-y">
          {servicos.map((s) => (
            <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${s.ativo ? "" : "opacity-50"}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: s.cor }} />
              <span className="flex-1 text-sm font-medium">{s.nome}</span>
              <span className="text-sm text-muted-foreground">{s.duracao_min} min{s.agendamento_online ? " · online" : ""}</span>
              <span className="w-24 text-right text-sm">{s.valor != null ? s.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"}</span>
              {me.isAdmin && <Button size="sm" variant="ghost" onClick={() => setEdit(s)}>Editar</Button>}
            </li>
          ))}
        </ul>
      </Card>
      <Modal open={edit !== null} onClose={() => setEdit(null)} title="Serviço">
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome" className="col-span-2"><Input value={edit.nome ?? ""} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} /></Field>
            <Field label="Duração (min)"><Input type="number" value={edit.duracao_min ?? 50} onChange={(e) => setEdit({ ...edit, duracao_min: Number(e.target.value) || 50 })} /></Field>
            <Field label="Valor (R$)"><Input inputMode="decimal" value={edit.valor ?? ""} onChange={(e) => setEdit({ ...edit, valor: e.target.value ? Number(e.target.value.replace(",", ".")) : null })} /></Field>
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

function Usuarios() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: profs = [] } = useProfissionais(false);
  const perfis = useQuery({ queryKey: ["perfis"], queryFn: () => unwrap(supabase.from("profiles").select("*").order("created_at")) });
  const papeis = useQuery({ queryKey: ["papeis"], queryFn: () => unwrap(supabase.from("user_roles").select("*")) });

  async function toggle(userId: string, role: AppRole, tem: boolean) {
    if (userId === me.userId && role === "admin" && tem) return void toast.error("Você não pode remover seu próprio acesso de administrador.");
    const { error } = tem
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) return void toast.error(errMsg(error));
    void papeis.refetch();
  }

  async function vincular(userId: string, profId: string) {
    await supabase.from("profissionais").update({ user_id: null }).eq("user_id", userId);
    if (profId) {
      const { error } = await supabase.from("profissionais").update({ user_id: userId }).eq("id", profId);
      if (error) return void toast.error(errMsg(error));
    }
    toast.success("Vínculo atualizado");
    void qc.invalidateQueries({ queryKey: ["profissionais"] });
  }

  return (
    <Card className="p-0">
      <p className="px-4 pt-4 text-sm text-muted-foreground">
        Quem cria acesso na tela de login aparece aqui sem permissão. Marque o papel para liberar. Vincule ao cadastro de profissional para a agenda abrir já filtrada.
      </p>
      <ul className="mt-2 divide-y">
        {(perfis.data ?? []).map((u) => {
          const roles = (papeis.data ?? []).filter((r) => r.user_id === u.id).map((r) => r.role);
          return (
            <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-48 flex-1">
                <div className="text-sm font-medium">{u.nome}</div>
                <div className="text-xs text-muted-foreground">{u.email}</div>
              </div>
              {roles.length === 0 && <Pill className="bg-warning-soft text-warning">aguardando liberação</Pill>}
              <div className="flex gap-1">
                {(["admin", "profissional", "recepcao"] as AppRole[]).map((r) => {
                  const tem = roles.includes(r);
                  return (
                    <button
                      key={r}
                      onClick={() => void toggle(u.id, r, tem)}
                      className={`rounded-full border px-2.5 py-1 text-xs ${tem ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                    >
                      {ROLE_LABEL[r]}
                    </button>
                  );
                })}
              </div>
              <NativeSelect value={profs.find((p) => p.user_id === u.id)?.id ?? ""} onChange={(e) => void vincular(u.id, e.target.value)} className="w-48">
                <option value="">Sem vínculo</option>
                {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </NativeSelect>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
