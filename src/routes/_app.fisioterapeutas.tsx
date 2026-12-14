import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Camera, Check, Eye, KeyRound, Pencil, Plus, Power, ShieldCheck, Stethoscope, Trash2, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole, ProfissionalRow, SolicitacaoAcessoRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais } from "@/lib/queries";
import { ROLE_LABEL, useMe } from "@/lib/session";
import { errMsg, fmtDateTime, formatPhone } from "@/lib/format";
import {
  alterarSenhaFisioterapeuta,
  criarLoginFisioterapeuta,
  definirAtivoFisioterapeuta,
  definirNivelAcesso,
  excluirFisioterapeuta,
} from "@/lib/fisioterapeutas.functions";
import { Card, Field, Modal, NativeSelect, PageHeader, Pill } from "@/components/kit";
import {
  EditorFotoProfissional,
  enviarFotoProfissional,
  FotoAssinatura,
  FotoProfissional,
  SeletorFotoProfissional,
  type FotoPendente,
  vincularFotoProfissional,
} from "@/components/ProfissionalFotos";
import { CamposProfissional, linhaProfissional, soDigitos, type FormProfissional as Form } from "@/components/ProfissionalCampos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_app/fisioterapeutas")({ component: FisioterapeutasPage });

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const NIVEIS: AppRole[] = ["profissional", "recepcao", "contabilidade", "admin"];
const NIVEL_LABEL: Record<AppRole, string> = { profissional: "Fisioterapeuta", recepcao: "Recepção", contabilidade: "Contabilidade", admin: "Administrador" };

function usePapeis() {
  return useQuery({ queryKey: ["papeis"], queryFn: () => unwrap(supabase.from("user_roles").select("*")) });
}
function useHorarios() {
  return useQuery({ queryKey: ["horarios"], queryFn: () => unwrap(supabase.from("profissional_horarios").select("*").order("dia_semana")) });
}

type ModalState =
  | { modo: "novo" }
  | { modo: "editar"; prof: ProfissionalRow }
  | { modo: "ver"; prof: ProfissionalRow }
  | { modo: "foto"; prof: ProfissionalRow }
  | { modo: "login"; prof: ProfissionalRow }
  | { modo: "senha"; prof: ProfissionalRow }
  | { modo: "excluir"; prof: ProfissionalRow }
  | null;

