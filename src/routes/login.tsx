import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export const Route = createFileRoute("/login")({ ssr: false, component: LoginPage });

type Modo = "entrar" | "cadastrar" | "recuperar";
type Aviso = { tipo: "ok" | "erro"; texto: string; reenviar?: boolean };

function LoginPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [modo, setModo] = useState<Modo>("entrar");
  const [nome, setNome] = useState("");
  const [extra, setExtra] = useState({ cpf: "", telefone: "", registro: "", registro_uf: "" });
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const requisicao = useRef(false);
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
            : "Não foi possível confirmar o e-mail. Você pode solicitar um novo link.",
        reenviar: true,
      });
      limparUrl();
      setConfirmando(false);
      return;
    }
    if (!confirmando) return;
    let ativo = true;
    void (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!ativo) return;
        if (error) throw error;
        const mail = data.session?.user.email ?? "";
        if (data.session) await supabase.auth.signOut({ scope: "local" });
        if (!ativo) return;
        if (mail) setEmail(mail);
        setAviso({
          tipo: "ok",
          texto: data.session
            ? "E-mail confirmado! Agora entre com seu e-mail e senha. Se for o seu primeiro acesso, um administrador ainda precisa aprovar."
            : "Entre com seu e-mail e senha. Se o acesso pedir confirmação, você pode solicitar um novo link.",
        });
      } catch {
        if (ativo) setAviso({ tipo: "erro", texto: "Não foi possível verificar a confirmação agora.", reenviar: true });
      } finally {
        if (ativo) {
          limparUrl();
          setConfirmando(false);
        }
      }
    })();
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!confirmando && !me.loading && me.session) void navigate({ to: "/" });
  }, [confirmando, me.loading, me.session, navigate]);

  const bloqueado = busy || confirmando;

  function mudarModo(proximo: Modo) {
    setModo(proximo);
    setSenha("");
    setAviso(null);
  }

  async function reenviar() {
    if (requisicao.current || confirmando) return;
    if (!email.trim()) {
      setAviso({ tipo: "erro", texto: "Digite seu e-mail para receber um novo link.", reenviar: true });
      document.getElementById("email")?.focus();
      return;
    }
    requisicao.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/login?confirmado=1` } });
      if (error) throw error;
      setAviso({ tipo: "ok", texto: "Enviamos um novo link de confirmação para o seu e-mail." });
    } catch {
      setAviso({ tipo: "erro", texto: "Não foi possível reenviar a confirmação agora. Confira o e-mail e tente novamente.", reenviar: true });
    } finally {
      requisicao.current = false;
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (requisicao.current || confirmando) return;
    requisicao.current = true;
    setBusy(true);
    setAviso(null);
    const endereco = email.trim();
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: endereco, password: senha });
        if (error) {
          if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)) {
            setAviso({ tipo: "erro", texto: "Seu e-mail ainda não foi confirmado. Abra o link que enviamos ou toque em “Reenviar confirmação”.", reenviar: true });
            return;
          }
          if (error.code === "invalid_credentials" || error.message === "Invalid login credentials") {
            setAviso({ tipo: "erro", texto: "E-mail ou senha incorretos." });
            return;
          }
          throw error;
        }
      } else if (modo === "cadastrar") {
        const { error } = await supabase.auth.signUp({
          email: endereco,
          password: senha,
          options: { data: { nome, ...extra }, emailRedirectTo: `${window.location.origin}/login?confirmado=1` },
        });
        if (error) throw error;
        mudarModo("entrar");
        setAviso({ tipo: "ok", texto: "Solicitação enviada! Confira seu e-mail e aguarde um administrador aprovar seu acesso." });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(endereco, { redirectTo: `${window.location.origin}/nova-senha` });
        if (error) throw error;
        mudarModo("entrar");
        setAviso({ tipo: "ok", texto: "Enviamos um link para redefinir sua senha." });
      }
    } catch {
      setAviso({ tipo: "erro", texto: "Não foi possível concluir a solicitação. Confira os dados e tente novamente." });
    } finally {
      requisicao.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="silk-surface flex min-h-dvh items-center justify-center px-4 py-6">
      <div className="card-elegant w-full max-w-sm p-5 sm:p-8">
        <img src="/logo.png" alt="Respirando Movimento" className="mx-auto size-28 object-contain sm:size-36" />
        <div className="brand-rule mx-auto mt-1" />
        <h1 className="mt-4 text-center text-lg">
          {modo === "entrar" ? "Entrar no sistema" : modo === "cadastrar" ? "Solicitar acesso" : "Recuperar senha"}
        </h1>
        {aviso && (
          <div className={`mt-4 rounded-lg px-3 py-2.5 text-sm ${aviso.tipo === "ok" ? "bg-rm-green-soft text-rm-green-deep" : "bg-danger-soft text-destructive"}`}>
            <p role={aviso.tipo === "erro" ? "alert" : "status"}>{aviso.texto}</p>
            {aviso.reenviar && (
              <button type="button" disabled={bloqueado} className="mt-1 block min-h-9 text-left font-semibold underline disabled:opacity-60" onClick={() => void reenviar()}>Reenviar confirmação</button>
            )}
          </div>
        )}
        {confirmando && <p role="status" className="mt-4 text-center text-sm text-muted-foreground">Confirmando seu e-mail…</p>}
        <form onSubmit={submit} className="mt-6" aria-busy={bloqueado}>
          <fieldset className="min-w-0 space-y-4" disabled={bloqueado}>
          {modo === "cadastrar" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="nome">Nome completo</Label>
                  <Input id="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />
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
            <Input id="email" type="email" autoComplete="email" autoCapitalize="none" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {modo !== "recuperar" && (
            <div className="space-y-1.5">
              <Label htmlFor="senha">Senha</Label>
              <PasswordInput
                key={modo}
                id="senha"
                minLength={modo === "cadastrar" ? 8 : undefined}
                autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>
          )}
          <Button type="submit" className="h-11 w-full" disabled={bloqueado}>
            {busy ? "Aguarde..." : modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Enviar solicitação" : "Enviar link"}
          </Button>
          </fieldset>
        </form>
        <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
          {modo === "entrar" ? (
            <>
              <button type="button" disabled={bloqueado} className="min-h-11 hover:text-primary disabled:opacity-60" onClick={() => mudarModo("recuperar")}>Esqueci a senha</button>
              <button type="button" disabled={bloqueado} className="min-h-11 hover:text-primary disabled:opacity-60" onClick={() => mudarModo("cadastrar")}>Solicitar acesso</button>
            </>
          ) : (
            <button type="button" disabled={bloqueado} className="min-h-11 hover:text-primary disabled:opacity-60" onClick={() => mudarModo("entrar")}>← Voltar para o login</button>
          )}
        </div>
      </div>
    </div>
  );
}
