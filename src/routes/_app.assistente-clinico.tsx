import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity, ArrowLeft, ArrowRight, BookOpen, ClipboardCheck, ClipboardList,
  FileHeart, FileText, ListChecks, MapPin, Search, Stethoscope, Users,
} from "lucide-react";
import { useState } from "react";
import { BibliotecaClinica, categorias, regioes, type CategoriaClinica } from "@/components/AssistenteClinico";
import { Card, Empty, Field, PageHeader } from "@/components/kit";
import { ReferenciasClinicas } from "@/components/ReferenciasClinicas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inventario, normalizarBusca } from "@/lib/assistente-clinico";
import { useMe } from "@/lib/session";

type BuscaAssistente = { modulo?: CategoriaClinica; regiao?: string; topico?: string };

export const Route = createFileRoute("/_app/assistente-clinico")({
  validateSearch: (search: Record<string, unknown>): BuscaAssistente => {
    const modulo = categorias.find((categoria) => categoria === search["modulo"]);
    const regiao = regioes.find((regiao) => regiao === search["regiao"]);
    const topico = search["topico"];
    return {
      ...(modulo ? { modulo } : {}),
      ...(regiao ? { regiao } : {}),
      ...(typeof topico === "string" ? { topico: topico.slice(0, 150) } : {}),
    };
  },
  component: Assistente,
});

const modulos = {
  Protocolos: { icon: BookOpen, descricao: "Consulte fichas por região, condição e fase do atendimento." },
  "Conduta clínica": { icon: Stethoscope, descricao: "Organize objetivos, intervenções e reavaliação." },
  "Guias rápidos": { icon: ListChecks, descricao: "Encontre pontos de atenção e critérios de encaminhamento." },
  "Decisão clínica": { icon: ClipboardCheck, descricao: "Consulte fichas para estruturar o raciocínio clínico." },
  Exercícios: { icon: Activity, descricao: "Explore a biblioteca para planejamento de exercícios." },
  "Testes especiais": { icon: ClipboardList, descricao: "Localize testes por região, com indicações e limitações." },
  "Escalas clínicas": { icon: FileText, descricao: "Consulte instrumentos e acesse a calculadora NDI." },
  "Materiais para pacientes": { icon: FileHeart, descricao: "Prepare orientações para uso após revisão profissional." },
};

const topicos = categorias.flatMap((modulo) =>
  Object.entries(inventario[modulo] ?? {}).flatMap(([regiao, titulos]) =>
    titulos.map((topico) => ({
      modulo,
      regiao,
      topico,
      texto: normalizarBusca(`${topico} ${regiao} ${modulo}`),
    })),
  ),
);

const regioesProtocolos = regioes.filter((regiao) => inventario["Protocolos"]?.[regiao]?.length);

function Assistente() {
  const me = useMe();
  const { modulo, regiao, topico } = Route.useSearch();

  if (!me.isClinico) return <Card>Acesso reservado à equipe clínica.</Card>;

  if (modulo) {
    return (
      <>
        <Button asChild variant="ghost" className="mb-3">
          <Link to="/assistente-clinico" search={{}}>
            <ArrowLeft aria-hidden="true" /> Assistente clínico
          </Link>
        </Button>
        <PageHeader title={modulo} subtitle={modulos[modulo].descricao} />
        <BibliotecaClinica
          key={JSON.stringify([modulo, regiao, topico])}
          categoria={modulo}
          regiaoInicial={regiao ?? ""}
          topicoInicial={topico ?? ""}
        />
      </>
    );
  }

  return <InicioAssistente />;
}

function InicioAssistente() {
  const [busca, setBusca] = useState("");
  const termos = normalizarBusca(busca.trim()).split(/\s+/).filter(Boolean);
  const resultados = termos.length
    ? topicos.filter(({ texto }) => termos.every((termo) => texto.includes(termo)))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Assistente clínico" subtitle="Biblioteca clínica e ferramentas de atendimento." />

      <Card>
        <Field label="Pesquisar todo o catálogo clínico">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" className="pl-9" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Ex.: ombro" />
          </div>
        </Field>
        {termos.length > 0 && (
          <div className="mt-4 space-y-2">
            <p role="status" className="text-sm text-muted-foreground">
              {resultados.length} {resultados.length === 1 ? "tópico encontrado" : "tópicos encontrados"}
              {resultados.length > 12 && " · exibindo os 12 primeiros"}
            </p>
            {resultados.length === 0 ? (
              <Empty>Nenhum tópico corresponde à busca.</Empty>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {resultados.slice(0, 12).map(({ modulo, regiao, topico }) => (
                  <li key={JSON.stringify([modulo, regiao, topico])}>
                    <Link
                      to="/assistente-clinico"
                      search={{ modulo, regiao, topico }}
                      className="flex h-full items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-ring"
                    >
                      <span>
                        <span className="block text-sm font-semibold">{topico}</span>
                        <span className="text-xs text-muted-foreground">{modulo} · {regiao}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <section aria-labelledby="modulos-clinicos">
        <h2 id="modulos-clinicos" className="mb-3 font-semibold">Biblioteca clínica</h2>
        <ul className="grid auto-rows-fr gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
          {categorias.map((modulo) => {
            const { icon: Icon, descricao } = modulos[modulo];
            return (
              <li key={modulo}>
                <Link
                  to="/assistente-clinico"
                  search={{ modulo }}
                  className="card-elegant flex h-full flex-col gap-3 p-4 transition-colors hover:border-primary/40 focus-visible:outline-ring"
                >
                  <span className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4 text-primary" />
                  </span>
                  <span className="space-y-1">
                    <span className="block text-sm font-semibold">{modulo}</span>
                    <span className="block text-xs leading-relaxed text-muted-foreground sm:text-sm">{descricao}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <Card>
        <h2 className="flex items-center gap-2 font-semibold">
          <MapPin aria-hidden="true" className="size-4 text-primary" /> Protocolos por região
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {regioesProtocolos.map((regiao) => (
            <li key={regiao}>
              <Button asChild variant="outline" size="sm">
                <Link to="/assistente-clinico" search={{ modulo: "Protocolos", regiao }}>{regiao}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      <ReferenciasClinicas />

      <Card>
        <h2 className="flex items-center gap-2 font-semibold">
          <Users aria-hidden="true" className="size-4 text-primary" /> Atendimento individual
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to="/pacientes">Pacientes e prontuários</Link></Button>
          <Button asChild variant="outline"><Link to="/pacientes" search={{ aba: "avaliacoes" }}>Anamnese</Link></Button>
          <Button asChild variant="outline"><Link to="/pacientes" search={{ aba: "evolucoes" }}>Evoluções</Link></Button>
          <Button asChild variant="outline"><Link to="/pacientes" search={{ aba: "documentos" }}>Termos e documentos</Link></Button>
          <Button asChild variant="outline"><Link to="/avaliacoes">Fichas de avaliação</Link></Button>
          <Button asChild variant="outline"><Link to="/agenda">Agenda</Link></Button>
        </div>
      </Card>
    </div>
  );
}
