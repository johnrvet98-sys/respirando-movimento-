import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export const Route = createFileRoute("/nova-senha")({ ssr: false, component: NovaSenha });

function NovaSenha() {
  const [senha, setSenha] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const gravando = useRef(false);
  const navigate = useNavigate();
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (gravando.current || senha.length < 8) return;
    gravando.current = true;
    setSalvando(true);
    setErro("");
    try {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) {
        if (error.name === "AuthSessionMissingError" || error.code === "session_not_found") {
          setErro("O link de recuperação está indisponível. Volte ao login para pedir outro link.");
        } else if (error.code === "same_password") {
          setErro("Escolha uma senha diferente da anterior.");
        } else if (error.code === "weak_password") {
          setErro("Escolha uma senha mais forte, combinando letras e números.");
        } else {
          setErro("Não foi possível alterar a senha. Tente novamente.");
        }
        return;
      }
      toast.success("Senha alterada.");
      void navigate({ to: "/" });
    } catch {
      setErro("Não foi possível alterar a senha. Tente novamente.");
    } finally {
      gravando.current = false;
      setSalvando(false);
    }
  }
  return (
    <div className="silk-surface flex min-h-dvh items-center justify-center px-4 py-6">
      <form onSubmit={salvar} className="card-elegant w-full max-w-sm space-y-4 p-5 sm:p-8" aria-busy={salvando}>
        <h1 className="text-lg font-semibold">Definir nova senha</h1>
        <div className="space-y-1.5">
          <Label htmlFor="nova-senha">Nova senha</Label>
          <PasswordInput id="nova-senha" autoComplete="new-password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} aria-describedby="nova-senha-dica" disabled={salvando} required />
          <p id="nova-senha-dica" className="text-xs text-muted-foreground">Use pelo menos 8 caracteres.</p>
        </div>
        {erro && <p role="alert" className="rounded-md bg-danger-soft p-3 text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="h-11 w-full" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
        <Link to="/login" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          Voltar para o login
        </Link>
      </form>
    </div>
  );
}
