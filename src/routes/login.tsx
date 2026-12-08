import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({ ssr: false, component: LoginPage });

function LoginPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [modo, setModo] = useState<"entrar" | "cadastrar" | "recuperar">("entrar");
  const [nome, setNome] = useState("");
  const [extra, setExtra] = useState({ cpf: "", telefone: "", registro: "", registro_uf: "" });
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me.loading && me.session) void navigate({ to: "/" });
  }, [me.loading, me.session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      } else if (modo === "cadastrar") {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome, ...extra }, emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Solicitação enviada! Confirme o e-mail (se pedido) e aguarde um administrador aprovar seu acesso.");
        setModo("entrar");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/nova-senha` });
        if (error) throw error;
        toast.success("Enviamos um link para redefinir sua senha.");
        setModo("entrar");
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : "Erro";
      toast.error(m === "Invalid login credentials" ? "E-mail ou senha incorretos." : m);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="silk-surface flex min-h-screen items-center justify-center px-4">
      <div className="card-elegant w-full max-w-sm p-8">
        <img src="/logo.png" alt="Respirando Movimento" className="mx-auto h-36 w-36 object-contain" />
        <div className="brand-rule mx-auto mt-1" />
        <h1 className="mt-4 text-center text-lg">
          {modo === "entrar" ? "Entrar no sistema" : modo === "cadastrar" ? "Solicitar acesso" : "Recuperar senha"}
        </h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {modo === "cadastrar" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="nome">Nome completo</Label>
                <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cpf">CPF</Label>
                  <Input id="cpf" inputMode="numeric" value={extra.cpf} onChange={(e) => setExtra({ ...extra, cpf: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tel">WhatsApp</Label>
                  <Input id="tel" inputMode="tel" value={extra.telefone} onChange={(e) => setExtra({ ...extra, telefone: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="crefito">CREFITO</Label>
                  <Input id="crefito" placeholder="Se for fisioterapeuta" value={extra.registro} onChange={(e) => setExtra({ ...extra, registro: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="uf">Região/UF</Label>
                  <Input id="uf" maxLength={2} placeholder="SP" value={extra.registro_uf} onChange={(e) => setExtra({ ...extra, registro_uf: e.target.value.toUpperCase() })} />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {modo !== "recuperar" && (
            <div className="space-y-1.5">
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                minLength={8}
                autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Aguarde..." : modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Enviar solicitação" : "Enviar link"}
          </Button>
        </form>
        <div className="mt-4 flex justify-between text-xs text-muted-foreground">
          {modo === "entrar" ? (
            <>
              <button className="hover:text-primary" onClick={() => setModo("recuperar")}>Esqueci a senha</button>
              <button className="hover:text-primary" onClick={() => setModo("cadastrar")}>Solicitar acesso</button>
            </>
          ) : (
            <button className="hover:text-primary" onClick={() => setModo("entrar")}>← Voltar para o login</button>
          )}
        </div>
      </div>
    </div>
  );
}
