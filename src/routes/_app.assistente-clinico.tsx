import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Card, PageHeader, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe } from "@/lib/session";

export const Route = createFileRoute("/_app/assistente-clinico")({ component: Assistente });

const areas = [
  ["Protocolos", "Planejamento por patologia, fase, objetivos e critérios de progressão."],
  ["Conduta clínica", "Organização das intervenções por sessão."],
  ["Guias rápidos", "Consulta de precauções, sinais de alerta e encaminhamentos."],
  ["Decisão clínica", "Registro do raciocínio profissional e hipóteses."],
  ["Exercícios", "Planejamento de exercícios e parâmetros individualizados."],
  ["Testes especiais", "Registro de objetivo, técnica e interpretação."],
  ["Escalas clínicas", "Registro de instrumentos e resultados."],
  ["Materiais para pacientes", "Orientações individualizadas."],
  ["Redes sociais", "Planejamento de conteúdo educativo."],
  ["Mapa anatômico", "Localização de sintomas e lateralidade."],
] as const;
const regioes = ["Coluna", "Ombro", "Cotovelo", "Punho e mão", "Quadril", "Joelho", "Tornozelo e pé", "Fraturas"];
function Assistente() {
  const me = useMe();
  const [busca, setBusca] = useState("");
  const [regiao, setRegiao] = useState("");
  const [area, setArea] = useState<string>("");
  if (!me.isClinico) return <Card>Acesso reservado à equipe clínica.</Card>;
  const itens = areas.filter(([nome, descricao]) => (nome + " " + descricao).toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR")));
  return <div>
    <PageHeader title="Assistente clínico" subtitle="Área de apoio à fisioterapia integrada ao Respirando Movimento." />
    <Card className="mb-4">
      <p className="text-sm font-semibold">Módulo em desenvolvimento — não liberado para uso clínico.</p>
      <p className="mt-2 text-sm text-muted-foreground">As bibliotecas, instrumentos e integrações serão liberados somente após revisão clínica e testes. Nenhuma recomendação automática é gerada nesta versão.</p>
    </Card>
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      <Field label="Pesquisar módulo"><Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar ferramentas" /></Field>
      <Field label="Região de interesse"><NativeSelect value={regiao} onChange={e => setRegiao(e.target.value)}><option value="">Todas as regiões</option>{regioes.map(r => <option key={r}>{r}</option>)}</NativeSelect></Field>
    </div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{itens.map(([nome, descricao]) => <Card key={nome}><h2 className="font-semibold">{nome}</h2><p className="mt-2 text-sm text-muted-foreground">{descricao}</p><Button className="mt-4" variant="outline" onClick={() => setArea(nome)}>Ver escopo</Button></Card>)}</div>
    {itens.length === 0 && <p className="text-sm text-muted-foreground">Nenhum módulo encontrado.</p>}
    {area && <Card className="mt-4"><h2 className="font-semibold">{area}{regiao ? " · " + regiao : ""}</h2><p className="mt-2 text-sm text-muted-foreground">Biblioteca e integração pendentes de implementação e validação.</p><Button variant="ghost" className="mt-2" onClick={() => setArea("")}>Fechar</Button></Card>}
    <Card className="mt-4"><h2 className="font-semibold">Ferramentas existentes</h2><div className="mt-3 flex flex-wrap gap-3"><Link className="text-primary underline" to="/pacientes">Pacientes e prontuários</Link><Link className="text-primary underline" to="/avaliacoes">Fichas de avaliação</Link><Link className="text-primary underline" to="/agenda">Agenda</Link></div></Card>
  </div>;
}
