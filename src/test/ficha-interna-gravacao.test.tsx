import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_app.avaliacao.$id";

const mocks = vi.hoisted(() => ({
  consulta: vi.fn(), refetch: vi.fn(), atualizar: vi.fn(), eq: vi.fn(), select: vi.fn(), salvar: vi.fn(),
  cancelarConsultas: vi.fn(), gravarCache: vi.fn(), invalidar: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options, useParams: () => ({ id: "avaliacao-1" }) }),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => mocks.consulta(),
  useQueryClient: () => ({
    cancelQueries: mocks.cancelarConsultas,
    setQueryData: mocks.gravarCache,
    invalidateQueries: mocks.invalidar,
  }),
}));
vi.mock("@/lib/queries", () => ({ unwrap: vi.fn(), useProfissionais: () => ({}), useSettings: () => ({}) }));
vi.mock("@/lib/session", () => ({ useMe: () => ({ isClinico: true }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ update: mocks.atualizar }) } }));
vi.mock("@/components/prontuario/AssinaturasDoRegistro", () => ({ AssinaturasDoRegistro: () => null }));
vi.mock("@/components/avaliacao/FotosAvaliacao", () => ({ FotosAvaliacao: () => null }));

const ficha = {
  id: "avaliacao-1",
  paciente_id: "paciente-ficticio",
  modelo_nome: "Avaliação de teste",
  modelo_snapshot: [{ id: "s1", titulo: "História", campos: [{ id: "c1", rotulo: "Queixa", tipo: "texto", obrigatorio: true }] }],
  status: "rascunho",
  data: "2026-12-02",
  profissional_id: null,
  updated_at: "2026-12-15T12:00:00.000Z",
  respostas: { c1: "Anotação inicial" },
  pacientes: null,
};

function pagina() {
  const Pagina = Route.options.component!;
  return <Pagina />;
}

beforeEach(() => {
  const builder = { eq: mocks.eq, select: mocks.select, maybeSingle: mocks.salvar };
  mocks.atualizar.mockReturnValue(builder);
  mocks.eq.mockReturnValue(builder);
  mocks.select.mockReturnValue(builder);
  mocks.consulta.mockReturnValue({ data: ficha });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("informa a falha de leitura e permite consultar a ficha novamente", () => {
  mocks.consulta.mockReturnValue({ isError: true, refetch: mocks.refetch });
  render(pagina());
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível abrir esta avaliação.");
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(mocks.refetch).toHaveBeenCalledOnce();
});

it("conserva as respostas em edição quando a consulta em segundo plano traz uma versão nova", () => {
  const { rerender } = render(pagina());
  const queixa = screen.getByRole("textbox", { name: "Queixa" });
  fireEvent.change(queixa, { target: { value: "Anotação em edição" } });
  mocks.consulta.mockReturnValue({ data: { ...ficha, updated_at: "2026-12-15T12:30:00.000Z", respostas: { c1: "Versão mais recente" } } });
  rerender(pagina());
  expect(queixa).toHaveValue("Anotação em edição");
  expect(screen.getByRole("alert")).toHaveTextContent("A versão salva mudou.");
  expect(screen.getByRole("button", { name: "Finalizar avaliação" })).toBeDisabled();
  expect(mocks.atualizar).not.toHaveBeenCalled();
});

it("julga conflito pela versão no banco e mantém intacto o conteúdo em edição", async () => {
  mocks.salvar.mockResolvedValue({ data: null, error: null });
  render(pagina());
  fireEvent.change(screen.getByRole("textbox", { name: "Queixa" }), { target: { value: "Anotação em edição" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("A versão salva mudou.");
  expect(mocks.eq.mock.calls).toEqual([["id", ficha.id], ["updated_at", ficha.updated_at]]);
  expect(mocks.atualizar).toHaveBeenCalledWith(expect.objectContaining({ respostas: { c1: "Anotação em edição" } }));
  expect(screen.getByRole("textbox", { name: "Queixa" })).toHaveValue("Anotação em edição");
});

it("marca a resposta obrigatória antes de gravar a finalização", async () => {
  mocks.consulta.mockReturnValue({ data: { ...ficha, respostas: {} } });
  const { rerender } = render(pagina());
  fireEvent.click(screen.getByRole("button", { name: "Finalizar avaliação" }));
  const queixa = screen.getByRole("textbox", { name: "Queixa" });
  expect(queixa).toHaveAttribute("aria-invalid", "true");
  expect(mocks.atualizar).not.toHaveBeenCalled();
  fireEvent.change(queixa, { target: { value: "Anotação da avaliação" } });
  expect(queixa).not.toHaveAttribute("aria-invalid");
  const salva = { ...ficha, status: "finalizada", respostas: { c1: "Anotação da avaliação" } };
  mocks.salvar.mockResolvedValue({ data: salva, error: null });
  mocks.gravarCache.mockImplementation((_chave, data) => mocks.consulta.mockReturnValue({ data }));
  fireEvent.click(screen.getByRole("button", { name: "Finalizar avaliação" }));
  await waitFor(() => expect(mocks.gravarCache).toHaveBeenCalledWith(["avaliacao", ficha.id], salva));
  rerender(pagina());
  expect(screen.getByText("Anotação da avaliação")).toBeInTheDocument();
});
