import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_app.pacientes.$id";

const mocks = vi.hoisted(() => ({ buscar: vi.fn(), navegar: vi.fn() }));

vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useNavigate: () => mocks.navegar,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ isClinico: true, userId: "equipe-1" }) }));
vi.mock("@/lib/queries", async (original) => ({
  ...await original<typeof import("@/lib/queries")>(),
  useModelos: () => ({ data: [], isPending: false }),
  useProfissionais: () => ({ data: [] }),
  useSettings: () => ({ data: null }),
}));
vi.mock("@/components/AgendamentoModal", () => ({ AgendamentoModal: () => null }));
vi.mock("@/components/EnviarFichaModal", () => ({ EnviarFichaModal: () => null }));
vi.mock("@/components/FotoPerfilPaciente", () => ({ FotoPerfilPaciente: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        abortSignal: () => query,
        maybeSingle: () => Promise.resolve(mocks.buscar(tabela)),
        then: (resolver: (valor: unknown) => void) => resolver(mocks.buscar(tabela)),
      };
      return query;
    },
  },
}));

const Cadastro = Route.options.component!;
const paciente = { id: "paciente-1", nome: "Paciente de teste", telefone: null, data_nascimento: null };
const falha = { data: null, error: { message: "Sem conexão" } };

beforeEach(() => {
  vi.spyOn(Route, "useParams").mockReturnValue({ id: paciente.id });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mocks.buscar.mockReset();
});

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><Cadastro /></QueryClientProvider>);
}

it("oferece nova tentativa quando falha a consulta das avaliações", async () => {
  vi.spyOn(Route, "useSearch").mockReturnValue({ aba: "avaliacoes" });
  let avaliacoes = falha as { data: unknown; error: { message: string } | null };
  mocks.buscar.mockImplementation((tabela: string) => {
    if (tabela === "pacientes") return { data: paciente, error: null };
    if (tabela === "avaliacoes") return avaliacoes;
    return { data: [], error: null };
  });
  montar();

  const painel = await screen.findByRole("tabpanel", { name: "Fichas de avaliação" });
  expect(await within(painel).findByRole("alert")).toHaveTextContent("Não foi possível carregar as avaliações");
  expect(within(painel).queryByText(/nenhuma avaliação/i)).toBeNull();

  avaliacoes = { data: [{ id: "avaliacao-1", modelo_nome: "Avaliação inicial", data: "2026-02-03", status: "finalizada" }], error: null };
  fireEvent.click(within(painel).getByRole("button", { name: "Tentar novamente" }));
  expect(await within(painel).findByText("Avaliação inicial")).toBeInTheDocument();
});

it("separa os próximos atendimentos do histórico sem repetir entradas", async () => {
  vi.spyOn(Route, "useSearch").mockReturnValue({ aba: "agenda" });
  mocks.buscar.mockImplementation((tabela: string) => {
    if (tabela === "pacientes") return { data: paciente, error: null };
    return {
      data: [
        { id: "ag-2", inicio: "2099-07-12T13:00:00Z", status: "agendado", servicos: { nome: "Atendimento futuro" } },
        { id: "ag-1", inicio: "2000-01-01T14:00:00Z", status: "compareceu", servicos: { nome: "Atendimento anterior" } },
      ],
      error: null,
    };
  });
  montar();

  const painel = await screen.findByRole("tabpanel", { name: "Agenda" });
  expect(await within(painel).findByText(/atendimento anterior/i)).toBeInTheDocument();
  expect(within(painel).getAllByText(/atendimento futuro/i)).toHaveLength(1);
  expect(screen.getByText("1 sessão")).toBeInTheDocument();
});
