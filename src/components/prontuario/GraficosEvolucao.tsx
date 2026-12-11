import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Card, Field, NativeSelect } from "@/components/kit";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";
import type { EvolucaoRow } from "@/integrations/supabase/types";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";

type Ponto = { data: string; detalhe: string; valor: number };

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

  return (
    <>
      <p className="mb-2 text-sm text-muted-foreground">
        Último registro em {ultimo.detalhe} ·{" "}
        <strong className="text-foreground">
          {ultimo.valor.toLocaleString("pt-BR")}{unidade}
        </strong>
      </p>
      <ChartContainer config={{ valor: { label: titulo, color: cor } }} className="h-48 w-full">
        <LineChart
          accessibilityLayer
          data={pontos.map((ponto, indice) => ({ ...ponto, indice }))}
          margin={{ top: 8, right: 16, bottom: 0, left: 2 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="indice"
            tickFormatter={(indice: number) => pontos[indice]?.data ?? ""}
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
          .select("dados, created_at")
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
    .flatMap(({ data, dor_eva }) =>
      dor_eva !== null && Number.isFinite(dor_eva) && dor_eva >= 0 && dor_eva <= 10
        ? [{ data: fmtDate(data), detalhe: fmtDate(data), valor: dor_eva }]
        : [],
    );
  const porMetodo = new Map<string, Ponto[]>();
  for (const registro of adm.data ?? []) {
    const dados = registro.dados;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) continue;
    const metodo = dados["Local e método de avaliação"];
    const pontuacao = dados["Pontuação"];
    if (typeof metodo !== "string" || !metodo.trim() || dados["Unidade"] !== "graus") continue;
    if (typeof pontuacao !== "number" && (typeof pontuacao !== "string" || !pontuacao.trim())) continue;
    const valor = Number(typeof pontuacao === "string" ? pontuacao.replace(",", ".") : pontuacao);
    if (!Number.isFinite(valor) || valor < 0 || valor > 360) continue;
    const grupo = porMetodo.get(metodo.trim()) ?? [];
    grupo.push({
      data: fmtDate(registro.created_at),
      detalhe: fmtDateTime(registro.created_at),
      valor,
    });
    porMetodo.set(metodo.trim(), grupo);
  }
  const metodos = [...porMetodo.keys()].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const metodoAtivo = porMetodo.has(metodoSelecionado) ? metodoSelecionado : metodos[0] ?? "";
  const amplitude = porMetodo.get(metodoAtivo) ?? [];
  const limiteAmplitude = Math.max(30, ...amplitude.map(({ valor }) => Math.ceil(valor / 30) * 30));

  return (
    <div className="mb-5 grid gap-4 lg:grid-cols-2">
      <Card className="min-w-0 space-y-3">
        <h2 className="font-semibold">Evolução da dor (EVA)</h2>
        {carregandoEvolucoes ? (
          <p className="text-sm text-muted-foreground">Carregando medidas…</p>
        ) : erroEvolucoes ? (
          <p className="text-sm text-muted-foreground">Histórico da dor indisponível.</p>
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
          <p className="text-sm text-muted-foreground">Carregando medidas…</p>
        ) : adm.isError ? (
          <p className="text-sm text-muted-foreground">Histórico da amplitude indisponível.</p>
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
