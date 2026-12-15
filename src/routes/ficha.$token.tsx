import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { carregarFichaPublica, enviarFichaPublica, tokenFichaPublica } from "@/lib/ficha-publica.functions";
import { parseEstrutura, respostaVazia, sanitizarRespostas, type Respostas, type Secao } from "@/lib/avaliacao";
import { FormRenderer } from "@/components/avaliacao/FormRenderer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/ficha/$token")({
  loader: ({ params }) => tokenFichaPublica.safeParse(params.token).success
    ? carregarFichaPublica({ data: { token: params.token } }).catch(() => ({ status: "erro" as const }))
    : { status: "invalido" as const },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [
    { title: "Ficha — Respirando Movimento" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: FichaPublica,
});

type Ficha = Extract<Awaited<ReturnType<typeof carregarFichaPublica>>, { status: "ok" }>;

function manterRespostasCompativeis(anteriores: Secao[], atuais: Secao[], respostas: Respostas) {
  const porId = new Map(anteriores.flatMap(({ campos }) => campos.map((campo) => [campo.id, campo] as const)));
  const compativeis = atuais.map((secao) => ({
    ...secao,
    campos: secao.campos.filter((campo) => {
      const anterior = porId.get(campo.id);
      return anterior?.tipo === campo.tipo && anterior.rotulo === campo.rotulo && anterior.ajuda === campo.ajuda
        && JSON.stringify(anterior.opcoes ?? []) === JSON.stringify(campo.opcoes ?? []);
    }),
  }));
  return sanitizarRespostas(compativeis, respostas);
}

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <main className="silk-surface min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex items-center gap-3 px-1">
          <img src="/logo.png" alt="" className="size-14 object-contain" />
          <p className="font-display text-lg font-bold">Respirando Movimento</p>
        </header>
        {children}
      </div>
    </main>
  );
}

function FichaPublica() {
  const { token } = Route.useParams();
  const info = Route.useLoaderData();
  const router = useRouter();
  const [atualizando, setAtualizando] = useState(false);

  async function recarregar() {
    setAtualizando(true);
    try {
      await router.invalidate();
    } finally {
      setAtualizando(false);
    }
  }

  if (info.status === "ok") return <FormularioFicha key={token} token={token} info={info} />;

  const mensagem = {
    respondido: "Esta ficha já foi enviada. Obrigado!",
    processando: "A clínica ainda está processando o envio. Confira novamente em instantes.",
    expirado: "Este link expirou. Peça um novo para a clínica.",
    invalido: "Não encontramos esta ficha. Confira se você abriu o link completo enviado pela clínica.",
    erro: "Não foi possível carregar a ficha agora. Verifique sua conexão e tente novamente.",
  }[info.status];

  return (
    <Moldura>
      <section className="card-elegant space-y-3 p-5 sm:p-8">
        <h1 className="text-xl font-semibold">Ficha digital</h1>
        {info.status === "respondido" && <CheckCircle2 aria-hidden="true" className="size-8 text-rm-green-deep" />}
        <p role={info.status === "erro" ? "alert" : undefined} className="text-sm">{mensagem}</p>
        {(info.status === "erro" || info.status === "processando") && (
          <Button type="button" variant="outline" disabled={atualizando} onClick={() => void recarregar()}>
            {atualizando ? "Carregando…" : info.status === "processando" ? "Conferir envio" : "Tentar novamente"}
          </Button>
        )}
      </section>
    </Moldura>
  );
}

