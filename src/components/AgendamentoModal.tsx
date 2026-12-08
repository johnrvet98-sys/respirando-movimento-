import { useEffect, useState } from "react";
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
  duracao?: number;
  status?: AgendamentoStatus;
  observacoes?: string | null;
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
  };
}

export function AgendamentoModal({ draft, onClose }: { draft: AgendamentoDraft | null; onClose: () => void }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais();
  const { data: servicos = [] } = useServicos();
  const { data: settings } = useSettings();
  const [d, setD] = useState<AgendamentoDraft>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (draft) {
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

  async function salvar() {
    if (!d.paciente) return void toast.error("Escolha o paciente");
    if (!d.profissional_id) return void toast.error("Escolha o profissional");
    if (!d.data || !d.hora) return void toast.error("Informe data e hora");
    const inicio = localToISO(d.data, d.hora);
    const fim = new Date(new Date(inicio).getTime() + (d.duracao ?? 50) * 60000).toISOString();
    const row = {
      paciente_id: d.paciente.id,
      profissional_id: d.profissional_id,
      servico_id: d.servico_id || null,
      inicio,
      fim,
      status: d.status ?? "agendado",
      observacoes: d.observacoes || null,
    };
    setBusy(true);
    const { error } = d.id
      ? await supabase.from("agendamentos").update(row).eq("id", d.id)
      : await supabase.from("agendamentos").insert({ ...row, created_by: me.userId });
    setBusy(false);
    if (error) return void toast.error(errMsg(error));
    toast.success(d.id ? "Agendamento atualizado" : "Agendamento criado");
    void qc.invalidateQueries({ queryKey: ["agenda"] });
    void qc.invalidateQueries({ queryKey: ["dashboard-agenda"] });
    void qc.invalidateQueries({ queryKey: ["paciente-agenda"] });
    onClose();
  }

  async function mudarStatus(status: AgendamentoStatus) {
    if (!d.id) return;
    const { error } = await supabase.from("agendamentos").update({ status }).eq("id", d.id);
    if (error) return void toast.error(errMsg(error));
    toast.success(`Marcado como ${STATUS_AGENDAMENTO[status]?.label.toLowerCase()}`);
    void qc.invalidateQueries({ queryKey: ["agenda"] });
    void qc.invalidateQueries({ queryKey: ["dashboard-agenda"] });
    onClose();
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
    <Modal open={draft !== null} onClose={onClose} title={editando ? "Agendamento" : "Novo agendamento"}>
      <div className="space-y-4">
        {!editando && <LinkAgendamentoOnline />}
        <Field label="Paciente">
          <PacientePicker value={d.paciente ?? null} onChange={(p) => set({ paciente: p })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Profissional" className="col-span-2">
            <NativeSelect value={d.profissional_id ?? ""} onChange={(e) => set({ profissional_id: e.target.value })}>
              <option value="">Selecione…</option>
              {profs.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}{p.especialidade ? ` — ${p.especialidade}` : ""}</option>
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
              {servicos.filter((s) => s.ativo).map((s) => (
                <option key={s.id} value={s.id}>{s.nome} ({s.duracao_min} min)</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Data">
            <Input type="date" value={d.data ?? ""} onChange={(e) => set({ data: e.target.value })} />
          </Field>
          <Field label="Hora">
            <Input type="time" step={300} value={d.hora ?? ""} onChange={(e) => set({ hora: e.target.value })} />
          </Field>
          <Field label="Duração (min)">
            <Input type="number" min={5} max={480} value={d.duracao ?? 50} onChange={(e) => set({ duracao: Number(e.target.value) || 50 })} />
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
            <Button size="sm" variant="outline" onClick={() => void mudarStatus("confirmado")}>Confirmar</Button>
            <Button size="sm" variant="outline" onClick={() => void mudarStatus("compareceu")}>Compareceu</Button>
            <Button size="sm" variant="outline" onClick={() => void mudarStatus("faltou")}>Faltou</Button>
            <Button size="sm" variant="outline" className="text-destructive" onClick={() => void mudarStatus("cancelado")}>Cancelar</Button>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                <MessageCircle className="h-4 w-4" /> Lembrar no WhatsApp
              </a>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Fechar</Button>
          <Button onClick={() => void salvar()} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
        </div>
      </div>
    </Modal>
  );
}

/** Link da página pública /agendar, para o paciente marcar sozinho (mesmo de "Aguardando aprovação"). */
export function LinkAgendamentoOnline() {
  const link = typeof window !== "undefined" ? `${window.location.origin}/agendar` : "/agendar";
  const texto = `Olá! Para agendar seu horário na Respirando Movimento, é só escolher o dia e a hora por este link: ${link}`;
  return (
    <div className="rounded-xl border border-dashed border-rm-blue/30 bg-rm-blue-soft/40 p-3">
      <div className="text-xs font-semibold text-rm-blue-deep">Prefere que o paciente agende sozinho?</div>
      <div className="mt-1 truncate font-mono text-xs text-muted-foreground">{link}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            void navigator.clipboard.writeText(link);
            toast.success("Link de agendamento copiado");
          }}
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
