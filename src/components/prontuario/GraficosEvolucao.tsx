import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { LeiturasMedidas } from "@/components/LeiturasMedidas";
import { Card, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";
import type { EvolucaoRow } from "@/integrations/supabase/types";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";

type Ponto = { id: string; data: string; detalhe: string; valor: number };

function Grafico({
  pontos,
  titulo,
  cor,
  limite,
  unidade,
}: {
  pontos: Ponto[];
  titulo: string;
  cor: string;
  limite: number;
  unidade: string;
}) {
  const ultimo = pontos.at(-1);
  if (!ultimo) {
    return <p className="text-sm text-muted-foreground">Sem medidas para exibir.</p>;
  }

  const formatarValor = (valor: number) => `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}${unidade}`;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        Último registro em {ultimo.detalhe} ·{" "}
        <strong className="text-foreground">{formatarValor(ultimo.valor)}</strong>
      </p>
      {pontos.length === 1 ? (
        <p className="text-sm text-muted-foreground">O gráfico aparece quando houver pelo menos dois registros.</p>
      ) : (
        <>
          <ChartContainer config={{ valor: { label: titulo, color: cor } }} className="h-48 w-full">
            <LineChart
              accessibilityLayer
              data={pontos.map((ponto, indice) => ({ ...ponto, indice }))}
              margin={{ top: 8, right: 16, bottom: 0, left: 2 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="indice"
                tickFormatter={(indice: number) => fmtDate(pontos[indice]?.data)}
                tickLine={false}
                axisLine={false}
                minTickGap={18}
                interval="preserveStartEnd"
                tickMargin={8}
              />
              <YAxis
                domain={[0, limite]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={38}
                unit={unidade === "°" ? unidade : ""}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => payload[0]?.payload.detalhe}
                    formatter={(valor) => typeof valor === "number" && (
                      <span className="font-medium tabular-nums">{formatarValor(valor)}</span>
                    )}
                  />
                }
              />
              <Line
                type="linear"
                dataKey="valor"
                stroke="var(--color-valor)"
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ChartContainer>
          <details className="rounded-lg border">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Ver registros ({pontos.length})</summary>
            <LeiturasMedidas
              rotulo={`Registros de ${titulo}`}
              leituras={[...pontos].reverse().map((ponto) => ({
                id: ponto.id,
                data: ponto.data,
                rotuloData: ponto.detalhe,
                valor: formatarValor(ponto.valor),
              }))}
            />
          </details>
        </>
      )}
    </>
  );
}

export function GraficosEvolucao({
  pacienteId,
  evolucoes,
  carregandoEvolucoes,
  erroEvolucoes,
}: {
  pacienteId: string;
  evolucoes: EvolucaoRow[];
  carregandoEvolucoes: boolean;
  erroEvolucoes: boolean;
}) {
  const me = useMe();
  const [metodoSelecionado, setMetodoSelecionado] = useState("");
  const adm = useQuery({
    queryKey: ["assistente-registros", pacienteId, "amplitude"],
    enabled: me.isClinico,
    queryFn: () =>
      unwrap(
        supabase
          .from("assistente_registros")
          .select("id, dados, created_at")
          .eq("paciente_id", pacienteId)
          .eq("categoria", "Escalas clínicas")
          .eq("titulo", "Amplitude de movimento (graus)")
          .order("created_at")
          .order("id"),
      ),
  });
  if (!me.isClinico) return null;

  const dor = [...evolucoes]
    .sort((a, b) => a.data.localeCompare(b.data) || a.created_at.localeCompare(b.created_at))
    .flatMap(({ id, data, dor_eva }) =>
      dor_eva !== null && Number.isFinite(dor_eva) && dor_eva >= 0 && dor_eva <= 10
        ? [{ id, data, detalhe: fmtDate(data), valor: dor_eva }]
        : [],
    );
  const porMetodo = new Map<string, Ponto[]>();
  let metodoMaisRecente = "";
  for (const registro of adm.data ?? []) {
    const dados = registro.dados;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) continue;
    const metodo = dados["Local e método de avaliação"];
    const pontuacao = dados["Pontuação"];
    if (typeof metodo !== "string" || !metodo.trim() || dados["Unidade"] !== "graus") continue;
    if (typeof pontuacao !== "number" && (typeof pontuacao !== "string" || !pontuacao.trim())) continue;
    const valor = Number(typeof pontuacao === "string" ? pontuacao.replace(",", ".") : pontuacao);
    if (!Number.isFinite(valor) || valor < 0 || valor > 360) continue;
    metodoMaisRecente = metodo.trim();
    const grupo = porMetodo.get(metodoMaisRecente) ?? [];
    grupo.push({
      id: registro.id,
      data: registro.created_at,
      detalhe: fmtDateTime(registro.created_at),
      valor,
    });
    porMetodo.set(metodoMaisRecente, grupo);
  }
  const metodos = [...porMetodo.keys()].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const metodoAtivo = porMetodo.has(metodoSelecionado) ? metodoSelecionado : metodoMaisRecente;
  const amplitude = porMetodo.get(metodoAtivo) ?? [];
  const limiteAmplitude = Math.max(30, ...amplitude.map(({ valor }) => Math.ceil(valor / 30) * 30));

  return (
    <div className="mb-5 grid gap-4 xl:grid-cols-2">
      <Card className="min-w-0 space-y-3">
        <h2 className="font-semibold">Evolução da dor (EVA)</h2>
        {carregandoEvolucoes ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando medidas…</p>
        ) : erroEvolucoes ? (
          <p role="alert" className="text-sm">Histórico da dor indisponível.</p>
        ) : (
          <Grafico pontos={dor} titulo="Dor (EVA)" cor="var(--chart-1)" limite={10} unidade="/10" />
        )}
      </Card>
      <Card className="min-w-0 space-y-3">
        <h2 className="font-semibold">Amplitude de movimento (ADM)</h2>
        {metodos.length > 0 && (
          <Field label="Região e método">
            <NativeSelect value={metodoAtivo} onChange={(event) => setMetodoSelecionado(event.target.value)}>
              {metodos.map((metodo) => <option key={metodo}>{metodo}</option>)}
            </NativeSelect>
          </Field>
        )}
        {adm.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando medidas…</p>
        ) : adm.isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm">Histórico da amplitude indisponível.</p>
            <Button type="button" variant="outline" size="sm" disabled={adm.isFetching} onClick={() => void adm.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : amplitude.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Registre medidas de amplitude na seção Escalas e medidas de evolução do Assistente clínico.
          </p>
        ) : (
          <Grafico pontos={amplitude} titulo="Amplitude" cor="var(--chart-2)" limite={limiteAmplitude} unidade="°" />
        )}
      </Card>
    </div>
  );
}
