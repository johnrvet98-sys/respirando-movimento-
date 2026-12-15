import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Dumbbell } from "lucide-react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, Field } from "@/components/kit";
import { Textarea } from "@/components/ui/textarea";
import { abrirPortal, enviarRelatoPortal } from "@/lib/portal-exercicios.functions";
import { tokenPortal, type relatoPortal } from "@/lib/portal-exercicios";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [
    { title: "Meu plano de exercícios — Respirando Movimento" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: Portal,
});

type Plano = NonNullable<Awaited<ReturnType<typeof abrirPortal>>>;
type Acesso = { estado: "carregando" | "indisponivel" | "erro" } | { estado: "aberto"; plano: Plano };
type Relato = z.infer<typeof relatoPortal>;

const parametros = [
  ["series", "Séries"], ["repeticoes", "Repetições"], ["duracao", "Duração"],
  ["frequencia", "Frequência"], ["carga", "Carga"], ["intervalo", "Intervalo"],
] as const;

function acompanharLink(atualizar: () => void) {
  window.addEventListener("hashchange", atualizar);
  return () => window.removeEventListener("hashchange", atualizar);
}

const lerLink = () => window.location.hash.slice(1);
const linkNoServidor = () => null;

function Portal() {
  const link = useSyncExternalStore(acompanharLink, lerLink, linkNoServidor);
  const codigo = tokenPortal.safeParse(link);

  return (
    <main className="silk-surface min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5 [overflow-wrap:anywhere]">
        <header className="flex items-center gap-3 px-1">
          <img src="/logo.png" alt="" className="size-14 object-contain" />
          <p className="font-display text-lg font-bold">Respirando Movimento</p>
        </header>
        {link === null ? <CarregandoPortal /> : codigo.success
          ? <AcessoPortal key={codigo.data} token={codigo.data} />
          : <PortalIndisponivel />}
      </div>
    </main>
  );
}

function CarregandoPortal() {
  return <Card><p role="status">Carregando seu plano…</p></Card>;
}

function PortalIndisponivel() {
  return (
    <Card className="space-y-2">
      <h1 className="text-xl font-semibold">Portal do paciente</h1>
      <p>Abra o link enviado pela clínica. Se o acesso tiver expirado, peça um novo link.</p>
    </Card>
  );
}

function AcessoPortal({ token }: { token: string }) {
  const [acesso, setAcesso] = useState<Acesso>({ estado: "carregando" });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let atual = true;
    void abrirPortal({ data: { token } }).then(
      (plano) => { if (atual) setAcesso(plano ? { estado: "aberto", plano } : { estado: "indisponivel" }); },
      () => { if (atual) setAcesso({ estado: "erro" }); },
    );
    return () => { atual = false; };
  }, [token, tentativa]);

  if (acesso.estado === "carregando") return <CarregandoPortal />;
  if (acesso.estado === "indisponivel") return <PortalIndisponivel />;
  if (acesso.estado === "aberto") return <SessaoPortal token={token} plano={acesso.plano} />;

  return (
    <Card className="space-y-3">
      <h1 className="text-xl font-semibold">Portal do paciente</h1>
      <p role="alert">Não foi possível carregar o plano agora.</p>
      <Button type="button" variant="outline" onClick={() => {
        setAcesso({ estado: "carregando" });
        setTentativa((atual) => atual + 1);
      }}>Tentar novamente</Button>
    </Card>
  );
}

