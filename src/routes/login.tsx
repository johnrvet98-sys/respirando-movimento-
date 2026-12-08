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
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  // Chegou pelo link do e-mail de confirmação? Então confirma e volta para o login (sem entrar sozinho).
  const [confirmando, setConfirmando] = useState(
    () => typeof window !== "undefined" && (/(^|&)type=(signup|email)/.test(window.location.hash.slice(1)) || new URLSearchParams(window.location.search).has("confirmado")),
  );

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const erro = hash.get("error_description") ?? query.get("error_description");
    const limparUrl = () => window.history.replaceState(null, "", "/login");
    if (erro) {
      const codigo = hash.get("error_code") ?? query.get("error_code");
      setAviso({
        tipo: "erro",
        texto:
          codigo === "otp_expired"
            ? "Este link de confirmação expirou ou já foi usado. Se você já confirmou, é só entrar. Se não, digite seu e-mail abaixo e toque em “Reenviar confirmação”."
            : `Não foi possível confirmar o e-mail: ${erro.replace(/\+/g, " ")}`,
      });
      limparUrl();
      setConfirmando(false);
      return;
    }
    if (!confirmando) return;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const mail = data.session?.user.email ?? "";
      if (data.session) await supabase.auth.signOut({ scope: "local" });
      if (mail) setEmail(mail);
      setModo("entrar");
      setAviso({
        tipo: "ok",
        texto: data.session || query.has("confirmado")
          ? "E-mail confirmado! Agora entre com seu e-mail e senha. Se for o seu primeiro acesso, um administrador ainda precisa aprovar."
          : "Confirmação recebida. Entre com seu e-mail e senha.",
      });
      limparUrl();
      setConfirmando(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!confirmando && !me.loading && me.session) void navigate({ to: "/" });
  }, [confirmando, me.loading, me.session, navigate]);

  async function reenviar() {
    if (!email.trim()) return void toast.error("Digite seu e-mail");
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/login?confirmado=1` } });
    if (error) return void toast.error(error.message);
    toast.success("Enviamos um novo link de confirmação para o seu e-mail.");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) {
          if (/not confirmed/i.test(error.message)) {
            setAviso({ tipo: "erro", texto: "Seu e-mail ainda não foi confirmado. Abra o link que enviamos ou toque em “Reenviar confirmação”." });
            return;
          }
          throw error;
        }
      } else if (modo === "cadastrar") {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome, ...extra }, emailRedirectTo: `${window.location.origin}/login?confirmado=1` },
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
        {aviso && (
          <div className={`mt-4 rounded-lg px-3 py-2.5 text-sm ${aviso.tipo === "ok" ? "bg-rm-green-soft text-rm-green-deep" : "bg-danger-soft text-destructive"}`}>
            {aviso.texto}
            {aviso.tipo === "erro" && (
              <button type="button" className="mt-1 block font-semibold underline" onClick={() => void reenviar()}>Reenviar confirmação</button>
            )}
          </div>
        )}
        {confirmando && <p className="mt-4 text-center text-sm text-muted-foreground">Confirmando seu e-mail…</p>}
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
