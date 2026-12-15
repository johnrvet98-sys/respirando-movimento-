import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Activity, ArrowLeft, ArrowRight, ClipboardCheck, Dumbbell, FilePlus2, History, ListChecks, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { Card, Field, NativeSelect, Empty, Pill, Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { painelClinicoValido, rotulosPaineisClinicos, type PainelClinico } from "@/lib/navegacao-paciente";
import { unwrap } from "@/lib/queries";
import { inventario, normalizarBusca, pontuarNDI } from "@/lib/assistente-clinico";
import { conteudos } from "@/lib/assistente-conteudos";
import { AcompanhamentoFuncional } from "@/components/AcompanhamentoFuncional";
import { PrescricaoExercicios } from "@/components/PrescricaoExercicios";
import { DecisaoClinica } from "@/components/DecisaoClinica";
import { MapaCorporal } from "@/components/MapaCorporal";
import { MedidasClinicas } from "@/components/MedidasClinicas";
import { ExportarRegistro } from "@/components/ExportarRegistro";
import { RevisaoFichaClinica, VersionamentoFichaClinica } from "@/components/RevisaoFichaClinica";
import { DemonstracaoClinicaRascunho } from "@/components/DemonstracaoClinicaRascunho";
import { CamposClinicosFicha } from "@/components/CamposClinicosFicha";
import { TestesEspeciaisPaciente } from "@/components/TestesEspeciaisPaciente";
import { EditorPergunta } from "@/components/avaliacao/EditorPergunta";
import { FormRenderer } from "@/components/avaliacao/FormRenderer";
import { novoId, TIPOS_CAMPO, type Campo, type Respostas } from "@/lib/avaliacao";
import { limparPergunta, problemaPergunta } from "@/lib/editor-pergunta";
import { chavePerguntasExercicio as chavePerguntas, lerPerguntasDaBiblioteca } from "@/lib/prescricao-exercicios";
import type { AssistenteBibliotecaRow, Json, PacienteRow } from "@/integrations/supabase/types";

export const categorias = ["Protocolos","Conduta clínica","Guias rápidos","Decisão clínica","Exercícios","Testes especiais","Escalas clínicas","Materiais para pacientes"] as const;
export type CategoriaClinica = (typeof categorias)[number];
export const regioes = ["Coluna","Ombro","Cotovelo","Punho e mão","Quadril","Joelho","Tornozelo e pé","Fraturas","Geral"];
const urlDaDemonstracao = "Referência da demonstração";
const creditoDaDemonstracao = "Crédito e licença da demonstração";
const categoriasComDemonstracao: readonly CategoriaClinica[] = [
  "Testes especiais", "Exercícios", "Materiais para pacientes",
];

function linkDaDemonstracao(endereco: unknown) {
  if (typeof endereco !== "string" || !endereco.trim()) return null;
  try {
    const url = new URL(endereco.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

const campos: Record<string,string[]> = {
  "Protocolos":["Patologia e indicação","Objetivos","Contraindicações","Fase aguda","Fase subaguda","Reabilitação","Retorno funcional","Critérios de progressão e alta"],
  "Conduta clínica":["Objetivo da sessão","Intervenções","Dosagem","Precauções","Reavaliação"],
  "Guias rápidos":["Contexto","Fazer","Evitar","Sinais de alerta","Encaminhamento"],
  "Decisão clínica":["Hipóteses","Dados de avaliação","Sinais de alerta","Alternativas","Justificativa"],
  "Exercícios":["Objetivo","Nível","Posição inicial","Execução","Séries","Repetições","Duração","Progressão","Precauções"],
  "Testes especiais":["Objetivo","Execução","Interpretação","Limitações","Contraindicações"],
  "Escalas clínicas":["Instrumento","Versão","Instruções","Pontuação","Interpretação","Licença"],
  "Materiais para pacientes":["Orientações","Cuidados","Exercícios domiciliares","Quando procurar ajuda"],
  "Mapa anatômico":["Região","Lateralidade","Localização","Sintomas","Intensidade","Observações"],
};
function Campos({ categoria, dados, setDados }: {categoria:string;dados:Record<string,string>;setDados:(d:Record<string,string>)=>void}) {
  return <div className="grid gap-3 sm:grid-cols-2">{(campos[categoria] ?? ["Observações"]).map(k=><Field key={k} label={k}><Textarea value={dados[k] ?? ""} onChange={e=>setDados({...dados,[k]:e.target.value})}/></Field>)}</div>;
}

function dadosDoRascunho(conteudo: Json, categoria: CategoriaClinica) {
  const dados = conteudo && typeof conteudo === "object" && !Array.isArray(conteudo) ? conteudo : {};
  if (categoria !== "Exercícios") return { dados: dados as Record<string, string> };
  const { [chavePerguntas]: _perguntas, ...campos } = dados;
  return {
    dados: campos as Record<string, string>,
    perguntas: lerPerguntasDaBiblioteca(conteudo),
  };
}

function resumoParaRevisao(ficha: AssistenteBibliotecaRow) {
  if (ficha.categoria !== "Exercícios") return ficha;
  const { dados, perguntas } = dadosDoRascunho(ficha.conteudo, ficha.categoria);
  if (!perguntas?.length) return ficha;
  const resumo = perguntas.map((pergunta) => [
    pergunta.rotulo,
    TIPOS_CAMPO.find((tipo) => tipo.value === pergunta.tipo)?.label,
    pergunta.opcoes?.join(", "),
    pergunta.obrigatorio && "Resposta obrigatória",
    pergunta.observacao && "Observação opcional",
  ].filter(Boolean).join(" · ")).join("\n");
  return { ...ficha, conteudo: { ...dados, [chavePerguntas]: resumo } };
}

function PreviaPerguntasExercicio({ perguntas }: { perguntas: Campo[] }) {
  const [respostas, setRespostas] = useState<Respostas>({});
  return (
    <details className="rounded-lg border p-3" onKeyDown={(evento) => {
      if (evento.key === "Enter" && evento.target instanceof HTMLInputElement) evento.preventDefault();
    }}>
      <summary className="cursor-pointer text-sm font-semibold text-primary">Prévia das perguntas</summary>
      <p className="my-2 text-xs text-muted-foreground">As respostas da prévia são descartadas ao fechar o editor ou sair da página.</p>
      <FormRenderer secoes={[{ id: "exercicio", titulo: chavePerguntas, campos: perguntas.map(limparPergunta) }]} respostas={respostas} onChange={setRespostas} />
    </details>
  );
}

function PerguntasRascunhoExercicio({ perguntas, onChange }: { perguntas: Campo[]; onChange: (perguntas: Campo[]) => void }) {
  const [perguntaNovaId, setPerguntaNovaId] = useState<string>();
  const validas = perguntas.filter((pergunta) => !problemaPergunta(pergunta));
  return (
    <fieldset className="min-w-0 space-y-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">{chavePerguntas}</legend>
      {perguntas.map((pergunta, indice) => (
        <fieldset key={pergunta.id} aria-label={`Pergunta ${indice + 1}`} className="min-w-0 space-y-2 rounded-lg border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">Pergunta {indice + 1}</span>
            <Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label={`Remover pergunta ${indice + 1}`} onClick={() => onChange(perguntas.filter((item) => item.id !== pergunta.id))}>
              <Trash2 />
            </Button>
          </div>
          <EditorPergunta pergunta={pergunta} focarEnunciado={pergunta.id === perguntaNovaId} onChange={(nova) => onChange(perguntas.map((item) => item.id === pergunta.id ? nova : item))} />
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => {
        const id = novoId();
        setPerguntaNovaId(id);
        onChange([...perguntas, { id, rotulo: "", tipo: "texto" }]);
      }}>
        <Plus /> Adicionar pergunta
      </Button>
      {validas.length > 0 && <PreviaPerguntasExercicio perguntas={validas} />}
    </fieldset>
  );
}

const fasesDoProtocolo = ["Fase aguda", "Fase subaguda", "Reabilitação", "Retorno funcional"] as const;
const resumoDoProtocolo = ["Objetivos", "Contraindicações", "Critérios de progressão e alta"] as const;
type TopicoCatalogo = { regiao: string; titulo: string };

export function BibliotecaClinica({
  categoria,
  regiaoInicial = "",
  topicoInicial = "",
}: {
  categoria: CategoriaClinica;
  regiaoInicial?: string;
  topicoInicial?: string;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const [filtroRegiao, setFiltroRegiao] = useState(regiaoInicial);
  const [busca, setBusca] = useState("");
  const [topico, setTopico] = useState<TopicoCatalogo | null>(
    topicoInicial && regiaoInicial && inventario[categoria]?.[regiaoInicial]?.includes(topicoInicial)
      ? { titulo: topicoInicial, regiao: regiaoInicial }
      : null,
  );
  const tituloDetalhe = useRef<HTMLHeadingElement>(null);
  const tituloCatalogo = useRef<HTMLHeadingElement>(null);
  const salvando = useRef(false);
  const [rascunho, setRascunho] = useState<EditorClinico | null>(null);
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ["assistente-biblioteca"],
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase.from("assistente_biblioteca").select("*").order("titulo")),
  });
  const termo = normalizarBusca(busca);
  const correspondeAoFiltro = (regiao: string, titulo: string, conteudo: unknown) => {
    if (filtroRegiao && regiao !== filtroRegiao) return false;
    if (normalizarBusca(titulo).includes(termo)) return true;
    if (categoria !== "Conduta clínica" || !conteudo || typeof conteudo !== "object") return false;
    return Object.values(conteudo).some((valor) =>
      typeof valor === "string" && normalizarBusca(valor).includes(termo),
    );
  };
  const lista = (q.data ?? []).filter(
    (ficha) => ficha.categoria === categoria && correspondeAoFiltro(ficha.regiao, ficha.titulo, ficha.conteudo),
  );
  const regioesDisponiveis = new Set([
    ...Object.keys(inventario[categoria] ?? {}),
    ...(q.data ?? []).filter((ficha) => ficha.categoria === categoria).map((ficha) => ficha.regiao),
    ...(filtroRegiao ? [filtroRegiao] : []),
  ]);
  const catalogo = Object.entries(inventario[categoria] ?? {}).flatMap(([regiao, nomes]) =>
    nomes.flatMap((titulo) => {
      const ficha = conteudos.find((ficha) =>
        ficha.categoria === categoria && ficha.regiao === regiao && ficha.titulo === titulo,
      );
      return correspondeAoFiltro(regiao, titulo, ficha?.campos) ? [{ regiao, titulo, ficha }] : [];
    }),
  );
  const rotuloBusca = categoria === "Protocolos" ? "Pesquisar patologia"
    : categoria === "Conduta clínica" ? "Pesquisar sintoma ou conduta" : "Pesquisar neste módulo";
  const fichaAberta = topico && conteudos.find((ficha) =>
    ficha.categoria === categoria && ficha.regiao === topico.regiao && ficha.titulo === topico.titulo,
  );

  useEffect(() => {
    if (topico) tituloDetalhe.current?.focus();
  }, [topico]);

  function voltarAoCatalogo() {
    setTopico(null);
    requestAnimationFrame(() => tituloCatalogo.current?.focus());
  }

  function editarTopico({ regiao, titulo }: TopicoCatalogo, ficha?: (typeof conteudos)[number]) {
    setRascunho({ regiao, titulo, referencia: ficha?.referencia ?? "", dados: { ...ficha?.campos } });
  }

  async function salvar() {
    if (!rascunho || salvando.current) return;
    const { id, regiao, titulo, referencia, dados, versaoEdicao } = rascunho;
    const perguntas = categoria === "Exercícios" ? rascunho.perguntas ?? [] : [];
    if (!titulo.trim() || !regiao || (!perguntas.length && !Object.values(dados).some((valor) => typeof valor === "string" && valor.trim()))) {
      toast.error(categoria === "Exercícios" ? "Informe o nome, a região e o conteúdo do exercício." : "Informe título, região e conteúdo.");
      return;
    }
    for (const [indice, pergunta] of perguntas.entries()) {
      const problema = problemaPergunta(pergunta);
      if (problema) {
        toast.error(`Pergunta ${indice + 1}. ${problema}`);
        return;
      }
    }

    const endereco = dados[urlDaDemonstracao]?.trim();
    const credito = dados[creditoDaDemonstracao]?.trim();
    if ((endereco || credito) && (!linkDaDemonstracao(endereco) || !credito)) {
      toast.error("Informe um link HTTPS válido e o crédito ou a licença da demonstração.");
      return;
    }

    salvando.current = true;
    setBusy(true);
    try {
      const conteudo = perguntas.length ? { ...dados, [chavePerguntas]: perguntas.map(limparPergunta) } : dados;
      const row = { categoria, regiao, titulo: titulo.trim(), conteudo, referencia: referencia.trim() };
      if (id) {
        if (versaoEdicao === undefined) {
          toast.error("Recarregue o aplicativo antes de editar a ficha.");
          return;
        }
        const { data, error } = await supabase.from("assistente_biblioteca").update(row)
          .eq("id", id).eq("estado", "rascunho").eq("versao_edicao", versaoEdicao).select("id").maybeSingle();
        if (error) throw error;
        if (!data) {
          toast.error("Esta ficha mudou. Feche o editor e consulte a versão atual.");
          await qc.invalidateQueries({ queryKey: ["assistente-biblioteca"] });
          return;
        }
      } else {
        const { error } = await supabase.from("assistente_biblioteca").insert(row);
        if (error) throw error;
      }
      setRascunho(null);
      await qc.cancelQueries({ queryKey: ["assistente-biblioteca"] });
      await qc.invalidateQueries({ queryKey: ["assistente-biblioteca"] });
      toast.success("Rascunho salvo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      salvando.current = false;
      setBusy(false);
    }
  }

  if (!me.isClinico) return null;

  return (
    <div className="space-y-4">
      {topico ? (
        <section aria-labelledby="titulo-topico-clinico" className="space-y-4">
          <Button variant="ghost" size="sm" onClick={voltarAoCatalogo}>
            <ArrowLeft aria-hidden="true" /> Voltar ao catálogo
          </Button>
          <div className="rounded-xl border bg-primary-soft/30 p-4 sm:p-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Pill className="bg-primary-soft text-primary">{topico.regiao}</Pill>
              <Pill className="bg-warning-soft text-warning">
                {fichaAberta ? "Rascunho editorial" : "Tópico sem ficha"}
              </Pill>
            </div>
            <h2 id="titulo-topico-clinico" ref={tituloDetalhe} tabIndex={-1} className="text-xl font-bold outline-none">
              {topico.titulo}
            </h2>
          </div>
          {fichaAberta && (
            <>
              <CamposFicha conteudo={fichaAberta.campos} categoria={categoria} />
              <DemonstracaoClinicaRascunho categoria={categoria} regiao={topico.regiao} titulo={topico.titulo} />
              <p className="break-words text-sm text-muted-foreground">Referência · {fichaAberta.referencia}</p>
            </>
          )}
          <Button variant="outline" disabled={busy} onClick={() => editarTopico(topico, fichaAberta || undefined)}>
            Abrir no editor de rascunhos
          </Button>
        </section>
      ) : (
        <>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Field label={rotuloBusca} className="w-full sm:max-w-sm">
                <div className="relative">
                  <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="search" className="pl-9" value={busca} onChange={(event) => setBusca(event.target.value)} />
                </div>
              </Field>
              <Button onClick={() => setRascunho({ regiao: filtroRegiao, titulo: "", referencia: "", dados: {} })}>
                Novo rascunho
              </Button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por região">
              {["", ...regioesDisponiveis].map((regiao) => (
                <Button key={regiao} variant={filtroRegiao === regiao ? "default" : "outline"} size="sm"
                  aria-pressed={filtroRegiao === regiao} onClick={() => setFiltroRegiao(regiao)}>
                  {regiao || "Todas as regiões"}
                </Button>
              ))}
            </div>
          </Card>
          <section aria-labelledby="catalogo-editorial" className="space-y-3">
            <div>
              <h2 id="catalogo-editorial" ref={tituloCatalogo} tabIndex={-1} className="font-semibold outline-none">Catálogo editorial</h2>
              <p className="mt-1 text-sm text-muted-foreground">As fichas do catálogo estão em revisão profissional.</p>
            </div>
            {catalogo.length === 0 ? (
              <Empty>Nenhum tópico para estes filtros.</Empty>
            ) : categoria === "Guias rápidos" ? (
              <div className="space-y-2">
                {catalogo.map((item) => (
                  <details key={JSON.stringify([item.regiao, item.titulo])} className="card-elegant">
                    <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
                      {item.titulo} <span className="font-normal text-muted-foreground">· {item.regiao}</span>
                    </summary>
                    <div className="space-y-3 border-t p-4">
                      {item.ficha && <CamposFicha conteudo={item.ficha.campos} categoria={categoria} />}
                      {item.ficha && <p className="break-words text-xs text-muted-foreground">Referência · {item.ficha.referencia}</p>}
                      <Button variant="outline" onClick={() => editarTopico(item, item.ficha)}>Abrir no editor de rascunhos</Button>
                    </div>
                  </details>
                ))}
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {catalogo.map(({ regiao, titulo, ficha }) => {
                  const campos = ficha?.campos;
                  const resumo = campos?.["Patologia e indicação"] || campos?.["Objetivo"] || campos?.["Objetivo da sessão"];
                  return (
                    <li key={JSON.stringify([regiao, titulo])}>
                      <button type="button" onClick={() => setTopico({ titulo, regiao })}
                        className="card-elegant flex h-full w-full flex-col items-start gap-2 p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/20 focus-visible:outline-2 focus-visible:outline-ring">
                        <span className="font-semibold">{titulo}</span>
                        <span className="flex flex-wrap gap-1">
                          <Pill className="bg-primary-soft text-primary">{regiao}</Pill>
                          {ficha && <Pill className="bg-muted text-muted-foreground">Rascunho</Pill>}
                        </span>
                        {resumo && <span className="line-clamp-2 text-sm text-muted-foreground">{resumo}</span>}
                        {categoria === "Protocolos" && campos && (
                          <span className="flex flex-wrap gap-1">
                            {fasesDoProtocolo.filter((fase) => campos[fase]?.trim()).map((fase) =>
                              <Pill key={fase} className="border text-muted-foreground">{fase}</Pill>,
                            )}
                          </span>
                        )}
                        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-primary">
                          Ver detalhes <ArrowRight aria-hidden="true" className="size-4" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {!topico && categoria === "Escalas clínicas" && <CalculadoraNDI />}

      {!topico && <section aria-labelledby="fichas-da-clinica" className="space-y-3">
        <h2 id="fichas-da-clinica" className="font-semibold">Fichas da clínica</h2>
        {q.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar as fichas da clínica.</p>
            <Button type="button" variant="outline" size="sm" disabled={q.isFetching} onClick={() => void q.refetch()}>
              Recarregar fichas
            </Button>
          </div>
        )
          : q.isLoading ? <p role="status">Carregando…</p>
          : lista.length === 0 ? <Empty>Nenhuma ficha da clínica para estes filtros.</Empty>
          : lista.map((item) => (
            <details key={item.id} className="card-elegant">
              <summary className="cursor-pointer break-words rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
                {item.titulo}
                <Pill className="ml-2 bg-muted text-muted-foreground">{item.estado} · {item.regiao}</Pill>
              </summary>
              <div className="space-y-3 border-t p-4">
                <CamposFicha conteudo={item.conteudo} categoria={categoria} />
                <p className="break-words text-xs text-muted-foreground">Referência · {item.referencia || "Não informada"}</p>
                {item.estado === "rascunho" && (
                  <div className="flex flex-wrap gap-2">
                    {(me.isAdmin || item.created_by === me.userId) && (
                      <Button variant="outline" onClick={() => setRascunho({
                        id: item.id,
                        versaoEdicao: item.versao_edicao,
                        regiao: item.regiao,
                        titulo: item.titulo,
                        referencia: item.referencia,
                        ...dadosDoRascunho(item.conteudo, categoria),
                      })}>
                        Editar rascunho
                      </Button>
                    )}
                    <RevisaoFichaClinica ficha={resumoParaRevisao(item)} />
                  </div>
                )}
                <VersionamentoFichaClinica
                  ficha={item}
                  possuiSucessora={(q.data ?? []).some((ficha) => ficha.versao_anterior_id === item.id)}
                />
              </div>
            </details>
          ))}
      </section>}

      <Modal open={!!rascunho} onClose={() => { if (!busy) setRascunho(null); }} title={rascunho?.id ? "Editar rascunho" : "Novo rascunho"} wide>
        {rascunho && (
          <form noValidate={categoria === "Exercícios"} className="space-y-3" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
            <fieldset disabled={busy} className="space-y-3">
              <Field label="Região">
                <NativeSelect required value={rascunho.regiao} onChange={(event) => setRascunho({ ...rascunho, regiao: event.target.value })}>
                  <option value="">Selecione a região</option>
                  {rascunho.regiao && !regioes.includes(rascunho.regiao) && <option>{rascunho.regiao}</option>}
                  {regioes.map((regiao) => <option key={regiao}>{regiao}</option>)}
                </NativeSelect>
              </Field>
              <Field label={categoria === "Exercícios" ? "Nome do exercício" : "Título"}>
                <Input required value={rascunho.titulo} onChange={(event) => setRascunho({ ...rascunho, titulo: event.target.value })} />
              </Field>
              <Campos categoria={categoria} dados={rascunho.dados} setDados={(dados) => setRascunho({ ...rascunho, dados })} />
              {categoria === "Exercícios" && (
                <PerguntasRascunhoExercicio perguntas={rascunho.perguntas ?? []} onChange={(perguntas) => setRascunho({ ...rascunho, perguntas })} />
              )}
              {categoriasComDemonstracao.includes(categoria) && (
                <fieldset className="space-y-3 rounded-lg border p-3">
                  <legend className="px-1 text-sm font-semibold">Demonstração (opcional)</legend>
                  <Field label="Link HTTPS da imagem, vídeo ou animação">
                    <Input type="url" value={rascunho.dados[urlDaDemonstracao] ?? ""} onChange={(event) =>
                      setRascunho({ ...rascunho, dados: { ...rascunho.dados, [urlDaDemonstracao]: event.target.value } })
                    } />
                  </Field>
                  <Field label="Crédito e licença">
                    <Input value={rascunho.dados[creditoDaDemonstracao] ?? ""} onChange={(event) =>
                      setRascunho({ ...rascunho, dados: { ...rascunho.dados, [creditoDaDemonstracao]: event.target.value } })
                    } />
                  </Field>
                </fieldset>
              )}
              <Field label="Referência e licença">
                <Textarea value={rascunho.referencia} onChange={(event) => setRascunho({ ...rascunho, referencia: event.target.value })} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">Salvar rascunho</Button>
                <Button type="button" variant="outline" onClick={() => setRascunho(null)}>Cancelar</Button>
              </div>
            </fieldset>
          </form>
        )}
      </Modal>

    </div>
  );
}

type EditorClinico = {
  id?: string;
  versaoEdicao?: number;
  regiao: string;
  titulo: string;
  referencia: string;
  dados: Record<string, string>;
  perguntas?: Campo[];
};

function CamposFicha({ conteudo, categoria }: { conteudo: Json; categoria?: string }) {
  if (!conteudo || typeof conteudo !== "object" || Array.isArray(conteudo)) return null;
  const perguntas = categoria === "Exercícios" ? dadosDoRascunho(conteudo, categoria).perguntas ?? [] : [];
  const demonstracao = linkDaDemonstracao(conteudo?.[urlDaDemonstracao]);
  const credito = conteudo?.[creditoDaDemonstracao];
  const camposVisiveis = Object.fromEntries(Object.entries(conteudo).filter((entrada): entrada is [string, string] => {
    const [campo, valor] = entrada;
    return campo !== urlDaDemonstracao && campo !== creditoDaDemonstracao && typeof valor === "string";
  }));
  return (
    <>
      {categoria === "Protocolos" ? (
        <ProtocoloPorFases conteudo={camposVisiveis} />
      ) : (
        <CamposClinicosFicha conteudo={camposVisiveis} {...(categoria ? { categoria } : {})} />
      )}
      {perguntas.length > 0 && <PreviaPerguntasExercicio perguntas={perguntas} />}
      {demonstracao && typeof credito === "string" && credito.trim() && (
        <div className="my-3 rounded-lg border p-3 text-sm">
          <a href={demonstracao} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
            Abrir demonstração
          </a>
          <p className="mt-1 text-xs text-muted-foreground">{credito}</p>
        </div>
      )}
    </>
  );
}

function ProtocoloPorFases({ conteudo }: { conteudo: Record<string, string> }) {
  const fases = fasesDoProtocolo.filter((fase) => conteudo[fase]?.trim());
  const demais = Object.fromEntries(Object.entries(conteudo).filter(([campo]) =>
    !resumoDoProtocolo.some((item) => item === campo)
    && !fasesDoProtocolo.some((item) => item === campo),
  ));
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 lg:grid-cols-3">
        {resumoDoProtocolo.map((campo) => (
          <div key={campo} className={`card-elegant border-t-2 p-4 ${campo === "Contraindicações" ? "border-t-warning/60" : "border-t-primary/40"}`}>
            <dt className={`mb-2 text-sm font-semibold ${campo === "Contraindicações" ? "text-warning" : "text-primary"}`}>{campo}</dt>
            <dd className="break-words whitespace-pre-wrap text-sm">{conteudo[campo] || "Sem registro"}</dd>
          </div>
        ))}
      </dl>
      {fases.length > 0 && (
        <Tabs key={fases.join("|")} defaultValue={fases[0] ?? fasesDoProtocolo[0]}>
          <TabsList aria-label="Fases do protocolo" className="gap-1">
            {fases.map((fase) => <TabsTrigger key={fase} value={fase}>{fase}</TabsTrigger>)}
          </TabsList>
          {fases.map((fase) => (
            <TabsContent key={fase} value={fase}>
              <Card className="space-y-2">
                <h3 className="font-semibold">{fase}</h3>
                <p className="break-words whitespace-pre-wrap text-sm">{conteudo[fase]}</p>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      )}
      <CamposClinicosFicha conteudo={demais} />
    </div>
  );
}

const paineisClinicos = [
  { id: "mapa", titulo: rotulosPaineisClinicos.mapa, descricao: "Marque regiões e registre sintomas.", Icon: MapPin },
  { id: "medidas", titulo: rotulosPaineisClinicos.medidas, descricao: "Registre resultados e acompanhe a evolução.", Icon: Activity },
  { id: "testes", titulo: rotulosPaineisClinicos.testes, descricao: "Registre testes e achados da avaliação.", Icon: ListChecks },
  { id: "decisao", titulo: rotulosPaineisClinicos.decisao, descricao: "Documente a avaliação e o plano de atendimento.", Icon: ClipboardCheck },
  { id: "exercicios", titulo: rotulosPaineisClinicos.exercicios, descricao: "Monte um plano individual para o paciente.", Icon: Dumbbell },
  { id: "acompanhamento", titulo: rotulosPaineisClinicos.acompanhamento, descricao: "Acompanhe metas, reavaliações e exercícios entre sessões.", Icon: ClipboardCheck },
  { id: "registro", titulo: rotulosPaineisClinicos.registro, descricao: "Registre achados, condutas e orientações.", Icon: FilePlus2 },
  { id: "historico", titulo: rotulosPaineisClinicos.historico, descricao: "Consulte e exporte os registros do assistente.", Icon: History },
] as const;

export function RegistrosAssistente({ paciente, painel, onPainelChange }: {
  paciente: PacienteRow;
  painel: PainelClinico;
  onPainelChange: (painel: PainelClinico) => void;
}) {
  const me = useMe();
  const [visitados, setVisitados] = useState<ReadonlySet<PainelClinico>>(() => new Set([painel]));
  const pacienteId = paciente.id;

  useEffect(() => {
    setVisitados((atuais) => atuais.has(painel) ? atuais : new Set([...atuais, painel]));
  }, [painel]);

  if (!me.isClinico) return null;

  function selecionar(id: string) {
    const selecionado = painelClinicoValido(id);
    if (selecionado) onPainelChange(selecionado);
  }

  return (
    <Tabs value={painel} onValueChange={selecionar} activationMode="manual" className="space-y-4">
      <TabsList
        aria-label="Ferramentas do Assistente Clínico deste paciente"
        className="grid w-full auto-rows-fr grid-cols-1 items-stretch gap-3 bg-transparent p-0 min-[380px]:grid-cols-2 xl:grid-cols-3"
      >
        {paineisClinicos.map(({ id, titulo, descricao, Icon }) => (
          <TabsTrigger
            key={id}
            value={id}
            className="card-elegant group h-full min-w-0 justify-start gap-2 rounded-xl border px-3 py-3 text-left sm:gap-3 sm:px-4 whitespace-normal hover:border-primary/40 hover:bg-primary-soft/40 data-[state=active]:border-primary/60 data-[state=active]:bg-primary-soft data-[state=active]:shadow-none"
          >
            <span className="inline-flex size-8 shrink-0 items-center sm:size-10 justify-center rounded-lg bg-primary-soft text-primary group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{titulo}</span>
              <span className="sr-only font-normal text-muted-foreground sm:not-sr-only sm:mt-1 sm:block sm:text-xs">{descricao}</span>
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="mapa" forceMount className="data-[state=inactive]:hidden">
        {(painel === "mapa" || visitados.has("mapa")) && <MapaCorporal pacienteId={pacienteId} />}
      </TabsContent>
      <TabsContent value="medidas" forceMount className="data-[state=inactive]:hidden">
        {(painel === "medidas" || visitados.has("medidas")) && <MedidasClinicas pacienteId={pacienteId} pacienteNome={paciente.nome} />}
      </TabsContent>
      <TabsContent value="testes" forceMount className="data-[state=inactive]:hidden">
        {(painel === "testes" || visitados.has("testes")) && <TestesEspeciaisPaciente pacienteId={pacienteId} />}
      </TabsContent>
      <TabsContent value="decisao" forceMount className="data-[state=inactive]:hidden">
        {(painel === "decisao" || visitados.has("decisao")) && <DecisaoClinica pacienteId={pacienteId} />}
      </TabsContent>
      <TabsContent value="exercicios" forceMount className="data-[state=inactive]:hidden">
        {(painel === "exercicios" || visitados.has("exercicios")) && <PrescricaoExercicios pacienteId={pacienteId} paciente={paciente} />}
      </TabsContent>
      <TabsContent value="acompanhamento" forceMount className="data-[state=inactive]:hidden">
        {(painel === "acompanhamento" || visitados.has("acompanhamento")) && <AcompanhamentoFuncional pacienteId={pacienteId} />}
      </TabsContent>
      <TabsContent value="registro" forceMount className="data-[state=inactive]:hidden">
        {(painel === "registro" || visitados.has("registro")) && <RegistroComplementar pacienteId={pacienteId} />}
      </TabsContent>
      <TabsContent value="historico" forceMount className="data-[state=inactive]:hidden">
        {(painel === "historico" || visitados.has("historico")) && <HistoricoComplementar paciente={paciente} />}
      </TabsContent>
    </Tabs>
  );
}

function RegistroComplementar({ pacienteId }: { pacienteId: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const [categoria, setCategoria] = useState<string>("Protocolos");
  const [titulo, setTitulo] = useState("");
  const [dados, setDados] = useState<Record<string, string>>({});
  const [fichaId, setFichaId] = useState("");
  const [busy, setBusy] = useState(false);
  const chavesRevisadas: Record<string, string> = {
    "Materiais para pacientes": "materiais-validados",
    Protocolos: "protocolos-validados",
    "Conduta clínica": "condutas-validadas",
  };
  const usaFichaRevisada = !!chavesRevisadas[categoria];
  const fichas = useQuery({
    queryKey: [chavesRevisadas[categoria] ?? "fichas-revisadas-indisponiveis"],
    enabled: me.isClinico && usaFichaRevisada,
    queryFn: () => unwrap(supabase.from("assistente_biblioteca").select("*")
      .eq("categoria", categoria).eq("estado", "validado").order("titulo")),
  });

  async function salvar() {
    if (busy || !me.isClinico) return;
    if (fichaId && (fichas.isError || !fichas.data?.some((item) => item.id === fichaId))) {
      toast.error("Ficha revisada indisponível. Selecione novamente.");
      return;
    }
    if (!titulo.trim() || !Object.values(dados).some((valor) => valor.trim())) {
      toast.error("Preencha título e conteúdo.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: pacienteId,
        categoria,
        titulo: titulo.trim(),
        dados: fichaId ? { ...dados, "Identificador da ficha revisada": fichaId } : dados,
      });
      if (error) throw error;
      setTitulo("");
      setDados({});
      setFichaId("");
      await qc.invalidateQueries({ queryKey: ["assistente-registros", pacienteId] });
      toast.success("Registro salvo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Registro clínico complementar</h2>
      <p className="my-2 text-sm text-muted-foreground">
        Documente seus achados e complemente o prontuário. Registre correções em uma nova ficha.
      </p>
      <fieldset disabled={busy} className="space-y-3">
        <Field label="Categoria">
          <NativeSelect value={categoria} onChange={(event) => {
            setCategoria(event.target.value);
            setDados({});
            setTitulo("");
            setFichaId("");
          }}>
            {[...categorias.filter((item) => item !== "Guias rápidos"), "Mapa anatômico"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </NativeSelect>
        </Field>
        {usaFichaRevisada && (
          <>
            <Field label="Ficha revisada (opcional)">
              <NativeSelect
                disabled={fichas.isError || fichas.isLoading}
                value={fichaId}
                onChange={(event) => {
                  const id = event.target.value;
                  const ficha = fichas.data?.find((item) => item.id === id);
                  setFichaId(id);
                  setTitulo(ficha?.titulo ?? "");
                  setDados(ficha
                    ? Object.fromEntries((campos[categoria] ?? [])
                      .map((campo) => [campo, (ficha.conteudo as Record<string, string>)[campo] ?? ""]))
                    : {});
                }}
              >
                <option value="">Registro personalizado</option>
                {(fichas.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>{item.titulo} · {item.regiao}</option>
                ))}
              </NativeSelect>
            </Field>
            <p className="text-sm text-muted-foreground">
              Somente fichas aprovadas aparecem aqui. Revise e adapte o texto antes de registrar.
            </p>
            {fichas.isError && <p role="status" className="text-sm">Biblioteca indisponível.</p>}
          </>
        )}
        <Field label="Título"><Input value={titulo} onChange={(event) => setTitulo(event.target.value)} /></Field>
        <Campos categoria={categoria} dados={dados} setDados={setDados} />
        {categoria === "Conduta clínica" && (
          <Field label="Resposta observada do paciente">
            <Textarea value={dados["Resposta do paciente"] ?? ""} onChange={(event) =>
              setDados({ ...dados, "Resposta do paciente": event.target.value })
            } />
          </Field>
        )}
        <Button onClick={() => void salvar()}>{busy ? "Registrando…" : "Registrar no paciente"}</Button>
      </fieldset>
    </Card>
  );
}

function HistoricoComplementar({ paciente }: { paciente: PacienteRow }) {
  const me = useMe();
  const q = useQuery({
    queryKey: ["assistente-registros", paciente.id],
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase.from("assistente_registros").select("*")
      .eq("paciente_id", paciente.id).order("created_at", { ascending: false })),
  });

  function camposVisiveis(dados: unknown): Record<string, string> {
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return {};
    return Object.fromEntries(Object.entries(dados).filter(
      ([chave, valor]) => typeof valor === "string" && ![
        "Identificador da ficha revisada", "Identificador do protocolo", "material_entregue_id",
        urlDaDemonstracao, creditoDaDemonstracao,
      ].includes(chave),
    ));
  }

  return (
    <section className="space-y-3" aria-label="Histórico de registros complementares">
      <h2 className="font-semibold">Registros complementares</h2>
      {q.isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar os registros.</p>
          <Button type="button" variant="outline" size="sm" disabled={q.isFetching} onClick={() => void q.refetch()}>
            Recarregar registros
          </Button>
        </div>
      )
        : q.isLoading ? <p role="status">Carregando…</p>
        : !q.data?.length ? <Empty>Sem registros complementares.</Empty>
        : q.data.map((registro) => (
          <details key={registro.id} className="card-elegant">
            <summary className="cursor-pointer break-words rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
              {registro.titulo}
              <span className="ml-2 font-normal text-muted-foreground">
                · {registro.categoria} · {new Date(registro.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
              </span>
            </summary>
            <div className="border-t p-4">
              <CamposFicha conteudo={camposVisiveis(registro.dados)} />
              <ExportarRegistro registro={registro} paciente={paciente} />
            </div>
          </details>
        ))}
    </section>
  );
}

export function CalculadoraNDI() {
 const [respostas,setRespostas]=useState<(number|null)[]>(Array.from({length:10},()=>null));
 const resultado=pontuarNDI(respostas);
 return <Card><h2 className="font-semibold">NDI — cálculo de pontuação</h2><p className="my-2 text-sm text-muted-foreground">Transcreva os valores de uma versão autorizada do questionário Neck Disability Index. Esta ferramenta não contém o questionário nem interpreta o resultado. Exige as dez respostas completas.</p><div className="grid gap-3 sm:grid-cols-2">{respostas.map((v,i)=><Field key={i} label={"Item "+(i+1)}><NativeSelect value={v===null?"":String(v)} onChange={e=>setRespostas(prev=>prev.map((x,j)=>j===i?(e.target.value===""?null:Number(e.target.value)):x))}><option value="">Não informado</option>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</NativeSelect></Field>)}</div><p className="mt-4 font-semibold">{resultado?resultado.total+" / 50 · "+resultado.percentual+"%":"Preencha todos os itens para calcular."}</p><Button variant="outline" className="mt-3" onClick={()=>setRespostas(Array.from({length:10},()=>null))}>Limpar pontuação</Button></Card>;
}
