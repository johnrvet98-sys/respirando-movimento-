import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExportarRegistro } from "@/components/ExportarRegistro";
import { Card, Empty, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { AssistenteRegistroRow, Json, PacienteRow } from "@/integrations/supabase/types";
import { normalizarBusca } from "@/lib/assistente-clinico";
import { fmtDateTime } from "@/lib/format";
import { dadosPrescricao, lerPrescricao, validarPlano, type ExercicioPrescrito } from "@/lib/prescricao-exercicios";
import { useMe } from "@/lib/session";
import { unwrap } from "@/lib/queries";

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

export function PrescricaoExercicios({ pacienteId, paciente }: { pacienteId: string; paciente?: PacienteRow }) {
  const me = useMe();
  const qc = useQueryClient();
  const editor = useRef<HTMLHeadingElement>(null);
  const salvando = useRef(false);
  const [titulo, setTitulo] = useState(tituloPadrao);
  const [itens, setItens] = useState<ExercicioPrescrito[]>([]);
  const [origem, setOrigem] = useState<AssistenteRegistroRow | null>(null);
  const [escolha, setEscolha] = useState("");
  const [regiao, setRegiao] = useState("");
  const [nivel, setNivel] = useState("");
  const [objetivo, setObjetivo] = useState("");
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
  const termo = normalizarBusca(objetivo);
  const filtradas = fichas.filter((ficha) =>
    (!regiao || ficha.regiao === regiao) &&
    (!nivel || campoFicha(ficha.conteudo, "Nível") === nivel) &&
    (!termo || normalizarBusca(campoFicha(ficha.conteudo, "Objetivo")).includes(termo)),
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
    setItens((atual) => [...atual, {
      id: crypto.randomUUID(),
      bibliotecaId: ficha?.id ?? null,
      nome: ficha?.titulo ?? "",
      regiao: ficha?.regiao ?? "",
      series: "",
      repeticoes: "",
      duracao: "",
      frequencia: "",
      carga: "",
      orientacoes: ficha ? campoFicha(ficha.conteudo, "Execução") : "",
    }]);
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
    editor.current?.focus();
  }

  function limparEditor() {
    setOrigem(null);
    setTitulo(tituloPadrao);
    setItens([]);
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
      await qc.invalidateQueries({ queryKey: ["assistente-registros", pacienteId] });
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

            <div className="space-y-3 rounded-xl border p-4">
              <h3 className="text-sm font-semibold">Biblioteca de exercícios revisados</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Região">
                  <NativeSelect value={regiao} onChange={(event) => { setRegiao(event.target.value); setEscolha(""); }}>
                    <option value="">Todas</option>
                    {regioes.map((opcao) => <option key={opcao}>{opcao}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Nível">
                  <NativeSelect value={nivel} onChange={(event) => { setNivel(event.target.value); setEscolha(""); }}>
                    <option value="">Todos</option>
                    {niveis.map((opcao) => <option key={opcao}>{opcao}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Pesquisar por objetivo">
                  <Input type="search" value={objetivo} onChange={(event) => { setObjetivo(event.target.value); setEscolha(""); }} />
                </Field>
              </div>
              <Field label="Exercício revisado">
                <NativeSelect disabled={biblioteca.isError || biblioteca.isLoading} value={escolhida?.id ?? ""} onChange={(event) => setEscolha(event.target.value)}>
                  <option value="">Selecione</option>
                  {filtradas.map((ficha) => <option key={ficha.id} value={ficha.id}>{ficha.titulo}</option>)}
                </NativeSelect>
              </Field>
              {biblioteca.isError && <p role="alert" className="text-sm text-muted-foreground">Biblioteca indisponível.</p>}
              {biblioteca.isSuccess && !filtradas.length && (
                <p className="text-sm text-muted-foreground">{fichas.length ? "Nenhum exercício para estes filtros." : "Nenhum exercício revisado disponível."}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={!escolhida || biblioteca.isError} onClick={() => adicionar(false)}>Adicionar da biblioteca</Button>
                <Button type="button" variant="outline" onClick={() => adicionar(true)}>Exercício personalizado</Button>
              </div>
            </div>

            {itens.map((item, indice) => (
              <div key={item.id} className="space-y-3 rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Exercício {indice + 1}</h3>
                  <Button type="button" variant="ghost" onClick={() => setItens((atual) => atual.filter((outro) => outro.id !== item.id))}>Remover</Button>
                </div>
                {item.bibliotecaId && biblioteca.isSuccess && !fichas.some((ficha) => ficha.id === item.bibliotecaId) && (
                  <p role="alert" className="text-sm text-muted-foreground">Exercício indisponível na biblioteca revisada. Remova-o desta versão antes de salvar.</p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nome">
                    <Input disabled={!!item.bibliotecaId} value={item.nome} onChange={(event) => editar(item.id, { nome: event.target.value })} />
                  </Field>
                  <Field label="Região">
                    <Input disabled={!!item.bibliotecaId} value={item.regiao} onChange={(event) => editar(item.id, { regiao: event.target.value })} />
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
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !itens.length}>{origem ? "Salvar nova versão" : "Salvar plano no paciente"}</Button>
              {origem && <Button type="button" variant="ghost" onClick={limparEditor}>Cancelar nova versão</Button>}
            </div>
          </fieldset>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">Histórico de prescrições</h2>
        {historico.isLoading ? <p role="status" className="text-sm text-muted-foreground">Carregando prescrições…</p>
          : historico.isError ? <Empty>Não foi possível carregar as prescrições.</Empty>
          : !planos.length ? <Empty>Nenhuma prescrição registrada.</Empty>
          : planos.map(({ registro, plano }) => {
            const anterior = planos.find((item) => item.registro.id === plano.versaoAnteriorId);
            return (
              <details key={registro.id} className="rounded-lg border">
                <summary className="cursor-pointer p-3 text-sm font-semibold">
                  {registro.titulo} <span className="font-normal text-muted-foreground">· {fmtDateTime(registro.created_at)}</span>
                </summary>
                <div className="space-y-3 border-t p-3 text-sm">
                  {anterior && <p className="text-muted-foreground">Versão baseada no registro de {fmtDateTime(anterior.registro.created_at)}.</p>}
                  <p className="whitespace-pre-wrap">{plano.texto}</p>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => iniciarVersao(registro, plano)}>Criar nova versão</Button>
                  {paciente && <ExportarRegistro registro={registro} paciente={paciente} />}
                </div>
              </details>
            );
          })}
      </Card>
    </div>
  );
}
