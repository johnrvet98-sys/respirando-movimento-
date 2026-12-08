import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ProfissionalRow } from "@/integrations/supabase/types";
import { useMe, ROLE_LABEL } from "@/lib/session";
import { errMsg } from "@/lib/format";
import { Card, Field, PageHeader } from "@/components/kit";
import { FotoAssinatura } from "@/components/ProfissionalFotos";
import { CamposProfissional, linhaProfissional, type FormProfissional } from "@/components/ProfissionalCampos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/meu-perfil")({ component: MeuPerfil });

function MeuPerfil() {
  const me = useMe();
  const qc = useQueryClient();
  const [f, setF] = useState<FormProfissional>(me.profissional ?? {});
  const [nome, setNome] = useState(me.nome);
  const [senha, setSenha] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me.profissional) setF(me.profissional);
    setNome(me.nome);
  }, [me.profissional, me.nome]);

  async function salvar() {
    setBusy(true);
    try {
      if (me.profissional) {
        if (!f.nome?.trim()) throw new Error("Informe o nome");
        const { error } = await supabase.from("profissionais").update(linhaProfissional(f)).eq("id", me.profissional.id);
        if (error) throw error;
        await supabase.from("profiles").update({ nome: f.nome.trim() }).eq("id", me.userId ?? "");
      } else {
        if (!nome.trim()) throw new Error("Informe o nome");
        const { error } = await supabase.from("profiles").update({ nome: nome.trim() }).eq("id", me.userId ?? "");
        if (error) throw error;
      }
      toast.success("Perfil salvo");
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      await me.refresh();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function trocarSenha() {
    if (senha.a.length < 8) return void toast.error("A senha precisa de pelo menos 8 caracteres");
    if (senha.a !== senha.b) return void toast.error("As senhas não conferem");
    const { error } = await supabase.auth.updateUser({ password: senha.a });
    if (error) return void toast.error(errMsg(error));
    setSenha({ a: "", b: "" });
    toast.success("Senha alterada");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Meu perfil" subtitle={`${me.email ?? ""} · ${me.roles.map((r) => ROLE_LABEL[r]).join(", ")}`} />

      {me.profissional ? (
        <>
          <Card>
            <FotoAssinatura
              prof={{ ...(f as ProfissionalRow), id: me.profissional.id }}
              onChange={(p) => {
                setF((x) => ({ ...x, ...p }));
                void me.refresh();
              }}
            />
          </Card>
          <Card>
            <CamposProfissional f={f} set={(p) => setF((x) => ({ ...x, ...p }))} admin={false} />
          </Card>
        </>
      ) : (
        <Card>
          <Field label="Nome"><Input value={nome} onChange={(e) => setNome(e.target.value)} /></Field>
          <p className="mt-2 text-xs text-muted-foreground">Sua conta não está vinculada a um cadastro de fisioterapeuta. Um administrador pode vincular em Fisioterapeutas.</p>
        </Card>
      )}
      <div className="flex justify-end">
        <Button disabled={busy} onClick={() => void salvar()}><Save /> Salvar perfil</Button>
      </div>

      <Card>
        <div className="mb-3 flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-rm-blue" /> Alterar minha senha</div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Nova senha"><Input type="password" autoComplete="new-password" value={senha.a} onChange={(e) => setSenha({ ...senha, a: e.target.value })} /></Field>
          <Field label="Confirmar"><Input type="password" autoComplete="new-password" value={senha.b} onChange={(e) => setSenha({ ...senha, b: e.target.value })} /></Field>
          <Button variant="outline" onClick={() => void trocarSenha()}>Alterar senha</Button>
        </div>
      </Card>
    </div>
  );
}
