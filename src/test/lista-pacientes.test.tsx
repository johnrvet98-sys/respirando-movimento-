import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { Route } from "@/routes/_app.pacientes.index";

const mocks = vi.hoisted(() => ({
  sessao: { userId: "equipe-1", isStaff: true, isClinico: true },
  consulta: vi.fn(),
  navegar: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useNavigate: () => mocks.navegar,
}));
vi.mock("@/lib/session", () => ({ useMe: () => mocks.sessao }));
vi.mock("@/components/PacienteFormModal", () => ({ PacienteFormModal: () => null }));
vi.mock("@/components/ImportarFichasModal", () => ({ ImportarFichasModal: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      let inicio = 0;
      const termos: string[] = [];
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        abortSignal: () => query,
        range: (pagina: number) => { inicio = pagina; return query; },
        or: (filtro: string) => { termos.push(filtro); return query; },
        then: (resolver: (valor: unknown) => void) => resolver(mocks.consulta(inicio, termos)),
      };
      return query;
    },
  },
}));

const Lista = Route.options.component!;

beforeEach(() => {
  mocks.sessao.userId = "equipe-1";
  vi.spyOn(Route, "useSearch").mockReturnValue({});
  mocks.consulta.mockImplementation((inicio: number, termos: string[]) => ({
    data: [{
      id: "teste",
      nome: termos.length ? (inicio ? "Paciente na página seguinte" : "Paciente na primeira página") : "Paciente sem filtro",
      telefone: "31988880000",
      telefone_e164: null,
      data_nascimento: null,
      created_at: "2026-01-01T10:00:00Z",
    }],
    count: 50,
    error: null,
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mocks.consulta.mockReset();
});

function montar(client: QueryClient) {
  return render(<QueryClientProvider client={client}><Lista /></QueryClientProvider>);
}

it("recupera a busca e a página quando a lista é reaberta pela mesma conta", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const primeiraVisita = montar(client);
  await screen.findByText("Paciente sem filtro");
  const busca = screen.getByRole("textbox", { name: "Buscar pacientes" });
  fireEvent.change(busca, { target: { value: "Silva" } });
  fireEvent.keyDown(busca, { key: "Enter" });
  await screen.findByText("Paciente na primeira página");
  fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
  await screen.findByText("Paciente na página seguinte");
  primeiraVisita.unmount();

  const retorno = montar(client);
  expect(screen.getByRole("textbox", { name: "Buscar pacientes" })).toHaveValue("Silva");
  await screen.findByText("Paciente na página seguinte");
  expect(mocks.consulta).toHaveBeenCalledWith(25, ['nome.imatch."s[iíìîï]lv[aáàâãä]",apelido.imatch."s[iíìîï]lv[aáàâãä]"']);

  retorno.unmount();
  mocks.sessao.userId = "equipe-2";
  montar(client);
  expect(screen.getByRole("textbox", { name: "Buscar pacientes" })).toHaveValue("");
  await screen.findByText("Paciente sem filtro");
});

it("volta à primeira página se a página preservada deixou de existir", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["lista-pacientes-navegacao", "equipe-1"], { termo: "Silva", pagina: 3 });
  mocks.consulta.mockReturnValueOnce({ data: null, count: null, error: { code: "PGRST103" } });
  montar(client);

  expect(await screen.findByText("Nenhum paciente nesta página.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ir à primeira página" }));
  await screen.findByText("Paciente na primeira página");
  expect(screen.getByRole("textbox", { name: "Buscar pacientes" })).toHaveValue("Silva");
});
