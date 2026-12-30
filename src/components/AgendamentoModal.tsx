import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { ClipboardPen, Copy, MessageCircle, Repeat } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AgendamentoRow, AgendamentoStatus } from "@/integrations/supabase/types";
import { useProfissionais, useServicos, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { addDaysISO, errMsg, fmtDate, fmtTime, localToISO, renderTemplate, STATUS_AGENDAMENTO, todayISO, waLink, firstName } from "@/lib/format";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { PacientePicker } from "@/components/PacientePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type AgendamentoDraft = {
  id?: string;
  paciente?: { id: string; nome: string; telefone?: string | null } | null;
  profissional_id?: string;
  servico_id?: string | null;
  data?: string;
  hora?: string;
  duracao?: number | null;
  status?: AgendamentoStatus;
  observacoes?: string | null;
  atualizadoEm?: string;
  periodoOriginal?: { inicio: string; fim: string };
  serieId?: string | null;
};

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Datas da série: a partir de `inicio`, nos dias da semana escolhidos, até `ate` (inclusive). */
export function datasDaSerie(inicio: string, ate: string, dias: number[]): string[] {
  const out: string[] = [];
  for (let d = inicio; d <= ate && out.length < 200; d = addDaysISO(d, 1)) if (dias.includes(diaDaSemana(d))) out.push(d);
  return out;
}

function toLocalParts(iso: string) {
  const d = new Date(iso);
  return { data: todayISO(d), hora: fmtTime(iso) };
}

export function draftFromRow(
  a: AgendamentoRow & { pacientes?: { nome: string; telefone?: string | null; telefone_e164?: string | null } | null },
): AgendamentoDraft {
  const { data, hora } = toLocalParts(a.inicio);
  return {
    id: a.id,
    paciente: { id: a.paciente_id, nome: a.pacientes?.nome ?? "Paciente", telefone: a.pacientes?.telefone_e164 ?? a.pacientes?.telefone ?? null },
    profissional_id: a.profissional_id,
    servico_id: a.servico_id,
    data,
    hora,
    duracao: Math.round((new Date(a.fim).getTime() - new Date(a.inicio).getTime()) / 60000),
    status: a.status,
    observacoes: a.observacoes,
    atualizadoEm: a.updated_at,
    periodoOriginal: { inicio: a.inicio, fim: a.fim },
    serieId: a.serie_id ?? null,
  };
}

