import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Dumbbell, Plus } from "lucide-react";
import { toast } from "sonner";
import { EditorPergunta } from "@/components/avaliacao/EditorPergunta";
import { AvaliacaoLeitura, FormRenderer } from "@/components/avaliacao/FormRenderer";
import { ControlePortalExercicios } from "@/components/PortalExerciciosClinica";
import { ExportarRegistro } from "@/components/ExportarRegistro";
import { Card, Empty, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { AssistenteRegistroRow, Json, PacienteRow } from "@/integrations/supabase/types";
import { observacaoId, type Campo } from "@/lib/avaliacao";
import { limparPergunta, problemaPergunta } from "@/lib/editor-pergunta";
import { normalizarBusca } from "@/lib/assistente-clinico";
import { fmtDateTime } from "@/lib/format";
import { dadosPrescricao, lerPerguntasDaBiblioteca, lerPrescricao, secoesDoExercicio, validarPlano, type ExercicioPrescrito } from "@/lib/prescricao-exercicios";
import { useMe } from "@/lib/session";
import { unwrap } from "@/lib/queries";
import { cn } from "@/lib/utils";

const parametros = [
  ["series", "Séries"],
  ["repeticoes", "Repetições"],
  ["duracao", "Duração"],
  ["frequencia", "Frequência"],
  ["carga", "Carga"],
  ["intervalo", "Intervalo"],
] as const;

const ajustes = [
  ["progressao", "Progressão"],
  ["regressao", "Regressão"],
  ["orientacoes", "Orientações individualizadas e precauções"],
] as const;

const tituloPadrao = "Plano de exercícios";

function campoFicha(conteudo: Json, nome: string) {
  if (!conteudo || typeof conteudo !== "object" || Array.isArray(conteudo)) return "";
  const valor = conteudo[nome];
  return typeof valor === "string" ? valor.trim() : "";
}

function PerguntasExercicio({ item, indice, onChange }: {
  item: ExercicioPrescrito;
  indice: number;
  onChange: (dados: Partial<ExercicioPrescrito>) => void;
}) {
  const [focoPergunta, setFocoPergunta] = useState<string | null>(null);
  const perguntas = item.perguntas ?? [];
  const respostas = item.respostas ?? {};
  const completas = perguntas.filter((pergunta) => problemaPergunta(pergunta) === null).map(limparPergunta);

  function adicionar() {
    const pergunta: Campo = { id: crypto.randomUUID(), rotulo: "", tipo: "texto" };
    onChange({ perguntas: [...perguntas, pergunta] });
    setFocoPergunta(pergunta.id);
  }

  function editar(original: Campo, editada: Campo) {
    const atualizadas = { ...respostas };
    if (original.tipo !== editada.tipo) delete atualizadas[original.id];
    if (!editada.observacao) delete atualizadas[observacaoId(original.id)];
    onChange({
      perguntas: perguntas.map((pergunta) => pergunta.id === original.id ? editada : pergunta),
      respostas: atualizadas,
    });
  }

  function remover(id: string) {
    const restantes = { ...respostas };
    delete restantes[id];
    delete restantes[observacaoId(id)];
    onChange({ perguntas: perguntas.filter((pergunta) => pergunta.id !== id), respostas: restantes });
  }

  return (
    <section className="space-y-3 rounded-lg border p-3" aria-label={`Perguntas do exercício ${indice + 1}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Perguntas do exercício</h4>
        <Button type="button" size="sm" variant="outline" onClick={adicionar}>
          <Plus aria-hidden="true" /> Adicionar pergunta
        </Button>
      </div>
      {perguntas.map((pergunta, ordem) => (
        <div key={pergunta.id} className="space-y-3 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-sm font-medium">Pergunta {ordem + 1}</h5>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remover pergunta ${ordem + 1}`} onClick={() => remover(pergunta.id)}>
              Remover
            </Button>
          </div>
          <EditorPergunta
            pergunta={pergunta}
            onChange={(editada) => editar(pergunta, editada)}
            focarEnunciado={focoPergunta === pergunta.id}
          />
        </div>
      ))}
      {completas.length > 0 && (
        <details className="rounded-lg bg-muted/40 p-3">
          <summary className="cursor-pointer text-sm font-semibold">Preencher respostas internas</summary>
          <p className="mt-2 text-sm text-muted-foreground">Você pode salvar as perguntas em branco. Ao registrar respostas, preencha as perguntas obrigatórias.</p>
          <div className="mt-3">
            <FormRenderer secoes={secoesDoExercicio(completas)} respostas={respostas} onChange={(valores) => onChange({ respostas: valores })} />
          </div>
        </details>
      )}
    </section>
  );
}

