import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { PacienteRow } from "@/integrations/supabase/types";
import { useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { normalizePhoneBR, todayISO } from "@/lib/format";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Form = {
  nome: string;
  apelido: string;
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
  nome: "", apelido: "", cpf: "", data_nascimento: "", sexo: "", telefone: "", email: "", endereco: "", profissao: "",
  contato_emergencia: "", observacoes: "", origem: "", profissional_responsavel_id: "", consentimento: true,
};

type PacienteFormProps = {
  onClose: () => void;
  paciente?: PacienteRow | null;
  onSaved?: (id: string) => void;
};

export function PacienteFormModal({ open, ...props }: PacienteFormProps & { open: boolean }) {
  if (!open) return null;
  return <PacienteForm key={props.paciente?.id ?? "novo"} {...props} />;
}

function PacienteForm({ onClose, paciente, onSaved }: PacienteFormProps) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const [cadastro] = useState(paciente);
  const [f, setF] = useState<Form>(() => cadastro ? {
    nome: cadastro.nome, apelido: cadastro.apelido ?? "", cpf: cadastro.cpf ?? "", data_nascimento: cadastro.data_nascimento ?? "", sexo: cadastro.sexo ?? "",
    telefone: cadastro.telefone ?? cadastro.telefone_e164 ?? "", email: cadastro.email ?? "", endereco: cadastro.endereco ?? "",
    profissao: cadastro.profissao ?? "", contato_emergencia: cadastro.contato_emergencia ?? "",
    observacoes: cadastro.observacoes ?? "", origem: cadastro.origem ?? "",
    profissional_responsavel_id: cadastro.profissional_responsavel_id ?? "",
    consentimento: Boolean(cadastro.consentimento_whatsapp_at),
  } : vazio);
  const gravando = useRef(false);
  const campoEmail = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");

  const set = (k: keyof Form, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  function fechar() {
    if (!gravando.current) onClose();
  }

  async function salvar() {
    if (gravando.current) return;
    if (!f.nome.trim()) return void setErro("Informe o nome completo.");
    const telefone = f.telefone.trim();
    const e164 = normalizePhoneBR(telefone);
    if (telefone && !e164) return void setErro("Telefone inválido. Informe o DDD e o número.");
    if (f.email !== (cadastro?.email ?? "") && campoEmail.current?.validity.typeMismatch) {
      setErro("Informe um e-mail válido.");
      campoEmail.current.focus();
      return;
    }
    if (f.data_nascimento !== (cadastro?.data_nascimento ?? "") && f.data_nascimento > todayISO()) {
      setErro("Informe uma data de nascimento até hoje.");
      return;
    }
    const row = {
      nome: f.nome.trim(),
      apelido: f.apelido.trim() || null,
      cpf: f.cpf || null,
      data_nascimento: f.data_nascimento || null,
      sexo: f.sexo || null,
      telefone: telefone || null,
      telefone_e164: e164,
      email: f.email || null,
      endereco: f.endereco || null,
      profissao: f.profissao || null,
      contato_emergencia: f.contato_emergencia || null,
      observacoes: f.observacoes || null,
      origem: f.origem || null,
      profissional_responsavel_id: f.profissional_responsavel_id || null,
      consentimento_whatsapp_at: f.consentimento ? (cadastro?.consentimento_whatsapp_at ?? new Date().toISOString()) : null,
    };
    gravando.current = true;
    setBusy(true);
    setErro("");
    try {
      const res = cadastro
        ? await supabase.from("pacientes").update(row).eq("id", cadastro.id)
          .eq("updated_at", cadastro.updated_at).select("id").maybeSingle()
        : await supabase.from("pacientes").insert({ ...row, created_by: me.userId }).select("id").single();
      if (res.error) throw res.error;
      if (!res.data && cadastro) {
        void qc.invalidateQueries({ queryKey: ["paciente", cadastro.id] });
        setErro("O cadastro mudou desde que você abriu a edição. Reabra o formulário para consultar os dados atuais.");
        return;
      }
      if (!res.data) throw new Error("Cadastro sem confirmação");
      toast.success("Paciente salvo");
      void qc.invalidateQueries({ queryKey: ["pacientes"] });
      void qc.invalidateQueries({ queryKey: ["paciente", res.data.id] });
      onSaved?.(res.data.id);
      onClose();
    } catch {
      setErro("Não foi possível salvar o cadastro. Seus dados continuam no formulário. Tente novamente.");
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={fechar} title={cadastro ? "Editar paciente" : "Novo paciente"} wide>
      <form autoComplete="off" noValidate onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
        <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label="Nome completo *" className="sm:col-span-2"><Input required value={f.nome} onChange={(e) => set("nome", e.target.value)} /></Field>
          <Field label="Apelido / nome curto" className="sm:col-span-2">
            <Input value={f.apelido} maxLength={60} onChange={(e) => set("apelido", e.target.value)} placeholder="Como a equipe chama o paciente (ex.: Zé, Dona Cida)" />
          </Field>
          <Field label="Celular / WhatsApp"><Input type="tel" value={f.telefone} onChange={(e) => set("telefone", e.target.value)} placeholder="(31) 99999-9999" /></Field>
          <Field label="E-mail"><Input ref={campoEmail} type="email" autoCapitalize="none" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="Data de nascimento"><Input type="date" max={todayISO()} value={f.data_nascimento} onChange={(e) => set("data_nascimento", e.target.value)} /></Field>
          <Field label="CPF"><Input inputMode="numeric" value={f.cpf} onChange={(e) => set("cpf", e.target.value)} /></Field>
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
              {profs.filter((p) => p.ativo || p.id === cadastro?.profissional_responsavel_id).map((p) => <option key={p.id} value={p.id}>{p.nome}{p.ativo ? "" : " (inativo)"}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Observações" className="sm:col-span-2"><Textarea rows={2} value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={f.consentimento} onChange={(e) => set("consentimento", e.target.checked)} />
            Paciente autoriza receber lembretes e mensagens pelo WhatsApp
          </label>
        </fieldset>
        {erro && <p role="alert" className="mt-4 text-sm text-destructive">{erro}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={fechar} disabled={busy}>Cancelar</Button>
          <Button type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
        </div>
      </form>
    </Modal>
  );
}
