import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RelatosPortalExercicios } from "@/components/PortalExerciciosClinica";
import { Card, Empty, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { lerPrescricao } from "@/lib/prescricao-exercicios";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";
import {
  CONTEXTOS_FUNCIONAIS, SITUACOES_FUNCIONAIS, dadosAcompanhamento, lerAcompanhamento,
  novoAcompanhamento, validarAcompanhamento, type AcompanhamentoFuncional as Formulario,
} from "@/lib/acompanhamento-funcional";

export function AcompanhamentoFuncional({ pacienteId }: { pacienteId: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const chave = ["assistente-registros", pacienteId];
  const [form, setForm] = useState(() => novoAcompanhamento(todayISO()));
  const [busy, setBusy] = useState(false);
  const salvando = useRef(false);
  const editor = useRef<HTMLHeadingElement>(null);
  const registros = useQuery({
    queryKey: chave,
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase.from("assistente_registros").select("*")
      .eq("paciente_id", pacienteId).order("created_at", { ascending: false })),
  });

  const linhas = registros.data ?? [];
  const planos = linhas.filter((registro) => registro.categoria === "Exercícios" && lerPrescricao(registro.dados));
  const acompanhamentos = linhas.flatMap((registro) => {
    const acompanhamento = lerAcompanhamento(registro.dados);
    return acompanhamento ? [{ registro, acompanhamento }] : [];
  });
  const ultimo = acompanhamentos[0]?.acompanhamento;

  function alterar(campo: keyof Formulario, valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  async function salvar() {
    if (salvando.current || !me.isClinico) return;
    const erro = validarAcompanhamento(form, todayISO());
    const plano = planos.find((registro) => registro.id === form.plano);
    if (erro || (form.plano && !plano)) {
      toast.error(erro ?? "Selecione um plano disponível neste prontuário.");
      return;
    }

    salvando.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: pacienteId,
        categoria: "Conduta clínica",
        titulo: `Acompanhamento funcional · ${form.tarefa.trim()}`,
        dados: dadosAcompanhamento(form, plano?.titulo ?? null),
      });
      if (error) throw error;

      setForm(novoAcompanhamento(todayISO()));
      toast.success("Acompanhamento registrado no prontuário.");
      await qc.invalidateQueries({ queryKey: chave });
    } catch {
      toast.error("Não foi possível salvar o acompanhamento. Tente novamente.");
    } finally {
      salvando.current = false;
      setBusy(false);
    }
  }

  function retomar(entrada: NonNullable<ReturnType<typeof lerAcompanhamento>>) {
    if ((form.tarefa || form.meta) && !window.confirm("Substituir os dados que estão abertos no formulário?")) return;
    setForm({
      ...novoAcompanhamento(todayISO()),
      tarefa: entrada.tarefa,
      meta: entrada.meta,
      contexto: entrada.contexto,
      situacao: entrada.situacao,
      plano: planos.some(({ id }) => id === entrada.plano) ? entrada.plano : "",
    });
    editor.current?.focus();
  }

  if (!me.isClinico) return null;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 ref={editor} tabIndex={-1} className="font-semibold">Acompanhamento funcional</h2>
          <p className="text-sm text-muted-foreground">
            Registre metas de atividade, adaptações combinadas e como o paciente está seguindo o plano entre sessões.
          </p>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
          <fieldset disabled={busy} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Data do acompanhamento">
                <Input type="date" required max={todayISO()} value={form.data} onChange={(event) => alterar("data", event.target.value)} />
              </Field>
              <Field label="Contexto da tarefa">
                <NativeSelect value={form.contexto} onChange={(event) => alterar("contexto", event.target.value)}>
                  {CONTEXTOS_FUNCIONAIS.map((item) => <option key={item}>{item}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Tarefa importante para o paciente">
                <Input required maxLength={160} value={form.tarefa} onChange={(event) => alterar("tarefa", event.target.value)} />
              </Field>
              <Field label="Meta combinada">
                <Input required maxLength={250} value={form.meta} onChange={(event) => alterar("meta", event.target.value)} />
              </Field>
              <Field label="Situação da meta">
                <NativeSelect value={form.situacao} onChange={(event) => alterar("situacao", event.target.value)}>
                  {SITUACOES_FUNCIONAIS.map((item) => <option key={item}>{item}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Próxima reavaliação (opcional)">
                <Input type="date" min={form.data} value={form.proxima} onChange={(event) => alterar("proxima", event.target.value)} />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={form.contexto === "Trabalho" ? "Demandas do trabalho, adaptações e responsáveis" : "Adaptações e combinados"}>
                <Textarea maxLength={1500} value={form.ajuste} onChange={(event) => alterar("ajuste", event.target.value)} />
              </Field>
              <Field label="Resposta do paciente e orientação discutida">
                <Textarea maxLength={1500} value={form.resposta} onChange={(event) => alterar("resposta", event.target.value)} />
              </Field>
            </div>

            <div className="space-y-3 rounded-xl border p-4">
              <h3 className="text-sm font-semibold">Plano de exercícios entre sessões</h3>
              <Field label="Plano registrado (opcional)">
                <NativeSelect
                  disabled={registros.isLoading || registros.isError}
                  value={form.plano}
                  onChange={(event) => setForm({ ...form, plano: event.target.value, previstas: "", realizadas: "", barreiras: "" })}
                >
                  <option value="">Sem plano vinculado</option>
                  {planos.map((registro) => (
                    <option key={registro.id} value={registro.id}>{registro.titulo} · {fmtDateTime(registro.created_at)}</option>
                  ))}
                </NativeSelect>
              </Field>
              {registros.isError && <p role="status" className="text-sm">Não foi possível carregar os planos do prontuário.</p>}
              {form.plano && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Sessões planejadas desde o último contato">
                      <Input type="number" min={1} max={999} step={1} value={form.previstas} onChange={(event) => alterar("previstas", event.target.value)} />
                    </Field>
                    <Field label="Sessões concluídas segundo o paciente">
                      <Input type="number" min={0} max={999} step={1} value={form.realizadas} onChange={(event) => alterar("realizadas", event.target.value)} />
                    </Field>
                  </div>
                  <Field label="Dificuldades com o plano">
                    <Textarea maxLength={1500} value={form.barreiras} onChange={(event) => alterar("barreiras", event.target.value)} />
                  </Field>
                </>
              )}
            </div>

            <Button type="submit">{busy ? "Salvando…" : "Salvar acompanhamento"}</Button>
          </fieldset>
        </form>
      </Card>

      <RelatosPortalExercicios pacienteId={pacienteId} />

      <section aria-labelledby="historico-funcional" className="space-y-3">
        <h2 id="historico-funcional" className="font-semibold">Histórico de acompanhamento</h2>
        {ultimo?.proxima && (
          <p className="text-sm text-muted-foreground">
            Reavaliação anotada no último registro em <strong>{fmtDate(ultimo.proxima)}</strong>.
          </p>
        )}
        {registros.isError ? <Empty>Não foi possível carregar o histórico.</Empty>
          : registros.isLoading ? <p role="status">Carregando histórico…</p>
            : !acompanhamentos.length ? <Empty>Nenhum acompanhamento registrado.</Empty>
              : acompanhamentos.map(({ registro, acompanhamento }) => (
                <details key={registro.id} className="card-elegant">
                  <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
                    {acompanhamento.tarefa} · {acompanhamento.situacao}
                    <span className="ml-2 font-normal text-muted-foreground">{fmtDateTime(registro.created_at)}</span>
                  </summary>
                  <div className="space-y-3 border-t p-4">
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      {acompanhamento.campos.map(({ rotulo, valor }) => (
                        <div key={rotulo}>
                          <dt className="font-medium">{rotulo}</dt>
                          <dd className="whitespace-pre-wrap break-words text-muted-foreground">{valor}</dd>
                        </div>
                      ))}
                    </dl>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => retomar(acompanhamento)}>
                      Reavaliar esta meta
                    </Button>
                  </div>
                </details>
              ))}
      </section>
    </div>
  );
}