export function PrescricaoExercicios({ pacienteId, paciente }: { pacienteId: string; paciente?: PacienteRow }) {
  const me = useMe();
  const qc = useQueryClient();
  const editor = useRef<HTMLHeadingElement>(null);
  const salvando = useRef(false);
  const [titulo, setTitulo] = useState(tituloPadrao);
  const [itens, setItens] = useState<ExercicioPrescrito[]>([]);
  const [focoExercicio, setFocoExercicio] = useState<string | null>(null);
  const [origem, setOrigem] = useState<AssistenteRegistroRow | null>(null);
  const [escolha, setEscolha] = useState("");
  const [regiao, setRegiao] = useState("");
  const [nivel, setNivel] = useState("");
  const [busca, setBusca] = useState("");
  const [busy, setBusy] = useState(false);

  const biblioteca = useQuery({
    queryKey: ["exercicios-validados"],
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase
      .from("assistente_biblioteca")
      .select("*")
      .eq("categoria", "Exercícios")
      .eq("estado", "validado")
      .order("titulo")),
  });
  const historico = useQuery({
    queryKey: ["assistente-registros", pacienteId],
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase
      .from("assistente_registros")
      .select("*")
      .eq("paciente_id", pacienteId)
      .order("created_at", { ascending: false })),
  });
  const fichas = biblioteca.data ?? [];
  const regioes = [...new Set(fichas.map((ficha) => ficha.regiao))].sort();
  const niveis = [...new Set(fichas.map((ficha) => campoFicha(ficha.conteudo, "Nível")).filter(Boolean))].sort();
  const termo = normalizarBusca(busca.trim());
  const filtradas = fichas.filter((ficha) =>
    (!regiao || ficha.regiao === regiao) &&
    (!nivel || campoFicha(ficha.conteudo, "Nível") === nivel) &&
    (!termo || normalizarBusca(ficha.titulo).includes(termo) ||
      normalizarBusca(campoFicha(ficha.conteudo, "Objetivo")).includes(termo)),
  );
  const escolhida = filtradas.find((ficha) => ficha.id === escolha);
  const planoOriginal = origem ? lerPrescricao(origem.dados) : null;
  const planos = (historico.data ?? []).flatMap((registro) => {
    const plano = registro.categoria === "Exercícios" ? lerPrescricao(registro.dados) : null;
    return plano ? [{ registro, plano }] : [];
  });

  function adicionar(personalizado: boolean) {
    if (!personalizado && (!escolhida || biblioteca.isError)) return;
    const ficha = personalizado ? undefined : escolhida;
    const perguntas = ficha ? lerPerguntasDaBiblioteca(ficha.conteudo)
      .filter((pergunta) => !problemaPergunta(pergunta)).map(limparPergunta) : [];
    const id = crypto.randomUUID();
    setItens((atual) => [...atual, {
      id,
      bibliotecaId: ficha?.id ?? null,
      nome: ficha?.titulo ?? "",
      regiao: ficha?.regiao ?? "",
      series: "",
      repeticoes: "",
      duracao: "",
      frequencia: "",
      carga: "",
      orientacoes: ficha ? campoFicha(ficha.conteudo, "Execução") : "",
      ...(perguntas.length ? { perguntas } : {}),
    }]);
    if (personalizado) setFocoExercicio(id);
    setEscolha("");
  }

  function editar(id: string, valores: Partial<ExercicioPrescrito>) {
    setItens((atual) => atual.map((item) => item.id === id ? { ...item, ...valores } : item));
  }

  function iniciarVersao(registro: AssistenteRegistroRow, plano: NonNullable<ReturnType<typeof lerPrescricao>>) {
    if ((itens.length || origem || titulo !== tituloPadrao) && !window.confirm("Substituir o plano que está aberto no editor?")) return;
    setOrigem(registro);
    setTitulo(registro.titulo);
    setItens(plano.itens?.map((item) => ({ ...item })) ?? []);
    setFocoExercicio(null);
    editor.current?.focus();
  }

  function limparEditor() {
    setOrigem(null);
    setTitulo(tituloPadrao);
    setItens([]);
    setFocoExercicio(null);
  }

  async function salvar() {
    if (!me.isClinico || salvando.current) return;
    const erro = validarPlano(titulo, itens);
    if (erro) {
      toast.error(erro);
      return;
    }

    salvando.current = true;
    setBusy(true);
    try {
      const ids = [...new Set(itens.flatMap((item) => item.bibliotecaId ? [item.bibliotecaId] : []))];
      if (ids.length) {
        const revisadas = await unwrap(supabase.from("assistente_biblioteca")
          .select("id")
          .eq("categoria", "Exercícios")
          .eq("estado", "validado")
          .in("id", ids));
        if (revisadas.length !== ids.length) {
          toast.error("Retire os exercícios que já não estão disponíveis na biblioteca revisada.");
          await qc.invalidateQueries({ queryKey: ["exercicios-validados"] });
          return;
        }
      }

      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: pacienteId,
        categoria: "Exercícios",
        titulo: titulo.trim(),
        dados: dadosPrescricao(itens, origem?.id ?? null),
      });
      if (error) throw error;
      toast.success(origem ? "Nova versão registrada no prontuário." : "Plano registrado no prontuário.");
      limparEditor();
      const historicoAtual = { queryKey: ["assistente-registros", pacienteId] };
      await qc.cancelQueries(historicoAtual);
      await qc.invalidateQueries(historicoAtual);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o plano.");
    } finally {
      salvando.current = false;
      setBusy(false);
    }
  }

  if (!me.isClinico) return null;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h2 ref={editor} tabIndex={-1} className="font-semibold">Prescrição individual de exercícios</h2>
        {origem && (
          <div className="rounded-lg bg-primary/5 p-3 text-sm">
            <p>Nova versão de <strong>{origem.titulo}</strong> · {fmtDateTime(origem.created_at)}</p>
            {planoOriginal && !planoOriginal.itens && (
              <details className="mt-2">
                <summary className="cursor-pointer">Consultar plano anterior para preencher a nova versão</summary>
                <p className="mt-2 whitespace-pre-wrap">{planoOriginal.texto}</p>
              </details>
            )}
          </div>
        )}

        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
          <fieldset disabled={busy} className="space-y-4">
            <Field label="Título do plano">
              <Input value={titulo} onChange={(event) => setTitulo(event.target.value)} />
            </Field>

            <section aria-label="Biblioteca de exercícios revisados" className="space-y-4 rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Biblioteca de exercícios revisados</h3>
                <Button type="button" size="sm" variant="outline" onClick={() => adicionar(true)}>
                  <Plus aria-hidden="true" /> Exercício personalizado
                </Button>
              </div>

              {regioes.length > 0 && (
                <div role="group" aria-label="Filtrar por região" className="flex flex-wrap gap-2">
                  {["", ...regioes].map((opcao) => (
                    <Button
                      key={opcao}
                      type="button"
                      size="sm"
                      variant={regiao === opcao ? "secondary" : "outline"}
                      className={cn("h-auto min-h-8 whitespace-normal", regiao === opcao && "border border-primary/30 bg-primary/10 text-primary")}
                      aria-pressed={regiao === opcao}
                      onClick={() => { setRegiao(opcao); setEscolha(""); }}
                    >
                      {opcao || "Todas as regiões"}
                    </Button>
                  ))}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Buscar por título ou objetivo">
                  <Input
                    type="search"
                    value={busca}
                    onChange={(event) => { setBusca(event.target.value); setEscolha(""); }}
                    onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                  />
                </Field>
                <Field label="Nível">
                  <NativeSelect value={nivel} onChange={(event) => { setNivel(event.target.value); setEscolha(""); }}>
                    <option value="">Todos os níveis</option>
                    {niveis.map((opcao) => <option key={opcao}>{opcao}</option>)}
                  </NativeSelect>
                </Field>
              </div>

              {biblioteca.isLoading && <p role="status" className="text-sm text-muted-foreground">Carregando exercícios…</p>}
              {biblioteca.isError && (
                <div className="flex flex-wrap items-center gap-2">
                  <p role="alert" className="text-sm text-muted-foreground">Biblioteca indisponível.</p>
                  <Button type="button" variant="outline" size="sm" disabled={biblioteca.isFetching} onClick={() => void biblioteca.refetch()}>
                    Recarregar biblioteca
                  </Button>
                </div>
              )}
              {biblioteca.isSuccess && !filtradas.length && (
                <Empty>{fichas.length ? "Nenhum exercício para estes filtros." : "Nenhum exercício revisado disponível."}</Empty>
              )}
              {biblioteca.isSuccess && filtradas.length > 0 && (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {filtradas.map((ficha) => {
                    const selecionada = ficha.id === escolhida?.id;
                    const dificuldade = campoFicha(ficha.conteudo, "Nível");
                    const objetivo = campoFicha(ficha.conteudo, "Objetivo");
                    return (
                      <li key={ficha.id} className="min-w-0">
                        <button
                          type="button"
                          aria-pressed={selecionada}
                          className={cn(
                            "flex h-full w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                            "hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60",
                            selecionada && "border-primary/50 bg-primary/10",
                          )}
                          onClick={() => setEscolha(selecionada ? "" : ficha.id)}
                        >
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            {selecionada ? <Check className="size-4" aria-hidden="true" /> : <Dumbbell className="size-4" aria-hidden="true" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold break-words">{ficha.titulo}</span>
                            <span className="block text-xs text-muted-foreground">{[ficha.regiao, dificuldade].filter(Boolean).join(" · ")}</span>
                            {objetivo && <span className="mt-1 block text-sm break-words text-muted-foreground">{objetivo}</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {filtradas.length > 0 && biblioteca.isSuccess && (
                <Button type="button" disabled={!escolhida} onClick={() => adicionar(false)}>
                  <Plus aria-hidden="true" /> Adicionar ao plano
                </Button>
              )}
            </section>

            {itens.map((item, indice) => (
              <div key={item.id} className="space-y-3 rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="min-w-0 break-words font-semibold">{item.nome.trim() || `Exercício ${indice + 1}`}</h3>
                  <Button type="button" variant="ghost" onClick={() => setItens((atual) => atual.filter((outro) => outro.id !== item.id))}>Remover</Button>
                </div>
                {item.bibliotecaId && biblioteca.isSuccess && !fichas.some((ficha) => ficha.id === item.bibliotecaId) && (
                  <p role="alert" className="text-sm text-muted-foreground">Exercício indisponível na biblioteca revisada. Remova-o desta versão antes de salvar.</p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nome do exercício">
                    <Input autoFocus={focoExercicio === item.id} disabled={!!item.bibliotecaId} value={item.nome} onChange={(event) => editar(item.id, { nome: event.target.value })} />
                  </Field>
                  <Field label="Região trabalhada">
                    <Input placeholder="Ex.: Ombro direito" disabled={!!item.bibliotecaId} value={item.regiao} onChange={(event) => editar(item.id, { regiao: event.target.value })} />
                  </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {parametros.map(([campo, label]) => (
                    <Field key={campo} label={label}>
                      <Input value={item[campo] ?? ""} onChange={(event) => editar(item.id, { [campo]: event.target.value })} />
                    </Field>
                  ))}
                </div>
                {ajustes.map(([campo, label]) => (
                  <Field key={campo} label={label}>
                    <Textarea value={item[campo] ?? ""} onChange={(event) => editar(item.id, { [campo]: event.target.value })} />
                  </Field>
                ))}
                <PerguntasExercicio item={item} indice={indice} onChange={(dados) => editar(item.id, dados)} />
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !itens.length}>{busy ? "Salvando…" : origem ? "Salvar nova versão" : "Salvar plano no paciente"}</Button>
              {origem && <Button type="button" variant="ghost" onClick={limparEditor}>Cancelar nova versão</Button>}
            </div>
          </fieldset>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Histórico de prescrições</h2>
        {historico.isLoading ? <p role="status" className="text-sm text-muted-foreground">Carregando prescrições…</p>
          : historico.isError ? (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar as prescrições.</p>
              <Button type="button" variant="outline" size="sm" disabled={historico.isFetching} onClick={() => void historico.refetch()}>
                Recarregar prescrições
              </Button>
            </div>
          )
          : !planos.length ? <Empty>Nenhuma prescrição registrada.</Empty>
          : planos.map(({ registro, plano }) => {
            const anterior = planos.find((item) => item.registro.id === plano.versaoAnteriorId);
            return (
              <details key={registro.id} className="rounded-lg border">
                <summary className="cursor-pointer break-words p-3 text-sm font-semibold">
                  {registro.titulo} <span className="font-normal text-muted-foreground">· {fmtDateTime(registro.created_at)}</span>
                </summary>
                <div className="space-y-3 border-t p-3 text-sm">
                  {anterior && <p className="text-muted-foreground">Versão baseada no registro de {fmtDateTime(anterior.registro.created_at)}.</p>}
                  <p className="break-words whitespace-pre-wrap">{plano.texto}</p>
                  {plano.itens?.map((item) => item.perguntas?.length ? (
                    <div key={item.id} className="rounded-lg border p-3">
                      <h3 className="mb-2 break-words font-medium">{item.nome}</h3>
                      <AvaliacaoLeitura secoes={secoesDoExercicio(item.perguntas)} respostas={item.respostas ?? {}} />
                    </div>
                  ) : null)}
                  <Button type="button" variant="outline" disabled={busy} onClick={() => iniciarVersao(registro, plano)}>Criar nova versão</Button>
                  {!!plano.itens?.length && <ControlePortalExercicios pacienteId={pacienteId} planoId={registro.id} />}
                  {paciente && <ExportarRegistro registro={registro} paciente={paciente} />}
                </div>
              </details>
            );
          })}
      </Card>
    </div>
  );
}
