import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AgendamentoRow, AgendamentoStatus } from "@/integrations/supabase/types";
import { useProfissionais, useServicos, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDate, fmtTime, localToISO, renderTemplate, STATUS_AGENDAMENTO, todayISO, waLink, firstName } from "@/lib/format";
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
};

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
    }
  }, [draft, me.profissional?.id]);

  const set = (patch: Partial<AgendamentoDraft>) => setD((x) => ({ ...x, ...patch }));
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
    const operacao = d.id
      ? atualizarAgendamento(d.id, campos)
      : supabase.from("agendamentos").insert({ ...campos, created_by: me.userId }).select("id").single();
    await gravar(operacao, d.id ? "Agendamento atualizado" : "Agendamento criado");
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

          {editando && (
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("confirmado")}>Confirmar</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("compareceu")}>Compareceu</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void mudarStatus("faltou")}>Faltou</Button>
              <Button type="button" size="sm" variant="outline" className="text-destructive" onClick={() => void mudarStatus("cancelado")}>Cancelar agendamento</Button>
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
