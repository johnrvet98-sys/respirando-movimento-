import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { carregarFichaPublica, enviarFichaPublica } from "@/lib/ficha-publica.functions";
import { camposFaltando, parseEstrutura, type Respostas } from "@/lib/avaliacao";
import { FormRenderer } from "@/components/avaliacao/FormRenderer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/ficha/$token")({
  loader: ({ params }) => carregarFichaPublica({ data: { token: params.token } }).catch(() => ({ status: "invalido" as const })),
  head: () => ({ meta: [{ title: "Ficha — Respirando Movimento" }, { name: "robots", content: "noindex" }] }),
  component: FichaPublica,
});

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-soft to-background px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <img src="/logo.png" alt="Respirando Movimento" className="mx-auto h-32 w-32 object-contain" />
        {children}
      </div>
    </div>
  );
}

function FichaPublica() {
  const { token } = Route.useParams();
  const info = Route.useLoaderData();
  const [respostas, setRespostas] = useState<Respostas>({});
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);

  if (info.status !== "ok" || ok) {
    const msg = ok
      ? "Recebemos sua ficha. Obrigado! Nos vemos em breve 💙"
      : info.status === "respondido"
        ? "Esta ficha já foi enviada. Obrigado!"
        : info.status === "expirado"
          ? "Este link expirou. Peça um novo para a clínica."
          : "Link inválido.";
    return (
      <Moldura>
        <div className="mt-6 rounded-2xl border bg-card p-8 text-center shadow-card">
          {(ok || info.status === "respondido") && <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[#8DBA1E]" />}
          <p className="font-medium">{msg}</p>
        </div>
      </Moldura>
    );
  }

  const secoes = parseEstrutura(info.modelo.estrutura);

  async function enviar() {
    const faltando = camposFaltando(secoes, respostas);
    if (faltando.length) return void toast.error(`Preencha: ${faltando.join(", ")}`);
    setEnviando(true);
    try {
      const r = await enviarFichaPublica({ data: { token, respostas } });
      if (r.ok) setOk(true);
      else toast.error(r.error);
    } catch {
      toast.error("Não foi possível enviar. Verifique sua conexão e tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Moldura>
      <div className="mb-6 mt-2 text-center">
        <h1 className="text-xl font-semibold">{info.modelo.nome}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {info.nome ? `Olá, ${info.nome.split(" ")[0]}! ` : ""}
          {info.modelo.descricao ?? `Preencha antes do seu atendimento na ${info.clinica}.`}
        </p>
      </div>
      <FormRenderer secoes={secoes} respostas={respostas} onChange={setRespostas} />
      <p className="mt-4 text-xs text-muted-foreground">
        Suas respostas ficam guardadas com sigilo e são usadas apenas pela equipe da clínica para o seu atendimento.
      </p>
      <Button className="mt-4 w-full" size="lg" disabled={enviando} onClick={() => void enviar()}>
        {enviando ? "Enviando…" : "Enviar ficha"}
      </Button>
    </Moldura>
  );
}
