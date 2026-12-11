import { useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Empty, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { AssistenteRegistroRow } from "@/integrations/supabase/types";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { imprimir, paragrafos } from "@/lib/print";
import { useSettings } from "@/lib/queries";

const unidadePorInstrumento: Record<string, string> = {
  "Escala numérica de dor": "pontos",
  "Força muscular 0–5": "pontos",
  "Amplitude de movimento (graus)": "graus",
  "Timed Up and Go (TUG)": "s",
  "Teste de caminhada de 10 metros": "m/s",
  "Teste de caminhada de 6 minutos": "m",
  "Sentar e levantar 5 vezes": "s",
};

type Ponto = { id: string; data: string; valor: number; observacoes: string };
type Serie = { rotulo: string; unidade: string; pontos: Ponto[] };

function lerCampos(dados: AssistenteRegistroRow["dados"]) {
  return dados && typeof dados === "object" && !Array.isArray(dados) ? dados : {};
}

function texto(valor: unknown) {
  return typeof valor === "string" ? valor.trim() : "";
}

function numero(valor: unknown) {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string" || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(valor.trim())) return null;
  const convertido = Number(valor.trim().replace(",", "."));
  return Number.isFinite(convertido) ? convertido : null;
}

function dadosDaSerie(registro: AssistenteRegistroRow) {
  const dados = lerCampos(registro.dados);
  const instrumento = registro.titulo;
  const valor = numero(dados["Pontuação"]);
  if (dados["Instrumento"] !== instrumento || valor === null || valor < 0) return null;
  const ponto: Ponto = {
    id: registro.id,
    data: registro.created_at,
    valor,
    observacoes: texto(dados["Observações"]),
  };

  if (instrumento === "NDI" || instrumento === "ODI" || instrumento === "PSFS") {
    const versao = texto(dados["Versão autorizada"]);
    const maximo = instrumento === "PSFS" ? 10 : 50;
    if (!versao || valor > maximo) return null;
    const rotulos = [versao];
    if (instrumento === "PSFS") {
      const atividades = texto(dados["Atividades e notas"]).split("\n")
        .map((linha) => linha.match(/^(.+): (?:[0-9]|10)$/)?.[1]?.trim() ?? "");
      if (atividades.length !== 3 || atividades.some((atividade) => !atividade) || new Set(atividades).size !== 3) {
        return null;
      }
      rotulos.push(...atividades.sort((a, b) => a.localeCompare(b, "pt-BR")));
    }
    return { chave: JSON.stringify(rotulos), rotulo: rotulos.join(" · "), unidade: "pontos", ponto };
  }

  const metodo = texto(dados["Local e método de avaliação"]);
  const unidade = unidadePorInstrumento[instrumento];
  if (!metodo || !unidade || dados["Unidade"] !== unidade) return null;

  const rotulos = [metodo];
  if (instrumento === "Teste de caminhada de 10 metros") {
    const distancia = numero(dados["Distância cronometrada (m)"]);
    if (distancia === null || distancia <= 0 || distancia > 10) return null;
    rotulos.push(`${distancia.toLocaleString("pt-BR")} m cronometrados`);
  }
  return { chave: JSON.stringify(rotulos), rotulo: rotulos.join(" · "), unidade, ponto };
}

function valorFormatado(valor: number, unidade: string) {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} ${unidade}`;
}

export function HistoricoMedidas({
  instrumento,
  pacienteNome,
  registros,
}: {
  instrumento: string;
  pacienteNome: string;
  registros: AssistenteRegistroRow[];
}) {
  const { data: settings } = useSettings();
  const [selecionada, setSelecionada] = useState("");
  const series = new Map<string, Serie>();
  const outros: AssistenteRegistroRow[] = [];
  const ordenados = [...registros].sort((a, b) =>
    Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id),
  );
  for (const registro of ordenados) {
    const dados = dadosDaSerie(registro);
    if (!dados) {
      outros.push(registro);
      continue;
    }
    const { chave, rotulo, unidade, ponto } = dados;
    const serie = series.get(chave);
    if (serie) serie.pontos.push(ponto);
    else series.set(chave, { rotulo, unidade, pontos: [ponto] });
  }
  const chaveSelecionada = series.has(selecionada) ? selecionada : (series.keys().next().value ?? "");
  const serie = series.get(chaveSelecionada);

  function imprimirSerie() {
    if (!settings || !pacienteNome || !serie) return;
    const linhas = serie.pontos.map((ponto) => [
      fmtDateTime(ponto.data),
      valorFormatado(ponto.valor, serie.unidade),
      ponto.observacoes && `Observações: ${ponto.observacoes}`,
    ].filter(Boolean).join("\n"));
    const textoCompleto = [
      `Paciente: ${pacienteNome}\nInstrumento: ${instrumento}\nSérie: ${serie.rotulo}`,
      ...linhas,
    ].join("\n\n");
    imprimir({
      titulo: "Histórico de medidas clínicas",
      corpoHtml: paragrafos(textoCompleto),
      timbre: {
        clinica: settings.nome,
        subtitulo: settings.subtitulo,
        endereco: settings.endereco,
        telefone: settings.telefone,
      },
    });
  }

  if (registros.length === 0) return <Empty>Sem medidas deste instrumento.</Empty>;

  return (
    <div className="space-y-4">
      {serie && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Série para comparar" className="min-w-0 flex-1 basis-64">
              <NativeSelect value={chaveSelecionada} onChange={(event) => setSelecionada(event.target.value)}>
                {Array.from(series, ([chave, item]) => (
                  <option key={chave} value={chave}>{item.rotulo}</option>
                ))}
              </NativeSelect>
            </Field>
            <Button variant="outline" onClick={imprimirSerie} disabled={!settings || !pacienteNome}>
              Imprimir histórico / PDF
            </Button>
          </div>
          {serie.pontos.length > 1 ? (
            <ChartContainer
              config={{ valor: { label: instrumento, color: "var(--chart-1)" } }}
              className="h-52 w-full"
            >
              <LineChart
                accessibilityLayer
                data={serie.pontos.map((ponto, indice) => ({ ...ponto, indice }))}
                margin={{ top: 10, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="indice"
                  tickFormatter={(indice: number) => fmtDate(serie.pontos[indice]?.data)}
                  interval="preserveStartEnd"
                  minTickGap={18}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis domain={[0, "auto"]} tickLine={false} axisLine={false} width={44} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, payload) => fmtDateTime(payload[0]?.payload.data)}
                    />
                  }
                />
                <Line type="linear" dataKey="valor" stroke="var(--color-valor)" strokeWidth={2} isAnimationActive={false} />
              </LineChart>
            </ChartContainer>
          ) : <p className="text-sm text-muted-foreground">Registre duas ou mais medidas da mesma série para visualizar o gráfico.</p>}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Medidas e observações da série selecionada</caption>
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className="px-3 py-2">Registrado em</th>
                  <th scope="col" className="px-3 py-2">Valor</th>
                  <th scope="col" className="px-3 py-2">Observações</th>
                </tr>
              </thead>
              <tbody>
                {[...serie.pontos].reverse().map((ponto) => (
                  <tr key={ponto.id} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(ponto.data)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{valorFormatado(ponto.valor, serie.unidade)}</td>
                    <td className="min-w-32 whitespace-pre-wrap break-words px-3 py-2">{ponto.observacoes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {outros.length > 0 && (
        <details className="rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Registros sem dados suficientes para comparação ({outros.length})</summary>
          <ul className="mt-2 divide-y">
            {[...outros].reverse().map((registro) => {
              const dados = lerCampos(registro.dados);
              const valor = numero(dados["Pontuação"]);
              const unidade = texto(dados["Unidade"]);
              const percentual = numero(dados["Percentual"]);
              return (
                <li key={registro.id} className="py-2">
                  <p>{fmtDateTime(registro.created_at)} · {valor === null ? "—" : valorFormatado(valor, unidade)}{percentual !== null ? ` (${percentual}%)` : ""}</p>
                  <p className="text-muted-foreground">{texto(dados["Local e método de avaliação"]) || texto(dados["Versão autorizada"])}</p>
                  <p className="whitespace-pre-wrap">{texto(dados["Observações"])}</p>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
