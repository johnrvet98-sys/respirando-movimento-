import type { ProfissionalRow } from "@/integrations/supabase/types";
import { Field, NativeSelect } from "@/components/kit";
import { Input } from "@/components/ui/input";

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","SC","SP","SE","TO"];
export const soDigitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

export type FormProfissional = Partial<ProfissionalRow>;
type Form = FormProfissional;

export function CamposProfissional({ f, set, admin }: { f: Form; set: (p: Form) => void; admin: boolean }) {
  async function buscarCep(cep: string) {
    const d = soDigitos(cep);
    if (d.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = (await r.json()) as { logradouro?: string; bairro?: string; localidade?: string; uf?: string; erro?: boolean };
      if (!j.erro) set({ endereco: j.logradouro ?? "", bairro: j.bairro ?? "", cidade: j.localidade ?? "", uf: j.uf ?? "" });
    } catch {
      /* sem internet: preenche à mão */
    }
  }
  const inp = (k: keyof ProfissionalRow, label: string, extra?: { className?: string; placeholder?: string; onBlur?: (v: string) => void }) => (
    <Field label={label} className={extra?.className}>
      <Input
        value={(f[k] as string | null | undefined) ?? ""}
        placeholder={extra?.placeholder}
        onChange={(e) => set({ [k]: e.target.value })}
        onBlur={extra?.onBlur ? (e) => extra.onBlur?.(e.target.value) : undefined}
      />
    </Field>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {inp("nome", "Nome completo", { className: "sm:col-span-2" })}
        {inp("cpf", "CPF")}
        {inp("rg", "RG")}
        {inp("telefone", "Telefone / WhatsApp")}
        {inp("email", "E-mail")}
      </div>
      <div>
        <div className="mb-2 text-xs font-bold uppercase tracking-wide text-rm-blue">Dados profissionais</div>
        <div className="grid gap-3 sm:grid-cols-3">
          {inp("especialidade", "Especialidade", { placeholder: "Fisioterapia, Pilates…" })}
          {inp("registro", "CREFITO")}
          <Field label="Região/UF do CREFITO">
            <NativeSelect value={f.registro_uf ?? ""} onChange={(e) => set({ registro_uf: e.target.value || null })}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </NativeSelect>
          </Field>
          {admin && (
            <Field label="Cor na agenda">
              <Input type="color" value={f.cor ?? "#0784CC"} onChange={(e) => set({ cor: e.target.value })} className="h-9 p-1" />
            </Field>
          )}
        </div>
      </div>
      <div>
        <div className="mb-2 text-xs font-bold uppercase tracking-wide text-rm-blue">Endereço</div>
        <div className="grid gap-3 sm:grid-cols-6">
          {inp("cep", "CEP", { className: "sm:col-span-2", onBlur: (v) => void buscarCep(v) })}
          {inp("endereco", "Endereço", { className: "sm:col-span-4" })}
          {inp("numero", "Número", { className: "sm:col-span-2" })}
          {inp("complemento", "Complemento", { className: "sm:col-span-2" })}
          {inp("bairro", "Bairro", { className: "sm:col-span-2" })}
          {inp("cidade", "Cidade", { className: "sm:col-span-4" })}
          <Field label="UF" className="sm:col-span-2">
            <NativeSelect value={f.uf ?? ""} onChange={(e) => set({ uf: e.target.value || null })}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </NativeSelect>
          </Field>
        </div>
      </div>
    </div>
  );
}

export function linhaProfissional(f: Form) {
  const t = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    nome: (f.nome ?? "").trim(),
    cpf: t(f.cpf), rg: t(f.rg), telefone: t(f.telefone), email: t(f.email)?.toLowerCase() ?? null,
    especialidade: t(f.especialidade), registro: t(f.registro), registro_uf: t(f.registro_uf),
    cep: t(f.cep), endereco: t(f.endereco), numero: t(f.numero), complemento: t(f.complemento),
    bairro: t(f.bairro), cidade: t(f.cidade), uf: t(f.uf),
  };
}

