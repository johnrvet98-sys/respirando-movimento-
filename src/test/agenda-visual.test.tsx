import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { distribuirSobreposicoes } from "@/lib/agenda-grade";
import { Route } from "@/routes/_app.agenda";

const { buscar, profissionais, filtrarDe, filtrarAte } = vi.hoisted(() => ({
  buscar: vi.fn(), profissionais: vi.fn(), filtrarDe: vi.fn(), filtrarAte: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = {
    select: () => consulta,
    gte: (campo: string, valor: string) => { filtrarDe(campo, valor); return consulta; },
    lt: (campo: string, valor: string) => { filtrarAte(campo, valor); return consulta; },
    order: () => consulta,
    abortSignal: (signal: AbortSignal) => buscar(signal),
  };
  return { supabase: { from: () => consulta } };
});
vi.mock("@/lib/queries", () => ({
  unwrap: (p: PromiseLike<unknown>) => p,
  useProfissionais: profissionais,
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ profissional: null }) }));
vi.mock("@/components/AgendamentoModal", () => ({
  draftFromRow: (agendamento: { id: string }) => ({ id: agendamento.id }),
  AgendamentoModal: ({ draft }: { draft: { id: string } | null }) => (
    draft ? <div role="dialog">Agendamento {draft.id}</div> : null
  ),
}));

const Agenda = Route.options.component!;

function montarAgenda() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><Agenda /></QueryClientProvider>);
}

const horario = (hora: string) => `2026-12-18T${hora}:00-03:00`;
const agendamento = {
  id: "consulta-1",
  inicio: horario("09:00"),
  fim: horario("09:30"),
  pacientes: { nome: "Paciente com Nome Completo" },
  profissionais: { nome: "Profissional da Clínica" },
  servicos: { nome: "Fisioterapia" },
  profissional_id: "profissional-1",
  status: "confirmado",
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  profissionais.mockReturnValue({
    data: [{ id: "profissional-1", nome: "Profissional da Clínica" }],
    isPending: false, isError: false, refetch: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe("agenda responsiva", { timeout: 15_000 }, () => {
  it("exibe a lista no celular e abre o agendamento pelo cartão", async () => {
    buscar.mockResolvedValue([agendamento, { ...agendamento, id: "cancelado", status: "cancelado" }]);
    montarAgenda();

    expect(screen.getByRole("button", { name: "Lista" })).toHaveAttribute("aria-pressed", "true");
    const atendimento = await screen.findByRole("button", { name: /Paciente com Nome Completo/ });
    const cartao = within(atendimento);
    expect(cartao.getByText("09:00")).toBeInTheDocument();
    expect(cartao.getByText("09:30")).toBeInTheDocument();
    expect(cartao.getByText("Fisioterapia · Profissional da Clínica")).toBeInTheDocument();
    expect(cartao.getByText("Confirmado")).toBeInTheDocument();
    fireEvent.click(atendimento);
    expect(screen.getByRole("dialog")).toHaveTextContent("Agendamento consulta-1");
    expect(screen.getByRole("button", { name: "Grade" })).toBeEnabled();
  });

  it("consulta e apresenta o domingo na semana selecionada", async () => {
    buscar.mockResolvedValue([{
      ...agendamento, inicio: "2026-12-20T12:00:00Z", fim: "2026-12-20T12:30:00Z",
    }]);
    montarAgenda();
    fireEvent.change(screen.getByLabelText("Data da agenda"), { target: { value: "2026-12-20" } });
    fireEvent.click(screen.getByRole("button", { name: "semana" }));

    await waitFor(() => expect(filtrarDe).toHaveBeenLastCalledWith("inicio", "2026-12-14T03:00:00.000Z"));
    expect(filtrarAte).toHaveBeenLastCalledWith("inicio", "2026-12-21T03:00:00.000Z");
    expect(await screen.findByRole("heading", { name: "domingo, 20 de dezembro" })).toBeInTheDocument();
  });

  it("recupera a lista depois de uma falha em vez de exibir agenda vazia", async () => {
    buscar.mockRejectedValueOnce(new Error("Conexão interrompida")).mockResolvedValueOnce([agendamento]);
    montarAgenda();

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar a agenda.");
    expect(screen.queryByText("Nenhum agendamento neste período.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("button", { name: /Paciente com Nome Completo/ })).toBeInTheDocument();
  });
});

describe("cartões simultâneos na grade", () => {
  it("coloca horários simultâneos lado a lado e devolve a largura ao horário independente", () => {
    const a = { id: "a", inicio: horario("08:00"), fim: horario("09:00") };
    const b = { id: "b", inicio: horario("08:15"), fim: horario("08:30") };
    const c = { id: "c", inicio: horario("08:30"), fim: horario("08:45") };
    const d = { id: "d", inicio: horario("09:00"), fim: horario("09:30") };

    expect(distribuirSobreposicoes([d, b, a, c])).toEqual([
      { agendamento: a, faixa: 0, total: 2 },
      { agendamento: b, faixa: 1, total: 2 },
      { agendamento: c, faixa: 1, total: 2 },
      { agendamento: d, faixa: 0, total: 1 },
    ]);
  });
});
