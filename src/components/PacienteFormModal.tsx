import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { PacienteRow } from "@/integrations/supabase/types";
import { useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, normalizePhoneBR } from "@/lib/format";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Form = {
  nome: string;
  cpf: string;
  data_nascimento: string;
  sexo: string;
  telefone: string;
  email: string;
  endereco: string;
  profissao: string;
  contato_emergencia: string;
  observacoes: string;
  origem: string;
  profissional_responsavel_id: string;
  consentimento: boolean;
};

const vazio: Form = {
  nome: "", cpf: "", data_nascimento: "", sexo: "", telefone: "", email: "", endereco: "", profissao: "",
  contato_emergencia: "", observacoes: "", origem: "", profissional_responsavel_id: "", consentimento: true,
};

export function PacienteFormModal({
  open,
  onClose,
  paciente,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  paciente?: PacienteRow | null;
  onSaved?: (id: string) => void;
}) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais();
  const [f, setF] = useState<Form>(vazio);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF(
      paciente
        ? {
            nome: paciente.nome, cpf: paciente.cpf ?? "", data_nascimento: paciente.data_nascimento ?? "", sexo: paciente.sexo ?? "",
            telefone: paciente.telefone ?? "", email: paciente.email ?? "", endereco: paciente.endereco ?? "",
            profissao: paciente.profissao ?? "", contato_emergencia: paciente.contato_emergencia ?? "",
            observacoes: paciente.observacoes ?? "", origem: paciente.origem ?? "",
            profissional_responsavel_id: paciente.profissional_responsavel_id ?? "",
            consentimento: Boolean(paciente.consentimento_whatsapp_at),
          }
        : vazio,
    );
  }, [open, paciente]);

  const set = (k: keyof Form, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  async function salvar() {
    if (!f.nome.trim()) return void toast.error("Informe o nome");
    const e164 = f.telefone ? normalizePhoneBR(f.telefone) : null;
    if (f.telefone && !e164) return void toast.error("Telefone inválido. Use DDD + número.");
    const row = {
      nome: f.nome.trim(),
      cpf: f.cpf || null,
      data_nascimento: f.data_nascimento || null,
      sexo: f.sexo || null,
      telefone: f.telefone || null,
      telefone_e164: e164,
      email: f.email || null,
      endereco: f.endereco || null,
      profissao: f.profissao || null,
      contato_emergencia: f.contato_emergencia || null,
      observacoes: f.observacoes || null,
      origem: f.origem || null,
      profissional_responsavel_id: f.profissional_responsavel_id || null,
      consentimento_whatsapp_at: f.consentimento ? (paciente?.consentimento_whatsapp_at ?? new Date().toISOString()) : null,
    };
    setBusy(true);
    const res = paciente
      ? await supabase.from("pacientes").update(row).eq("id", paciente.id).select("id").single()
      : await supabase.from("pacientes").insert({ ...row, created_by: me.userId }).select("id").single();
    setBusy(false);
    if (res.error || !res.data) return void toast.error(errMsg(res.error));
    toast.success("Paciente salvo");
    void qc.invalidateQueries({ queryKey: ["pacientes"] });
    void qc.invalidateQueries({ queryKey: ["paciente", res.data.id] });
    onSaved?.(res.data.id);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={paciente ? "Editar paciente" : "Novo paciente"} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome completo *" className="sm:col-span-2"><Input value={f.nome} onChange={(e) => set("nome", e.target.value)} /></Field>
        <Field label="Celular / WhatsApp"><Input value={f.telefone} onChange={(e) => set("telefone", e.target.value)} placeholder="(31) 99999-9999" /></Field>
        <Field label="E-mail"><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Data de nascimento"><Input type="date" value={f.data_nascimento} onChange={(e) => set("data_nascimento", e.target.value)} /></Field>
        <Field label="CPF"><Input value={f.cpf} onChange={(e) => set("cpf", e.target.value)} /></Field>
        <Field label="Sexo">
          <NativeSelect value={f.sexo} onChange={(e) => set("sexo", e.target.value)}>
            <option value="">—</option><option>Feminino</option><option>Masculino</option><option>Outro</option>
          </NativeSelect>
        </Field>
        <Field label="Profissão"><Input value={f.profissao} onChange={(e) => set("profissao", e.target.value)} /></Field>
        <Field label="Endereço" className="sm:col-span-2"><Input value={f.endereco} onChange={(e) => set("endereco", e.target.value)} /></Field>
        <Field label="Contato de emergência"><Input value={f.contato_emergencia} onChange={(e) => set("contato_emergencia", e.target.value)} /></Field>
        <Field label="Como conheceu a clínica">
          <NativeSelect value={f.origem} onChange={(e) => set("origem", e.target.value)}>
            <option value="">—</option><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram</option>
            <option value="indicacao">Indicação</option><option value="google">Google</option><option value="site">Site</option><option value="outro">Outro</option>
          </NativeSelect>
        </Field>
        <Field label="Profissional responsável" className="sm:col-span-2">
          <NativeSelect value={f.profissional_responsavel_id} onChange={(e) => set("profissional_responsavel_id", e.target.value)}>
            <option value="">—</option>
            {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Observações" className="sm:col-span-2"><Textarea rows={2} value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={f.consentimento} onChange={(e) => set("consentimento", e.target.checked)} />
          Paciente autoriza receber lembretes e mensagens pelo WhatsApp
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => void salvar()} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
      </div>
    </Modal>
  );
}
