import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, Empty, Field, NativeSelect, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { normalizarBusca } from "@/lib/assistente-clinico";
import { fmtDateTime } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";

const resultados = ["Positivo", "Negativo", "Inconclusivo"];
const lados = ["Direito", "Esquerdo", "Bilateral", "Não se aplica"];
const categoria = "Testes especiais";
const estadoInicial = { fichaId: "", titulo: "", lado: "", resultado: "", observacoes: "" };

export function TestesEspeciaisPaciente({ pacienteId }: { pacienteId: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const [form, setForm] = useState(estadoInicial);
  const [busy, setBusy] = useState(false);
  const [busca, setBusca] = useState("");
  const [lado, setLado] = useState("");

  const biblioteca = useQuery({
    queryKey: ["testes-validados"],
    enabled: me.isClinico,
    queryFn: () =>
      unwrap(
        supabase.from("assistente_biblioteca").select("id, titulo, regiao")
          .eq("categoria", categoria).eq("estado", "validado").order("titulo"),
      ),
  });
  const historico = useQuery({
    queryKey: ["assistente-registros", pacienteId, "testes-especiais"],
    enabled: me.isClinico,
    queryFn: () =>
      unwrap(
        supabase.from("assistente_registros").select("*")
          .eq("paciente_id", pacienteId).eq("categoria", categoria)
          .order("created_at", { ascending: false }).order("id", { ascending: false }),
      ),
  });

  const ficha = biblioteca.data?.find(({ id }) => id === form.fichaId);
  const nome = form.fichaId ? ficha?.titulo : form.titulo.trim();
  const podeSalvar = !!nome && lados.includes(form.lado) && resultados.includes(form.resultado);

  async function registrar() {
    if (!me.isClinico || !podeSalvar || !nome || busy) return;
    setBusy(true);
    try {
      if (form.fichaId) {
        const { data, error } = await supabase.from("assistente_biblioteca").select("id")
          .eq("id", form.fichaId).eq("categoria", categoria).eq("estado", "validado").maybeSingle();
        if (error || !data) {
          await qc.invalidateQueries({ queryKey: ["testes-validados"] });
          toast.error("A ficha revisada ficou indisponível. Selecione novamente.");
          return;
        }
      }
      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: pacienteId,
        categoria,
        titulo: nome,
        dados: {
          Lateralidade: form.lado,
          Resultado: form.resultado,
          Observações: form.observacoes.trim(),
          ...(ficha ? {
            Região: ficha.regiao,
            "Identificador da ficha revisada": ficha.id,
          } : {}),
        },
      });
      if (error) throw error;
      setForm(estadoInicial);
      await qc.invalidateQueries({ queryKey: ["assistente-registros", pacienteId] });
      toast.success("Resultado registrado no prontuário.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível registrar o resultado.");
    } finally {
      setBusy(false);
    }
  }

  if (!me.isClinico) return null;
  const termo = normalizarBusca(busca);
  const registros = (historico.data ?? []).flatMap((registro) => {
    if (!normalizarBusca(registro.titulo).includes(termo)) return [];
    const dados = registro.dados;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return [];
    if (typeof dados["Resultado"] !== "string" || !resultados.includes(dados["Resultado"])) return [];
    if (lado && dados["Lateralidade"] !== lado) return [];
    return [{
      ...registro,
      resultado: dados["Resultado"],
      lateralidade: typeof dados["Lateralidade"] === "string" ? dados["Lateralidade"] : "",
      observacoes: typeof dados["Observações"] === "string" ? dados["Observações"] : "",
    }];
  });

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-semibold">Registrar teste especial</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Registre o achado da avaliação. A interpretação clínica considera o exame completo.
        </p>
        <form className="mt-4" onSubmit={(event) => { event.preventDefault(); void registrar(); }}>
          <fieldset disabled={busy} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ficha clínica revisada (opcional)">
                <NativeSelect value={form.fichaId} onChange={(event) => setForm({ ...form, fichaId: event.target.value })}>
                  <option value="">Registrar teste manualmente</option>
                  {(biblioteca.data ?? []).map(({ id, titulo, regiao }) => (
                    <option key={id} value={id}>{titulo} · {regiao}</option>
                  ))}
                </NativeSelect>
              </Field>
              {!form.fichaId && (
                <Field label="Nome do teste">
                  <Input required maxLength={160} value={form.titulo} onChange={(event) => setForm({ ...form, titulo: event.target.value })} />
                </Field>
              )}
              <Field label="Lateralidade">
                <NativeSelect required value={form.lado} onChange={(event) => setForm({ ...form, lado: event.target.value })}>
                  <option value="">Selecione</option>
                  {lados.map((lado) => <option key={lado}>{lado}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Resultado">
                <NativeSelect required value={form.resultado} onChange={(event) => setForm({ ...form, resultado: event.target.value })}>
                  <option value="">Selecione</option>
                  {resultados.map((resultado) => <option key={resultado}>{resultado}</option>)}
                </NativeSelect>
              </Field>
            </div>
            {biblioteca.isError && <p className="text-sm text-muted-foreground">Biblioteca temporariamente indisponível.</p>}
            <Field label="Observações clínicas">
              <Textarea value={form.observacoes} onChange={(event) => setForm({ ...form, observacoes: event.target.value })} />
            </Field>
            <Button type="submit" disabled={!podeSalvar || busy}>Salvar resultado</Button>
          </fieldset>
        </form>
      </Card>
      <Card>
        <h2 className="font-semibold">Comparar resultados anteriores</h2>
        <div className="my-3 grid gap-3 sm:grid-cols-2">
          <Field label="Buscar teste">
            <Input type="search" value={busca} onChange={(event) => setBusca(event.target.value)} />
          </Field>
          <Field label="Filtrar por lateralidade">
            <NativeSelect value={lado} onChange={(event) => setLado(event.target.value)}>
              <option value="">Todas</option>
              {lados.map((lado) => <option key={lado}>{lado}</option>)}
            </NativeSelect>
          </Field>
        </div>
        {historico.isError ? <Empty>Não foi possível carregar os resultados.</Empty>
          : historico.isLoading ? <p role="status" className="text-sm">Carregando resultados…</p>
          : registros.length === 0 ? <Empty>Nenhum resultado estruturado para estes filtros.</Empty>
          : (
            <ul className="divide-y rounded-lg border">
              {registros.map((registro) => (
                <li key={registro.id} className="space-y-1 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">{registro.titulo}</h3>
                    <Pill className="bg-muted">{registro.resultado}</Pill>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {fmtDateTime(registro.created_at)}{registro.lateralidade && ` · ${registro.lateralidade}`}
                  </p>
                  {registro.observacoes && <p className="whitespace-pre-wrap text-sm">{registro.observacoes}</p>}
                </li>
              ))}
            </ul>
          )}
      </Card>
    </div>
  );
}