function SessaoPortal({ token, plano }: { token: string; plano: Plano }) {
  const [concluidos, setConcluidos] = useState<string[]>([]);
  const [dificuldade, setDificuldade] = useState("");
  const [estado, setEstado] = useState<"editando" | "enviando" | "falha" | "enviado">("editando");
  const envio = useRef<Relato | null>(null);
  const ocupada = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const retorno = useRef<HTMLParagraphElement>(null);
  const podeEnviar = concluidos.length > 0 || dificuldade.trim().length > 0;
  const relatoPendente = podeEnviar && estado !== "enviado";

  useEffect(() => {
    if (!relatoPendente) return;
    const protegerRelato = (event: BeforeUnloadEvent) => {
      if (token !== lerLink()) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", protegerRelato);
    return () => window.removeEventListener("beforeunload", protegerRelato);
  }, [relatoPendente, token]);

  useEffect(() => {
    if (estado === "falha" || estado === "enviado") retorno.current?.focus();
  }, [estado]);

  async function enviar() {
    if (ocupada.current || estado === "enviado" || !podeEnviar || token !== lerLink()) return;
    ocupada.current = true;
    setEstado("enviando");
    try {
      // Retenta o mesmo envio, inclusive se o servidor recebeu o relato e a resposta falhou.
      envio.current ??= { token, envioId: crypto.randomUUID(), concluidos, dificuldade };
      await enviarRelatoPortal({ data: envio.current });
      if (token === lerLink()) setEstado("enviado");
    } catch {
      if (token === lerLink()) setEstado("falha");
    } finally {
      ocupada.current = false;
    }
  }

  function iniciarSessao() {
    envio.current = null;
    setConcluidos([]);
    setDificuldade("");
    setEstado("editando");
    titulo.current?.focus();
  }

  return (
    <>
      <Card className="min-w-0 space-y-3">
        <h1 ref={titulo} tabIndex={-1} className="flex items-center gap-2 text-xl font-semibold">
          <Dumbbell aria-hidden="true" className="shrink-0 text-primary" /> Seu plano de exercícios
        </h1>
        <p className="font-medium">{plano.titulo}</p>
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground" role="status">
            {concluidos.length} de {plano.itens.length} {plano.itens.length === 1 ? "exercício concluído" : "exercícios concluídos"}
          </p>
          <progress
            className="block h-2 w-full overflow-hidden rounded-full bg-primary-soft accent-primary [&::-webkit-progress-bar]:bg-primary-soft [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
            aria-label="Progresso nesta sessão"
            max={plano.itens.length}
            value={concluidos.length}
          />
        </div>
        {estado === "editando" && (
          <Button type="button" variant="outline" size="sm" onClick={() => campo.current?.focus()}>Ir para o relato da sessão</Button>
        )}
      </Card>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void enviar(); }}>
        <fieldset disabled={estado !== "editando"} className="min-w-0 space-y-4">
          {plano.itens.map((item) => {
            const marcado = concluidos.includes(item.id);
            return (
              <Card key={item.id} className={marcado ? "space-y-3 ring-1 ring-primary/50" : "space-y-3"}>
                <h2 className="font-semibold">{item.nome}</h2>
                <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                  {parametros.map(([campo, label]) => item[campo] ? (
                    <div key={campo} className="rounded-md bg-primary-soft px-3 py-2">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="font-medium">{item[campo]}</dd>
                    </div>
                  ) : null)}
                </dl>
                <p className="whitespace-pre-wrap text-sm">{item.orientacoes}</p>
                <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                      className="size-5 shrink-0 accent-primary"
                    checked={marcado}
                    onChange={(event) => {
                      const marcadoAgora = event.target.checked;
                      setConcluidos((atuais) => marcadoAgora ? [...atuais, item.id] : atuais.filter((id) => id !== item.id));
                    }}
                  />
                  <span className="min-w-0">Concluí {item.nome}</span>
                </label>
              </Card>
            );
          })}
          <Card className="space-y-3">
            <Field label="Teve alguma dificuldade? (opcional)">
              <Textarea ref={campo} maxLength={1000} value={dificuldade} onChange={(event) => setDificuldade(event.target.value)} />
            </Field>
            {!podeEnviar && <p className="text-sm text-muted-foreground">Marque os exercícios concluídos ou conte uma dificuldade para enviar um relato.</p>}
            {estado === "editando" && <Button type="submit" className="w-full sm:w-auto" disabled={!podeEnviar}>Enviar relato à clínica</Button>}
          </Card>
        </fieldset>

        {estado === "enviando" && <Card><p role="status">Enviando seu relato…</p></Card>}
        {estado === "falha" && (
          <Card className="space-y-3">
            <p ref={retorno} tabIndex={-1} role="alert">
              Não foi possível confirmar o envio. Seus dados continuam preenchidos. Se o link tiver expirado, peça um novo à clínica.
            </p>
            <Button type="submit" className="w-full sm:w-auto">Tentar enviar de novo</Button>
          </Card>
        )}
      </form>
      {estado === "enviado" && (
        <Card className="space-y-3">
          <p ref={retorno} tabIndex={-1} role="status" className="flex items-center gap-2 font-medium">
            <CheckCircle2 aria-hidden="true" className="shrink-0 text-primary" /> Relato recebido pela clínica.
          </p>
          <Button type="button" variant="outline" onClick={iniciarSessao}>Registrar outra sessão</Button>
        </Card>
      )}
    </>
  );
}
