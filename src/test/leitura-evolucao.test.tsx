import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HistoricoMedidas } from "@/components/HistoricoMedidas";
import { GraficosEvolucao } from "@/components/prontuario/GraficosEvolucao";
import type { AssistenteRegistroRow, EvolucaoRow } from "@/integrations/supabase/types";

const dados = vi.hoisted(() => ({ amplitude: [] as AssistenteRegistroRow[] }));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: dados.amplitude, isPending: false, isError: false }),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/queries", () => ({
  useSettings: () => ({ data: null }),
  unwrap: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ isClinico: true }) }));

vi.mock("@/components/ui/chart", () => ({
  ChartContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ChartTooltip: () => null,
  ChartTooltipContent: () => null,
}));
vi.mock("recharts", () => ({
  LineChart: ({ children }: { children: ReactNode }) => <div data-testid="grafico">{children}</div>,
  CartesianGrid: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const titulo = "Amplitude de movimento (graus)";
const medida = (id: string, dia: string, metodo: string, valor: string): AssistenteRegistroRow => ({
  id,
  paciente_id: "ficticio",
  categoria: "Escalas clínicas",
  titulo,
  created_by: "profissional-ficticio",
  created_at: `2026-06-${dia}T14:00:00Z`,
  dados: {
    "Instrumento": titulo,
    "Local e método de avaliação": metodo,
    "Pontuação": valor,
    "Unidade": "graus",
    "Observações": `Observação ${id}`,
  },
});

const evolucao = (id: string, dia: string, dor: number): EvolucaoRow => ({
  id,
  paciente_id: "paciente-ficticio",
  data: `2026-06-${dia}`,
  conduta: "",
  dor_eva: dor,
  profissional_id: null,
  agendamento_id: null,
  created_by: null,
  deleted_by: null,
  deleted_at: null,
  updated_by: null,
  created_at: `2026-06-${dia}T14:00:00Z`,
  updated_at: `2026-06-${dia}T14:00:00Z`,
});

afterEach(() => {
  dados.amplitude = [];
  cleanup();
});

describe("leitura do histórico e da evolução", () => {
  it("prioriza a série válida mais recente e respeita outra série escolhida", () => {
    const antiga = medida("antiga", "01", "Abdução de ombro", "45");
    const atual = medida("atual", "08", "Rotação externa do ombro", "50,5");
    const nova = medida("nova", "09", "Extensão de joelho", "60");
    const invalidada = medida("invalidada", "10", "Outra série", "-1");
    const { rerender } = render(
      <HistoricoMedidas instrumento={titulo} pacienteNome="Paciente fictício" registros={[atual, antiga, invalidada]} />,
    );

    const seletor = screen.getByRole("combobox", { name: "Série para comparar" });
    const leituras = screen.getByRole("list", { name: "Medidas e observações da série selecionada" });
    expect(seletor).toHaveDisplayValue(/Rotação externa/);
    expect(within(leituras).getByText("50,5 graus")).toBeInTheDocument();
    expect(within(leituras).getByText("Observação atual")).toBeInTheDocument();
    expect(screen.queryByTestId("grafico")).not.toBeInTheDocument();

    fireEvent.change(seletor, { target: { value: JSON.stringify(["Abdução de ombro"]) } });
    rerender(<HistoricoMedidas instrumento={titulo} pacienteNome="Paciente fictício" registros={[antiga, atual, nova]} />);
    expect(seletor).toHaveDisplayValue(/Abdução de ombro/);
    expect(within(leituras).getByText("45 graus")).toBeInTheDocument();
  });

  it("mostra valores da evolução fora do gráfico e inicia no último método de amplitude", () => {
    dados.amplitude = [
      medida("antiga", "02", "Abdução de ombro", "40"),
      medida("recente", "06", "Rotação externa do ombro", "70,25"),
    ];

    render(<GraficosEvolucao
      pacienteId="ficticio"
      evolucoes={[evolucao("dor2", "08", 2), evolucao("dor1", "02", 6)]}
      carregandoEvolucoes={false}
      erroEvolucoes={false}
    />);

    expect(screen.getByRole("combobox", { name: "Região e método" })).toHaveDisplayValue("Rotação externa do ombro");
    expect(screen.getByText("70,25°")).toBeVisible();
    fireEvent.click(screen.getByText("Ver registros (2)"));
    const leituras = within(screen.getByRole("list", { name: "Registros de Dor (EVA)" })).getAllByRole("listitem");
    expect(leituras[0]).toHaveTextContent("08/06/2026");
    expect(leituras[0]).toHaveTextContent("2/10");
    expect(leituras[1]).toHaveTextContent("02/06/2026");
    expect(leituras[1]).toHaveTextContent("6/10");
    expect(screen.getAllByTestId("grafico")).toHaveLength(1);
  });
});