export function AgendamentoModal({ draft, onClose }: { draft: AgendamentoDraft | null; onClose: () => void }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(!draft?.id);
  const { data: servicos = [] } = useServicos();
  const { data: settings } = useSettings();
  const [d, setD] = useState<AgendamentoDraft>({});
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [fixo, setFixo] = useState(false);
  const [diasFixos, setDiasFixos] = useState<number[]>([]);
  const [ate, setAte] = useState("");
  /** Profissional de cada dia da semana no horário fixo (ex.: terça um fisio, quinta outro). */
  const [profPorDia, setProfPorDia] = useState<Record<number, string>>({});
  /** Hora de cada dia da semana no horário fixo (ex.: terça 08:00, quinta 10:00). Vazio = a hora principal. */
  const [horaPorDia, setHoraPorDia] = useState<Record<number, string>>({});
  const gravando = useRef(false);

  useEffect(() => {
    if (draft) {
      setErro(null);
      setD({
        data: todayISO(),
        hora: "08:00",
        duracao: 50,
        status: "agendado",
        profissional_id: me.profissional?.id ?? "",
        ...draft,
      });
      setFixo(false);
      setDiasFixos([]);
      setAte("");
      setProfPorDia({});
      setHoraPorDia({});
    }
  }, [draft, me.profissional?.id]);

  const set = (patch: Partial<AgendamentoDraft>) => setD((x) => ({ ...x, ...patch }));
  const horaDoDia = (dia: number) => (diasFixos.length > 1 && horaPorDia[dia]) || d.hora || "08:00";
  const editando = Boolean(d.id);
  const prof = profs.find((p) => p.id === d.profissional_id);

  function atualizarConsultas() {
    for (const key of ["agenda", "dashboard-agenda", "paciente-agenda", "atendimentos-comprovante", "solicitacoes", "nav-pendentes"]) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  }

  async function gravar(
    operacao: PromiseLike<{ data: { id: string } | null; error: unknown }>,
    mensagem: string,
  ) {
    if (gravando.current) return;
    gravando.current = true;
    setBusy(true);
    setErro(null);
    try {
      const { data: gravado, error } = await operacao;
      if (error) throw error;
      if (!gravado) {
        setErro(d.id
          ? "O agendamento foi alterado ou não está mais disponível. Feche e reabra para consultar a versão atual."
          : "Não foi possível confirmar o agendamento. Consulte a agenda antes de tentar novamente.");
        atualizarConsultas();
        return;
      }

      toast.success(mensagem);
      atualizarConsultas();
      onClose();
    } catch (e) {
      setErro(errMsg(e));
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  function atualizarAgendamento(id: string, campos: Partial<AgendamentoRow>) {
    let consulta = supabase.from("agendamentos").update(campos).eq("id", id);
    if (d.atualizadoEm) consulta = consulta.eq("updated_at", d.atualizadoEm);
    return consulta.select("id").maybeSingle();
  }

  async function salvar() {
    if (gravando.current) return;
    if (!d.paciente) return setErro("Escolha o paciente.");
    if (!d.profissional_id) return setErro("Escolha o profissional.");
    if (!d.data || !d.hora) return setErro("Informe data e hora.");

    const mantevePeriodo = d.id && draft?.id === d.id
      && draft.data === d.data && draft.hora === d.hora && draft.duracao === d.duracao;
    let periodo = mantevePeriodo ? draft?.periodoOriginal : undefined;
    if (!periodo) {
      const duracao = d.duracao;
      if (duracao == null || !Number.isInteger(duracao) || duracao < 5 || duracao > 480) {
        return setErro("Informe uma duração inteira entre 5 e 480 minutos.");
      }

      try {
        const inicio = localToISO(d.data, d.hora);
        periodo = { inicio, fim: new Date(Date.parse(inicio) + duracao * 60_000).toISOString() };
      } catch {
        return setErro("Informe uma data e uma hora válidas.");
      }
    }

    const campos = {
      paciente_id: d.paciente.id,
      profissional_id: d.profissional_id,
      servico_id: d.servico_id || null,
      ...periodo,
      status: d.status ?? "agendado",
      observacoes: d.observacoes || null,
    };
    if (!d.id && fixo) return salvarSerie(campos);
    const operacao = d.id
      ? atualizarAgendamento(d.id, campos)
      : supabase.from("agendamentos").insert({ ...campos, created_by: me.userId }).select("id").single();
    await gravar(operacao, d.id ? "Agendamento atualizado" : "Agendamento criado");
  }

  async function salvarSerie(campos: { paciente_id: string; profissional_id: string; servico_id: string | null; inicio: string; fim: string; status: AgendamentoStatus; observacoes: string | null }) {
    const dias = diasFixos.length ? diasFixos : [diaDaSemana(d.data!)];
    const limite = ate || addDaysISO(d.data!, 182);
    const datas = datasDaSerie(d.data!, limite, dias);
    if (dias.some((dia) => horaPorDia[dia] !== undefined && !/^\d{2}:\d{2}$/.test(horaPorDia[dia]))) return setErro("Confira a hora de cada dia do horário fixo.");
    if (!datas.length) return setErro("Nenhuma data na série. Confira os dias e a data final.");
    if (datas.length > 120) return setErro("Série muito longa (mais de 120 atendimentos). Escolha uma data final mais próxima.");
    const duracaoMs = Date.parse(campos.fim) - Date.parse(campos.inicio);
    const serie_id = crypto.randomUUID();
    gravando.current = true;
    setBusy(true);
    setErro(null);
    const pulados: string[] = [];
    let criados = 0;
    try {
      for (const dia of datas) {
        const inicio = localToISO(dia, horaDoDia(diaDaSemana(dia)));
        const { error } = await supabase.from("agendamentos").insert({
          ...campos,
          profissional_id: profPorDia[diaDaSemana(dia)] || campos.profissional_id,
          inicio,
          fim: new Date(Date.parse(inicio) + duracaoMs).toISOString(),
          serie_id,
          created_by: me.userId,
        });
        if (error) pulados.push(br(dia).slice(0, 5));
        else criados++;
      }
      atualizarConsultas();
      if (!criados) return setErro(`Nenhum horário pôde ser agendado (todos ocupados: ${pulados.join(", ")}).`);
      toast.success(`Horário fixo criado: ${criados} atendimento(s)${pulados.length ? `. Ocupados (não agendados): ${pulados.join(", ")}` : ""}`, { duration: pulados.length ? 10000 : 4000 });
      onClose();
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  async function cancelarProximosDaSerie() {
    if (!d.serieId || !d.periodoOriginal || gravando.current) return;
    if (!confirm("Cancelar este atendimento e todos os próximos deste horário fixo?")) return;
    gravando.current = true;
    setBusy(true);
    const { data, error } = await supabase
      .from("agendamentos")
      .update({ status: "cancelado" })
      .eq("serie_id", d.serieId)
      .gte("inicio", d.periodoOriginal.inicio)
      .in("status", ["agendado", "confirmado", "solicitado"])
      .select("id");
    gravando.current = false;
    setBusy(false);
    if (error) return setErro(errMsg(error));
    toast.success(`${data?.length ?? 0} atendimento(s) do horário fixo cancelados`);
    atualizarConsultas();
    onClose();
  }

  async function mudarStatus(status: AgendamentoStatus) {
    if (!d.id || gravando.current) return;
    await gravar(atualizarAgendamento(d.id, { status }), `Marcado como ${STATUS_AGENDAMENTO[status]?.label.toLowerCase()}`);
  }

  function fechar() {
    if (!gravando.current) onClose();
  }

  const lembrete =
    settings && d.paciente && d.data && d.hora
      ? renderTemplate(settings.lembrete_texto, {
          paciente: firstName(d.paciente.nome),
          clinica: settings.nome,
          data: fmtDate(d.data),
          hora: d.hora,
          profissional: prof?.nome ?? "",
        })
      : "";
  const wa = d.paciente?.telefone ? waLink(d.paciente.telefone, lembrete) : null;

  return (
    <Modal open={draft !== null} onClose={fechar} title={editando ? "Agendamento" : "Novo agendamento"}>
      <form noValidate aria-busy={busy} className="space-y-4" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {!editando && !busy && <LinkAgendamentoOnline />}
          <Field label="Paciente">
            <PacientePicker value={d.paciente ?? null} onChange={(p) => set({ paciente: p })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Profissional" className="col-span-2">
              <NativeSelect value={d.profissional_id ?? ""} onChange={(e) => set({ profissional_id: e.target.value })}>
                <option value="">Selecione…</option>
                {profs.filter((p) => p.ativo || p.id === draft?.profissional_id).map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}{p.especialidade ? ` — ${p.especialidade}` : ""}{!p.ativo ? " (inativo)" : ""}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Serviço" className="col-span-2">
              <NativeSelect
                value={d.servico_id ?? ""}
                onChange={(e) => {
                  const s = servicos.find((x) => x.id === e.target.value);
                  set({ servico_id: e.target.value || null, ...(s ? { duracao: s.duracao_min } : {}) });
                }}
              >
                <option value="">—</option>
                {servicos.filter((s) => s.ativo || s.id === draft?.servico_id).map((s) => (
                  <option key={s.id} value={s.id}>{s.nome} ({s.duracao_min} min){!s.ativo ? " (inativo)" : ""}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Data">
              <Input type="date" value={d.data ?? ""} onChange={(e) => set({ data: e.target.value })} />
            </Field>
            <Field label="Hora">
              <Input type="time" step={60} value={d.hora ?? ""} onChange={(e) => set({ hora: e.target.value })} />
            </Field>
            <Field label="Duração (min)">
              <Input type="number" min={5} max={480} step={1} value={d.duracao ?? ""}
                onChange={(e) => set({ duracao: e.target.value === "" ? null : e.target.valueAsNumber })} />
            </Field>
            <Field label="Status">
              <NativeSelect value={d.status ?? "agendado"} onChange={(e) => set({ status: e.target.value as AgendamentoStatus })}>
                {Object.entries(STATUS_AGENDAMENTO).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Observações" className="col-span-2">
              <Textarea rows={2} value={d.observacoes ?? ""} onChange={(e) => set({ observacoes: e.target.value })} />
            </Field>
          </div>

          {!editando && (
            <div className="rounded-xl border p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={fixo}
                  onChange={(e) => {
                    setFixo(e.target.checked);
                    if (e.target.checked && !diasFixos.length && d.data) setDiasFixos([diaDaSemana(d.data)]);
                    if (e.target.checked && !ate && d.data) setAte(addDaysISO(d.data, 182));
                  }}
                />
                <Repeat className="h-4 w-4 text-rm-blue" /> Horário fixo (repetir toda semana)
              </label>
              {fixo && (
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="mb-1 text-xs text-muted-foreground">
                      {diasFixos.length > 1 ? "Dias da semana (a hora de cada dia pode ser diferente, logo abaixo)" : `Dias da semana, no mesmo horário (${d.hora || "--:--"})`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DIAS_SEMANA.map((nome, i) => (
                        <button
                          key={nome}
                          type="button"
                          onClick={() => setDiasFixos((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i].sort()))}
                          className={`rounded-full border px-3 py-1 text-sm ${diasFixos.includes(i) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        >
                          {nome}
                        </button>
                      ))}
                    </div>
                  </div>
                  {diasFixos.length > 1 && (
                    <div className="space-y-1.5">
                      <div className="text-xs text-muted-foreground">Hora e profissional de cada dia (se for igual, deixe como está)</div>
                      {diasFixos.map((dia) => (
                        <div key={dia} className="flex items-center gap-2">
                          <span className="w-10 shrink-0 text-sm font-medium">{DIAS_SEMANA[dia]}</span>
                          <Input
                            type="time"
                            step={60}
                            aria-label={`Hora de ${DIAS_SEMANA[dia]}`}
                            value={horaPorDia[dia] ?? d.hora ?? ""}
                            onChange={(e) => setHoraPorDia((x) => ({ ...x, [dia]: e.target.value }))}
                            className="w-28 shrink-0"
                          />
                          <NativeSelect aria-label={`Profissional de ${DIAS_SEMANA[dia]}`} value={profPorDia[dia] || d.profissional_id || ""} onChange={(e) => setProfPorDia((x) => ({ ...x, [dia]: e.target.value }))} className="min-w-0 flex-1">
                            {profs.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                          </NativeSelect>
                        </div>
                      ))}
                    </div>
                  )}
                  <Field label="Repetir até">
                    <Input type="date" value={ate} min={d.data} onChange={(e) => setAte(e.target.value)} />
                  </Field>
                  {d.data && d.hora && (
                    <p className="text-xs text-muted-foreground">
                      {(() => {
                        const ds = datasDaSerie(d.data, ate || addDaysISO(d.data, 182), diasFixos.length ? diasFixos : [diaDaSemana(d.data)]);
                        const horas = diasFixos.length > 1 ? ` (${diasFixos.map((dia) => `${DIAS_SEMANA[dia]} ${horaDoDia(dia)}`).join(", ")})` : "";
                        return ds.length
                          ? `Serão criados ${ds.length} atendimentos${horas}, de ${br(ds[0])} a ${br(ds[ds.length - 1])}. Cada um entra na agenda e recebe o lembrete do WhatsApp normalmente. Dias já ocupados são pulados.`
                          : "Nenhuma data com esses dias. Confira a data inicial e os dias marcados.";
                      })()}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {editando && (
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("confirmado")}>Confirmar</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("compareceu")}>Compareceu</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("faltou")}>Faltou</Button>
              <Button type="button" size="sm" variant="outline" className="text-destructive" onClick={() => void mudarStatus("cancelado")}>Cancelar agendamento</Button>
              {me.isClinico && d.paciente && d.id && (
                <Button asChild size="sm" variant="outline">
                  <Link to="/pacientes/$id" params={{ id: d.paciente.id }} search={{ aba: "evolucoes", nova: d.id }} onClick={onClose}>
                    <ClipboardPen /> Escrever evolução
                  </Link>
                </Button>
              )}
              {d.serieId && (
                <Button type="button" size="sm" variant="outline" className="text-destructive" onClick={() => void cancelarProximosDaSerie()}>
                  <Repeat /> Cancelar este e os próximos do horário fixo
                </Button>
              )}
              {!busy && wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                  <MessageCircle className="h-4 w-4" /> Lembrar no WhatsApp
                </a>
              )}
            </div>
          )}

        </fieldset>
        {erro && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={fechar} disabled={busy}>Fechar</Button>
          <Button type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Link da página pública /agendar, para o paciente marcar sozinho (mesmo de "Aguardando aprovação"). */
export function LinkAgendamentoOnline() {
  const link = typeof window !== "undefined" ? `${window.location.origin}/agendar` : "/agendar";
  const texto = `Olá! Para agendar seu horário na Respirando Movimento, é só escolher o dia e a hora por este link: ${link}`;

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link de agendamento copiado");
    } catch {
      toast.error("Não foi possível copiar. Selecione o endereço para copiar manualmente.");
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-rm-blue/30 bg-rm-blue-soft/40 p-3">
      <div className="text-xs font-semibold text-rm-blue-deep">Prefere que o paciente agende sozinho?</div>
      <Input readOnly aria-label="Endereço para agendamento" value={link} onFocus={(e) => e.currentTarget.select()} className="mt-1 h-8 font-mono text-sm text-muted-foreground" />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void copiarLink()}
        >
          <Copy /> Copiar link
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white"
        >
          <MessageCircle className="h-4 w-4" /> Enviar no WhatsApp
        </a>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">O pedido cai em “Aguardando aprovação” para a clínica confirmar.</p>
    </div>
  );
}