function FormularioFicha({ token, info }: { token: string; info: Ficha }) {
  const [fichaRevisada, setFichaRevisada] = useState<Ficha | null>(null);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [tentativas, setTentativas] = useState(0);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pendente, setPendente] = useState(false);
  const [ok, setOk] = useState(false);
  const bloqueio = useRef(false);
  const formulario = useRef<HTMLFormElement>(null);
  const confirmado = useRef<HTMLHeadingElement>(null);
  const avisoRevisao = useRef<HTMLParagraphElement>(null);
  const ficha = fichaRevisada ?? info;
  const secoes = useMemo(() => parseEstrutura(ficha.modelo.estrutura), [ficha.modelo.estrutura]);
  const necessarios = secoes.flatMap((s) => s.campos.filter((c) => c.obrigatorio));
  const faltando = necessarios.filter((c) => respostaVazia(respostas[c.id]));
  const preenchidos = necessarios.length - faltando.length;
  const respostasPendentes = !ok && Object.values(respostas).some((valor) => !respostaVazia(valor));

  useEffect(() => {
    if (tentativas) formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [tentativas]);

  useEffect(() => {
    if (ok) confirmado.current?.focus();
  }, [ok]);

  useEffect(() => {
    if (fichaRevisada) avisoRevisao.current?.focus();
  }, [fichaRevisada]);

  useEffect(() => {
    if (!respostasPendentes) return;
    const proteger = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", proteger);
    return () => window.removeEventListener("beforeunload", proteger);
  }, [respostasPendentes]);

  async function conferirEnvio() {
    try {
      const situacao = await carregarFichaPublica({ data: { token } });
      if (situacao.status === "respondido") {
        setOk(true);
      } else if (situacao.status === "ok") {
        setPendente(false);
        if (situacao.modelo?.versao && situacao.modelo.versao !== ficha.modelo.versao) {
          const secoesAtuais = parseEstrutura(situacao.modelo.estrutura);
          setRespostas((atuais) => manterRespostasCompativeis(secoes, secoesAtuais, atuais));
          setTentativas(0);
          setFichaRevisada(situacao);
          setErro("");
        } else {
          setErro("A ficha ainda não chegou à clínica. Suas respostas continuam preenchidas. Tente enviar de novo.");
        }
      } else if (situacao.status === "processando") {
        setErro("A ficha ainda está sendo processada. Confira o envio novamente em instantes.");
      } else {
        setErro("O link da ficha está indisponível. Fale com a clínica para confirmar o recebimento.");
      }
    } catch {
      setErro("Não foi possível verificar o envio agora. Confira sua conexão e tente conferir novamente.");
    }
  }

  async function enviar() {
    if (bloqueio.current) return;
    setErro("");
    if (!pendente && faltando.length) {
      setTentativas((n) => n + 1);
      return;
    }
    bloqueio.current = true;
    setEnviando(true);
    try {
      if (pendente) {
        await conferirEnvio();
        return;
      }
      try {
        const resultado = await enviarFichaPublica({
          data: { token, respostas, ...(ficha.modelo.versao ? { versaoModelo: ficha.modelo.versao } : {}) },
        });
        if (resultado.ok) setOk(true);
        else if (resultado.conferir || resultado.modeloAlterado) {
          setPendente(true);
          await conferirEnvio();
        } else setErro(resultado.error);
      } catch {
        setPendente(true);
        await conferirEnvio();
      }
    } finally {
      bloqueio.current = false;
      setEnviando(false);
    }
  }

  if (ok) return (
    <Moldura>
      <section className="card-elegant space-y-2 p-5 sm:p-8">
        <CheckCircle2 aria-hidden="true" className="size-8 text-rm-green-deep" />
        <h1 ref={confirmado} tabIndex={-1} className="text-xl font-semibold">Ficha recebida</h1>
        <p role="status" className="text-sm">A clínica recebeu suas respostas. Obrigado!</p>
      </section>
    </Moldura>
  );

  return (
    <Moldura>
      <section className="card-elegant space-y-2 p-4 [overflow-wrap:anywhere] sm:p-5">
        <h1 className="text-xl font-semibold">{ficha.modelo.nome}</h1>
        <p className="text-sm text-muted-foreground">
          {ficha.nome ? `Olá, ${ficha.nome.split(" ")[0]}! ` : ""}
          {ficha.modelo.descricao ?? `Preencha antes do seu atendimento na ${ficha.clinica}.`}
        </p>
        {necessarios.length > 0 && <p className="text-sm font-medium" role="status">
          {preenchidos} de {necessarios.length} {necessarios.length === 1 ? "campo obrigatório preenchido" : "campos obrigatórios preenchidos"}
        </p>}
      </section>
      {fichaRevisada && (
        <p ref={avisoRevisao} tabIndex={-1} role="status" className="rounded-lg border bg-primary-soft p-4 text-sm">
          A clínica atualizou a ficha durante o preenchimento. Mantivemos as respostas das perguntas que continuaram iguais. Revise a ficha antes de enviar.
        </p>
      )}
      <form ref={formulario} onSubmit={(event) => { event.preventDefault(); void enviar(); }} noValidate>
        <fieldset disabled={enviando} className="min-w-0 space-y-4">
          <fieldset className="min-w-0 space-y-4 [overflow-wrap:anywhere]" disabled={pendente}>
            <FormRenderer
              secoes={secoes}
              respostas={respostas}
              onChange={setRespostas}
              invalidos={new Set(tentativas ? faltando.map((c) => c.id) : [])}
            />
          </fieldset>
          <p className="text-sm text-muted-foreground">
            Suas respostas ficam guardadas com sigilo e são usadas pela equipe da clínica para o seu atendimento.
          </p>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button className="w-full" size="lg" type="submit" disabled={enviando}>
            {pendente ? enviando ? "Conferindo…" : "Conferir envio" : enviando ? "Enviando…" : erro ? "Tentar enviar de novo" : "Enviar ficha"}
          </Button>
        </fieldset>
      </form>
    </Moldura>
  );
}