function FisioterapeutasPage() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: profs = [] } = useProfissionais(false);
  const papeis = usePapeis();
  const horarios = useHorarios();
  const [modal, setModal] = useState<ModalState>(null);
  const [verInativos, setVerInativos] = useState(false);

  const lista = profs.filter((p) => verInativos || p.ativo);
  const papeisDe = (uid: string | null) => (papeis.data ?? []).filter((r) => r.user_id === uid).map((r) => r.role);
  const podeEditar = (p: ProfissionalRow) => me.isAdmin || (me.userId !== null && p.user_id === me.userId);

  async function alternarAtivo(p: ProfissionalRow) {
    try {
      await definirAtivoFisioterapeuta({ data: { profissionalId: p.id, ativo: !p.ativo } });
      toast.success(p.ativo ? `${p.nome} desativado(a) — some da agenda e o login fica bloqueado` : `${p.nome} ativado(a)`);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fisioterapeutas"
        subtitle="Equipe da clínica: cadastro profissional, foto e assinatura, horários de atendimento e acesso ao sistema."
        actions={me.isAdmin ? <Button onClick={() => setModal({ modo: "novo" })}><Plus /> Novo fisioterapeuta</Button> : undefined}
      />

      {me.isAdmin && <SolicitacoesAcesso profs={profs} />}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base">Equipe ({lista.length})</h2>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input type="checkbox" checked={verInativos} onChange={(e) => setVerInativos(e.target.checked)} /> Mostrar inativos
          </label>
        </div>
        {lista.length === 0 ? (
          <Card className="text-center text-sm text-muted-foreground">
            <Stethoscope className="mx-auto mb-2 h-8 w-8 text-rm-blue" />
            Nenhum fisioterapeuta cadastrado ainda.
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lista.map((p) => {
              const roles = papeisDe(p.user_id);
              const hs = (horarios.data ?? []).filter((h) => h.profissional_id === p.id);
              return (
                <Card key={p.id} className={p.ativo ? "" : "opacity-60"}>
                  <div className="flex items-start gap-3">
                    <FotoProfissional prof={p} size={56} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{p.nome}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.especialidade || "Fisioterapia"}
                        {p.registro && ` · CREFITO ${p.registro}${p.registro_uf ? `/${p.registro_uf}` : ""}`}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <Pill className={p.ativo ? "bg-rm-green-soft text-rm-green-deep" : "bg-muted text-muted-foreground"}>{p.ativo ? "Ativo" : "Inativo"}</Pill>
                        {p.user_id ? (
                          roles.map((r) => <Pill key={r} className="bg-rm-blue-soft text-rm-blue-deep">{NIVEL_LABEL[r]}</Pill>)
                        ) : (
                          <Pill className="bg-warning-soft text-warning">Sem login</Pill>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {hs.map((h) => `${DIAS[h.dia_semana]} ${h.inicio.slice(0, 5)}–${h.fim.slice(0, 5)}`).join(" · ") || "Horários não definidos"}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1 border-t pt-2">
                    <Button size="sm" variant="ghost" onClick={() => setModal({ modo: "ver", prof: p })}><Eye /> Perfil</Button>
                    {podeEditar(p) && (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setModal({ modo: "editar", prof: p })}><Pencil /> Editar</Button>
                        <Button size="sm" variant="ghost" onClick={() => setModal({ modo: "foto", prof: p })}>
                          <Camera /> {p.foto_path ? "Trocar foto" : "Adicionar foto"}
                        </Button>
                      </>
                    )}
                    {me.isAdmin && (
                      <>
                        {p.user_id ? (
                          <Button size="sm" variant="ghost" onClick={() => setModal({ modo: "senha", prof: p })}><KeyRound /> Senha</Button>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => setModal({ modo: "login", prof: p })}><UserPlus /> Criar login</Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => void alternarAtivo(p)} title={p.ativo ? "Desativar" : "Ativar"}>
                          <Power /> {p.ativo ? "Desativar" : "Ativar"}
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setModal({ modo: "excluir", prof: p })} aria-label="Excluir">
                          <Trash2 />
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {me.isAdmin && <NiveisDeAcesso profs={profs} />}

      {modal?.modo === "novo" && <EditarModal onClose={() => setModal(null)} />}
      {modal?.modo === "editar" && <EditarModal prof={modal.prof} onClose={() => setModal(null)} />}
      {modal?.modo === "ver" && <PerfilModal prof={modal.prof} papeis={papeisDe(modal.prof.user_id)} onClose={() => setModal(null)} />}
      {modal?.modo === "foto" && podeEditar(modal.prof) && (
        <Modal open onClose={() => setModal(null)} title={`Foto de perfil · ${modal.prof.nome}`}>
          <EditorFotoProfissional prof={modal.prof} size={64} />
        </Modal>
      )}
      {modal?.modo === "login" && <LoginModal prof={modal.prof} onClose={() => setModal(null)} />}
      {modal?.modo === "senha" && <SenhaModal prof={modal.prof} onClose={() => setModal(null)} />}
      {modal?.modo === "excluir" && <ExcluirModal prof={modal.prof} onClose={() => setModal(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Solicitações de acesso: aprovar escolhendo o nível e o fisioterapeuta cadastrado.
// ---------------------------------------------------------------------------
function sugerir(s: SolicitacaoAcessoRow, profs: ProfissionalRow[]): string {
  const livres = profs.filter((p) => !p.user_id);
  const email = (s.email ?? "").toLowerCase();
  const cpf = soDigitos(s.cpf);
  const crefito = soDigitos(s.registro);
  const nome = s.nome.trim().toLowerCase();
  const m =
    livres.find((p) => email && (p.email ?? "").toLowerCase() === email) ??
    livres.find((p) => cpf && soDigitos(p.cpf) === cpf) ??
    livres.find((p) => crefito && soDigitos(p.registro) === crefito) ??
    livres.find((p) => p.nome.trim().toLowerCase() === nome);
  return m ? m.id : "novo";
}

function SolicitacoesAcesso({ profs }: { profs: ProfissionalRow[] }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["solicitacoes-acesso"],
    queryFn: () => unwrap(supabase.from("solicitacoes_acesso").select("*").order("created_at", { ascending: false })),
  });
  const [escolha, setEscolha] = useState<Record<string, { nivel: AppRole; vinculo: string }>>({});
  const [recusando, setRecusando] = useState<SolicitacaoAcessoRow | null>(null);
  const [motivo, setMotivo] = useState("");
  const [historico, setHistorico] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = q.data ?? [];
  const pendentes = rows.filter((r) => r.status === "pendente");
  const outros = rows.filter((r) => r.status !== "pendente");
  const livres = profs.filter((p) => !p.user_id);

  function valor(s: SolicitacaoAcessoRow) {
    return escolha[s.id] ?? { nivel: "profissional" as AppRole, vinculo: sugerir(s, profs) };
  }

  async function aprovar(s: SolicitacaoAcessoRow) {
    const v = valor(s);
    const vinculo = v.nivel === "contabilidade" ? "nenhum" : v.vinculo;
    if (v.nivel === "admin" && !confirm(`${s.nome} terá acesso total: todos os pacientes, financeiro e gestão de usuários. Confirmar?`)) return;
    setBusy(s.id);
    const { error } = await supabase.rpc("aprovar_solicitacao_acesso", {
      _id: s.id,
      _nivel: v.nivel,
      _profissional_id: vinculo !== "novo" && vinculo !== "nenhum" ? vinculo : null,
      _criar_profissional: vinculo === "novo",
    });
    setBusy(null);
    if (error) return void toast.error(errMsg(error));
    toast.success(`${s.nome} aprovado(a) como ${NIVEL_LABEL[v.nivel]}`);
    void q.refetch();
    void qc.invalidateQueries({ queryKey: ["profissionais"] });
    void qc.invalidateQueries({ queryKey: ["papeis"] });
    void qc.invalidateQueries({ queryKey: ["nav-acessos"] });
  }

  async function recusar() {
    if (!recusando) return;
    const { error } = await supabase.rpc("recusar_solicitacao_acesso", { _id: recusando.id, _motivo: motivo || null });
    if (error) return void toast.error(errMsg(error));
    toast.success("Solicitação recusada");
    setRecusando(null);
    setMotivo("");
    void q.refetch();
    void qc.invalidateQueries({ queryKey: ["nav-acessos"] });
  }

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-rm-blue" />
        <h2 className="text-base">Solicitações de acesso</h2>
        {pendentes.length > 0 && <Pill className="bg-rm-green text-white">{pendentes.length} pendente{pendentes.length > 1 ? "s" : ""}</Pill>}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Quem clica em “Solicitar acesso” na tela de login aparece aqui. Escolha o nível e a qual fisioterapeuta cadastrado a conta pertence — assim a agenda e os atendimentos já ficam no nome certo.
      </p>
      {pendentes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>}
      <div className="space-y-2">
        {pendentes.map((s) => {
          const v = valor(s);
          const sugerido = sugerir(s, profs);
          return (
            <div key={s.id} className="rounded-xl border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold">{s.nome}</div>
                  <div className="text-xs text-muted-foreground">
                    {[s.email, s.telefone && formatPhone(s.telefone), s.cpf && `CPF ${s.cpf}`, s.registro && `CREFITO ${s.registro}${s.registro_uf ? `/${s.registro_uf}` : ""}`].filter(Boolean).join(" · ")}
                  </div>
                  <div className="text-[11px] text-muted-foreground">Pedido em {fmtDateTime(s.created_at)}</div>
                </div>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[11rem_1fr_auto]">
                <NativeSelect value={v.nivel} onChange={(e) => setEscolha({ ...escolha, [s.id]: { ...v, nivel: e.target.value as AppRole } })}>
                  {NIVEIS.map((n) => <option key={n} value={n}>{NIVEL_LABEL[n]}</option>)}
                </NativeSelect>
                {v.nivel === "contabilidade" ? (
                  <p className="self-center rounded-lg bg-rm-blue-soft/50 px-3 py-2 text-xs text-rm-ink">
                    Contabilidade vê só o Financeiro e, dos pacientes, nome, CPF, e-mail e endereço. Sem cadastro de fisioterapeuta.
                  </p>
                ) : (
                <NativeSelect value={v.vinculo} onChange={(e) => setEscolha({ ...escolha, [s.id]: { ...v, vinculo: e.target.value } })}>
                  <optgroup label="Vincular ao fisioterapeuta cadastrado">
                    {livres.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}{p.registro ? ` (CREFITO ${p.registro})` : ""}{p.id === sugerido ? " — sugerido" : ""}
                      </option>
                    ))}
                  </optgroup>
                  <option value="novo">➕ Criar novo cadastro com os dados enviados</option>
                  <option value="nenhum">Não é fisioterapeuta (sem cadastro)</option>
                </NativeSelect>
                )}
                <div className="flex gap-2">
                  <Button size="sm" disabled={busy === s.id} onClick={() => void aprovar(s)}><Check /> Aprovar</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => setRecusando(s)}><X /> Recusar</Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {outros.length > 0 && (
        <div className="mt-3">
          <button className="text-xs font-medium text-primary hover:underline" onClick={() => setHistorico(!historico)}>
            {historico ? "Ocultar" : "Ver"} histórico ({outros.length})
          </button>
          {historico && (
            <ul className="mt-2 divide-y text-sm">
              {outros.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{s.nome} <span className="text-xs text-muted-foreground">{s.email}</span></span>
                  <span className="text-xs">
                    {s.status === "aprovado" ? (
                      <Pill className="bg-rm-green-soft text-rm-green-deep">Aprovado · {s.nivel ? NIVEL_LABEL[s.nivel] : ""}</Pill>
                    ) : (
                      <Pill className="bg-danger-soft text-destructive">Recusado{s.motivo_recusa ? ` · ${s.motivo_recusa}` : ""}</Pill>
                    )}
                    <span className="ml-2 text-muted-foreground">{fmtDateTime(s.revisado_em)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Modal open={recusando !== null} onClose={() => setRecusando(null)} title={`Recusar acesso de ${recusando?.nome ?? ""}`}>
        <Field label="Motivo (aparece para a pessoa)">
          <Textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Opcional" />
        </Field>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRecusando(null)}>Cancelar</Button>
          <Button variant="destructive" onClick={() => void recusar()}>Recusar</Button>
        </div>
      </Modal>
    </Card>
  );
}

// ---------------------------------------------------------------------------
function NiveisDeAcesso({ profs }: { profs: ProfissionalRow[] }) {
  const me = useMe();
  const qc = useQueryClient();
  const papeis = usePapeis();
  const perfis = useQuery({ queryKey: ["perfis"], queryFn: () => unwrap(supabase.from("profiles").select("*").order("nome")) });
  const comPapel = (perfis.data ?? []).filter((u) => (papeis.data ?? []).some((r) => r.user_id === u.id));

  async function alternar(userId: string, atuais: AppRole[], r: AppRole) {
    const novos = atuais.includes(r) ? atuais.filter((x) => x !== r) : [...atuais, r];
    if (r === "admin" && !atuais.includes(r) && !confirm("Administrador acessa tudo e gerencia usuários. Confirmar?")) return;
    if (novos.length === 0 && !confirm("Sem nenhum nível a pessoa perde o acesso ao sistema. Confirmar?")) return;
    try {
      await definirNivelAcesso({ data: { userId, niveis: novos } });
      toast.success("Nível de acesso atualizado");
      void papeis.refetch();
    } catch (e) {
      toast.error(errMsg(e));
    }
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
      <div className="flex items-center gap-2 px-4 pt-4">
        <ShieldCheck className="h-5 w-5 text-rm-blue" />
        <h2 className="text-base">Usuários e níveis de acesso</h2>
      </div>
      <p className="px-4 pt-1 text-xs text-muted-foreground">
        Fisioterapeuta: pacientes, prontuário e agenda. Recepção: agenda, CRM e WhatsApp, sem prontuário. Contabilidade: só Financeiro e nome, CPF, e-mail e endereço dos pacientes. Administrador: tudo.
      </p>
      <ul className="mt-2 divide-y">
        {comPapel.map((u) => {
          const roles = (papeis.data ?? []).filter((r) => r.user_id === u.id).map((r) => r.role);
          return (
            <li key={u.id} className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center lg:gap-3">
              <div className="min-w-0 lg:flex-1">
                <div className="text-sm font-medium">{u.nome}{u.id === me.userId ? " (você)" : ""}</div>
                <div className="truncate text-xs text-muted-foreground">{u.email}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {NIVEIS.map((r) => (
                  <button
                    key={r}
                    onClick={() => void alternar(u.id, roles, r)}
                    className={`rounded-full border px-2.5 py-1 text-xs ${roles.includes(r) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  >
                    {NIVEL_LABEL[r]}
                  </button>
                ))}
              </div>
              <NativeSelect value={profs.find((p) => p.user_id === u.id)?.id ?? ""} onChange={(e) => void vincular(u.id, e.target.value)} className="w-full lg:w-52">
                <option value="">Sem cadastro de fisioterapeuta</option>
                {profs.filter((p) => !p.user_id || p.user_id === u.id).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </NativeSelect>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------------------
function EditarModal({ prof, onClose }: { prof?: ProfissionalRow; onClose: () => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const horarios = useHorarios();
  const [f, setF] = useState<Form>(prof ?? { cor: "#0784CC", ativo: true, especialidade: "Fisioterapia" });
  const [id, setId] = useState<string | undefined>(prof?.id);
  const [login, setLogin] = useState({ criar: false, email: "", senha: "", nivel: "profissional" as AppRole });
  const [novoH, setNovoH] = useState({ dia: "1", inicio: "08:00", fim: "18:00" });
  const [busy, setBusy] = useState(false);
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoPendente, setFotoPendente] = useState<FotoPendente | null>(null);
  const set = (p: Form) => setF((x) => ({ ...x, ...p }));

  async function salvar() {
    if (!f.nome?.trim()) return void toast.error("Informe o nome");
    if (login.criar && (!login.email || login.senha.length < 8)) return void toast.error("Para criar o login, informe e-mail e senha com 8+ caracteres");
    setBusy(true);
    try {
      const row = { ...linhaProfissional(f), ...(me.isAdmin ? { cor: f.cor || "#0784CC" } : {}) };
      const res = id
        ? await supabase.from("profissionais").update(row).eq("id", id).select("id").single()
        : await supabase.from("profissionais").insert(row).select("id").single();
      if (res.error) throw res.error;

      const novoId = res.data.id;
      let fotoPath = f.foto_path ?? null;
      if (!id && foto) {
        let path: string | null = null;
        try {
          path = await enviarFotoProfissional(novoId, foto);
          await vincularFotoProfissional(novoId, path);
          fotoPath = path;
        } catch (error) {
          setFotoPendente({ arquivo: foto, path, mensagem: `O cadastro foi salvo. Falha ao salvar a foto. ${errMsg(error)}` });
        }
      }

      if (login.criar) {
        try {
          await criarLoginFisioterapeuta({ data: { profissionalId: novoId, email: login.email, senha: login.senha, nivel: login.nivel } });
          toast.success("Login criado — a pessoa já pode entrar com esse e-mail e senha");
          void qc.invalidateQueries({ queryKey: ["papeis"] });
        } catch (e) {
          toast.error(`Cadastro salvo, mas o login não: ${errMsg(e)}`);
        }
      }
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      if (!id) {
        setId(novoId);
        setF((x) => ({ ...x, id: novoId, foto_path: fotoPath }));
        setFoto(null);
        setLogin({ ...login, criar: false });
        toast.success("Fisioterapeuta cadastrado");
        return;
      }
      toast.success("Cadastro salvo");
      onClose();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  async function addHorario() {
    if (!id) return;
    const { error } = await supabase.from("profissional_horarios").insert({ profissional_id: id, dia_semana: Number(novoH.dia), inicio: novoH.inicio, fim: novoH.fim });
    if (error) return void toast.error(errMsg(error));
    void horarios.refetch();
  }

  return (
    <Modal open onClose={() => { if (!busy) onClose(); }} title={id ? `Editar — ${f.nome ?? ""}` : "Novo fisioterapeuta"} wide>
      <div className="space-y-4">
        {id ? (
          <FotoAssinatura prof={{ ...(f as ProfissionalRow), id }} onChange={set} fotoPendente={fotoPendente} />
        ) : (
          <SeletorFotoProfissional arquivo={foto} onChange={setFoto} disabled={busy} />
        )}
        <CamposProfissional f={f} set={set} admin={me.isAdmin} />

        {!id && me.isAdmin && (
          <div className="rounded-xl border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={login.criar} onChange={(e) => setLogin({ ...login, criar: e.target.checked, email: login.email || f.email || "" })} />
              Criar login de acesso ao sistema agora
            </label>
            {login.criar && (
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <Field label="E-mail de login"><Input type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} /></Field>
                <Field label="Senha inicial (8+)"><Input type="password" value={login.senha} onChange={(e) => setLogin({ ...login, senha: e.target.value })} /></Field>
                <Field label="Nível">
                  <NativeSelect value={login.nivel} onChange={(e) => setLogin({ ...login, nivel: e.target.value as AppRole })}>
                    {NIVEIS.map((n) => <option key={n} value={n}>{NIVEL_LABEL[n]}</option>)}
                  </NativeSelect>
                </Field>
              </div>
            )}
          </div>
        )}

        {id && me.isAdmin && (
          <div className="rounded-xl border p-3">
            <div className="mb-2 text-sm font-medium">Horários de atendimento (usados no agendamento online)</div>
            <ul className="mb-2 space-y-1 text-sm">
              {(horarios.data ?? []).filter((h) => h.profissional_id === id).map((h) => (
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
          <Button variant="ghost" disabled={busy} onClick={onClose}>{id && !prof ? "Concluir" : "Cancelar"}</Button>
          <Button disabled={busy} onClick={() => void salvar()}>{busy ? "Salvando…" : "Salvar"}</Button>
        </div>
      </div>
    </Modal>
  );
}

function PerfilModal({ prof: p, papeis, onClose }: { prof: ProfissionalRow; papeis: AppRole[]; onClose: () => void }) {
  const linha = (k: string, v: string | null | undefined) => (
    <div className="flex justify-between gap-4 border-b py-1.5 text-sm last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v || "—"}</span>
    </div>
  );
  const endereco = [p.endereco && `${p.endereco}${p.numero ? `, ${p.numero}` : ""}`, p.complemento, p.bairro, p.cidade && `${p.cidade}${p.uf ? `/${p.uf}` : ""}`, p.cep && `CEP ${p.cep}`]
    .filter(Boolean)
    .join(" · ");
  return (
    <Modal open onClose={onClose} title="Perfil do fisioterapeuta">
      <div className="mb-4 flex items-center gap-4">
        <FotoProfissional prof={p} size={80} />
        <div>
          <div className="text-lg font-semibold">{p.nome}</div>
          <div className="text-sm text-muted-foreground">{p.especialidade || "Fisioterapia"}</div>
        </div>
      </div>
      {linha("CREFITO", p.registro ? `${p.registro}${p.registro_uf ? `/${p.registro_uf}` : ""}` : null)}
      {linha("CPF", p.cpf)}
      {linha("RG", p.rg)}
      {linha("Telefone", p.telefone ? formatPhone(p.telefone) : null)}
      {linha("E-mail", p.email)}
      {linha("Endereço", endereco)}
      {linha("Acesso ao sistema", p.user_id ? papeis.map((r) => NIVEL_LABEL[r] ?? ROLE_LABEL[r]).join(", ") || "Login sem nível" : "Sem login")}
      {linha("Status", p.ativo ? "Ativo" : "Inativo")}
    </Modal>
  );
}

function LoginModal({ prof, onClose }: { prof: ProfissionalRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ email: prof.email ?? "", senha: "", senha2: "", nivel: "profissional" as AppRole });
  const [busy, setBusy] = useState(false);
  async function criar() {
    if (f.senha.length < 8) return void toast.error("A senha precisa de pelo menos 8 caracteres");
    if (f.senha !== f.senha2) return void toast.error("As senhas não conferem");
    setBusy(true);
    try {
      await criarLoginFisioterapeuta({ data: { profissionalId: prof.id, email: f.email, senha: f.senha, nivel: f.nivel } });
      toast.success(`Login criado para ${prof.nome}`);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      void qc.invalidateQueries({ queryKey: ["papeis"] });
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Criar login — ${prof.nome}`}>
      <div className="space-y-3">
        <Field label="E-mail de login"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Senha inicial"><Input type="password" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} /></Field>
          <Field label="Confirmar senha"><Input type="password" value={f.senha2} onChange={(e) => setF({ ...f, senha2: e.target.value })} /></Field>
        </div>
        <Field label="Nível de acesso">
          <NativeSelect value={f.nivel} onChange={(e) => setF({ ...f, nivel: e.target.value as AppRole })}>
            {NIVEIS.map((n) => <option key={n} value={n}>{NIVEL_LABEL[n]}</option>)}
          </NativeSelect>
        </Field>
        <p className="text-xs text-muted-foreground">Passe o e-mail e a senha para o fisioterapeuta. Ele pode trocar a senha depois em “Meu perfil”.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={busy} onClick={() => void criar()}>Criar login</Button>
        </div>
      </div>
    </Modal>
  );
}

function SenhaModal({ prof, onClose }: { prof: ProfissionalRow; onClose: () => void }) {
  const [s, setS] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);
  async function salvar() {
    if (s.a.length < 8) return void toast.error("A senha precisa de pelo menos 8 caracteres");
    if (s.a !== s.b) return void toast.error("As senhas não conferem");
    setBusy(true);
    try {
      await alterarSenhaFisioterapeuta({ data: { profissionalId: prof.id, senha: s.a } });
      toast.success("Senha atualizada");
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Nova senha — ${prof.nome}`}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nova senha"><Input type="password" value={s.a} onChange={(e) => setS({ ...s, a: e.target.value })} /></Field>
        <Field label="Confirmar"><Input type="password" value={s.b} onChange={(e) => setS({ ...s, b: e.target.value })} /></Field>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={busy} onClick={() => void salvar()}>Salvar</Button>
      </div>
    </Modal>
  );
}

function ExcluirModal({ prof, onClose }: { prof: ProfissionalRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [removerLogin, setRemoverLogin] = useState(true);
  const [busy, setBusy] = useState(false);
  async function excluir() {
    setBusy(true);
    try {
      await excluirFisioterapeuta({ data: { profissionalId: prof.id, removerLogin } });
      toast.success(`${prof.nome} excluído(a)`);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      void qc.invalidateQueries({ queryKey: ["papeis"] });
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Excluir ${prof.nome}?`}>
      <p className="text-sm">
        O cadastro será apagado. Se houver atendimentos na agenda, a exclusão é bloqueada — nesse caso use <strong>Desativar</strong>, que mantém o histórico.
      </p>
      {prof.user_id && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={removerLogin} onChange={(e) => setRemoverLogin(e.target.checked)} /> Apagar também o login de acesso
        </label>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="destructive" disabled={busy} onClick={() => void excluir()}>Excluir</Button>
      </div>
    </Modal>
  );
}
