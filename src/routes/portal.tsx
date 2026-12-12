import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Dumbbell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Field } from "@/components/kit";
import { Textarea } from "@/components/ui/textarea";
import { abrirPortal, enviarRelatoPortal } from "@/lib/portal-exercicios.functions";
import { tokenPortal } from "@/lib/portal-exercicios";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [
    { title: "Meu plano de exercícios — Respirando Movimento" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: Portal,
});

type Plano = NonNullable<Awaited<ReturnType<typeof abrirPortal>>>;
const parametros = [
  ["series", "Séries"], ["repeticoes", "Repetições"], ["duracao", "Duração"],
  ["frequencia", "Frequência"], ["carga", "Carga"], ["intervalo", "Intervalo"],
] as const;

function Portal() {
  const [token, setToken] = useState("");
  const [plano, setPlano] = useState<Plano | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroAcesso, setErroAcesso] = useState(false);
  const [concluidos, setConcluidos] = useState<string[]>([]);
  const [relato, setRelato] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const envio = useRef<string | null>(null);
  const emEnvio = useRef(false);

  useEffect(() => {
    let ativo = true;
    const codigo = window.location.hash.slice(1);
    if (!tokenPortal.safeParse(codigo).success) {
      setCarregando(false);
      return;
    }
    setToken(codigo);
    void abrirPortal({ data: { token: codigo } })
      .then((plano) => { if (ativo) setPlano(plano); })
      .catch(() => { if (ativo) setErroAcesso(true); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  async function enviar() {
    if (emEnvio.current || (!concluidos.length && !relato.trim())) return;
    emEnvio.current = true;
    setEnviando(true);
    setErroEnvio("");
    envio.current ??= crypto.randomUUID();
    try {
      await enviarRelatoPortal({ data: { token, envioId: envio.current, concluidos, dificuldade: relato } });
      setEnviado(true);
    } catch (error) {
      setErroEnvio(error instanceof Error ? error.message : "Não foi possível enviar o relato. Tente novamente.");
    } finally {
      emEnvio.current = false;
      setEnviando(false);
    }
  }

  return (
    <main className="silk-surface min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex items-center gap-3 px-1">
          <img src="/logo.png" alt="" className="size-14 object-contain" />
          <p className="font-display text-lg font-bold">Respirando Movimento</p>
        </header>
        {carregando ? <Card><p role="status">Carregando seu plano…</p></Card> : !plano ? (
          <Card className="space-y-2">
            <h1 className="text-xl font-semibold">Portal do paciente</h1>
            <p>{erroAcesso
              ? "Não foi possível abrir o portal agora. Recarregue a página e tente novamente."
              : "Abra o link enviado pela clínica. Se o acesso tiver expirado, peça um novo link."}</p>
          </Card>
        ) : (
          <>
            <Card className="space-y-2">
              <h1 className="flex items-center gap-2 text-xl font-semibold"><Dumbbell aria-hidden="true" className="text-primary" /> Seu plano de exercícios</h1>
              <p className="font-medium">{plano.titulo}</p>
            </Card>
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void enviar(); }}>
              <fieldset disabled={enviando || enviado} className="space-y-4">
                {plano.itens.map((item) => (
                  <Card key={item.id} className="space-y-3">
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
                    <label className="inline-flex min-h-10 items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        checked={concluidos.includes(item.id)}
                        onChange={(event) => {
                          const marcado = event.target.checked;
                          setConcluidos((atuais) => marcado ? [...atuais, item.id] : atuais.filter((id) => id !== item.id));
                        }}
                      />
                      Concluí {item.nome}
                    </label>
                  </Card>
                ))}
                <Card className="space-y-3">
                  <Field label="Teve alguma dificuldade? (opcional)">
                    <Textarea maxLength={1000} value={relato} onChange={(event) => setRelato(event.target.value)} />
                  </Field>
                  {erroEnvio && <p role="alert" className="text-sm text-destructive">{erroEnvio}</p>}
                  {!enviado && <Button type="submit" disabled={enviando || (!concluidos.length && !relato.trim())}>{enviando ? "Enviando…" : "Enviar relato à clínica"}</Button>}
                </Card>
              </fieldset>
            </form>
            {enviado && (
              <Card className="space-y-3">
                <p role="status" className="flex items-center gap-2 font-medium"><CheckCircle2 aria-hidden="true" className="text-primary" /> Relato recebido pela clínica.</p>
                <Button type="button" variant="outline" onClick={() => { setConcluidos([]); setRelato(""); setEnviado(false); envio.current = null; }}>
                  Registrar outra sessão
                </Button>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  );
}
