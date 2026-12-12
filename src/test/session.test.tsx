import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionProvider, useMe } from "@/lib/session";

const { getSession, onAuthStateChange, buscar } = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  buscar: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession, onAuthStateChange },
    from: (tabela: string) => ({
      select: () => ({
        eq: (_campo: string, id: string) => {
          const resultado = buscar(tabela, id);
          return tabela === "user_roles" ? resultado : { maybeSingle: () => resultado };
        },
      }),
    }),
  },
}));

const sessao = (id: string, token = "token-inicial") =>
  ({
    user: { id, email: `${id}@example.invalid` },
    access_token: token,
  }) as Session;

let emitir: (evento: AuthChangeEvent, session: Session | null) => void;

function ObservadorSessao() {
  const me = useMe();
  return (
    <>
      <p data-testid="conta">
        {me.userId ?? "anônimo"} · {me.loading ? "carregando" : me.roles.join(",")}
      </p>
      <p data-testid="token">{me.session?.access_token}</p>
      {!me.loading && me.isStaff && <input aria-label="Rascunho em edição" />}
    </>
  );
}

function montar() {
  const cache = new QueryClient();
  render(
    <QueryClientProvider client={cache}>
      <SessionProvider>
        <ObservadorSessao />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return cache;
}

function pendencia<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((resolve) => {
    resolver = resolve;
  });
  return { promessa, resolver };
}

describe("Isolamento da sessão e da equipe", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getSession.mockResolvedValue({ data: { session: sessao("admin") } });
    onAuthStateChange.mockImplementation((callback: typeof emitir) => {
      emitir = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    buscar.mockImplementation((tabela: string, id: string) =>
      Promise.resolve({
        data: tabela === "user_roles" ? [{ role: id === "admin" ? "admin" : "recepcao" }] : null,
      }),
    );
  });

  afterEach(cleanup);

  it("limpa o cache e reinicia o carregamento antes de exibir uma conta diferente", async () => {
    const cache = montar();
    await waitFor(() => expect(screen.getByTestId("conta")).toHaveTextContent("admin · admin"));
    cache.setQueryData(["consulta-clinica"], "registro sintético em cache");

    const perfil = pendencia<{ data: { role: string }[] }>();
    buscar.mockImplementation((tabela: string) =>
      tabela === "user_roles" ? perfil.promessa : Promise.resolve({ data: null }),
    );

    act(() => emitir("SIGNED_IN", sessao("recepcao")));
    expect(cache.getQueryData(["consulta-clinica"])).toBeUndefined();
    expect(screen.getByTestId("conta")).toHaveTextContent("recepcao · carregando");
    expect(screen.queryByRole("textbox")).toBeNull();

    perfil.resolver({ data: [{ role: "recepcao" }] });
    await waitFor(() =>
      expect(screen.getByTestId("conta")).toHaveTextContent("recepcao · recepcao"),
    );
  });

  it("ignora uma consulta de papéis que conclui após sair da conta", async () => {
    const perfil = pendencia<{ data: { role: string }[] }>();
    buscar.mockImplementation((tabela: string) =>
      tabela === "user_roles" ? perfil.promessa : Promise.resolve({ data: null }),
    );

    montar();
    await waitFor(() => expect(buscar).toHaveBeenCalledWith("user_roles", "admin"));
    act(() => emitir("SIGNED_OUT", null));
    await act(async () => {
      perfil.resolver({ data: [{ role: "admin" }] });
    });

    expect(screen.getByTestId("conta")).toHaveTextContent("anônimo");
    expect(screen.getByTestId("conta")).not.toHaveTextContent("admin");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("preserva o editor e o cache quando a mesma conta renova o token", async () => {
    const cache = montar();
    const editor = await screen.findByRole("textbox", { name: "Rascunho em edição" });
    fireEvent.change(editor, { target: { value: "rascunho local" } });
    cache.setQueryData(["consulta-clinica"], "registro sintético");

    act(() => emitir("TOKEN_REFRESHED", sessao("admin", "token-renovado")));

    expect(screen.getByTestId("token")).toHaveTextContent("token-renovado");
    expect(screen.getByRole("textbox")).toBe(editor);
    expect(editor).toHaveValue("rascunho local");
    expect(cache.getQueryData(["consulta-clinica"])).toBe("registro sintético");
    expect(buscar.mock.calls.filter(([tabela]) => tabela === "user_roles")).toHaveLength(1);
  });

  it("remove o cache quando a mesma conta perde um papel", async () => {
    const cache = montar();
    await waitFor(() => expect(screen.getByTestId("conta")).toHaveTextContent("admin · admin"));
    cache.setQueryData(["consulta-clinica"], "registro sintético");
    buscar.mockImplementation((tabela: string) =>
      Promise.resolve({
        data: tabela === "user_roles" ? [{ role: "recepcao" }] : null,
      }),
    );

    act(() => emitir("USER_UPDATED", sessao("admin")));
    await waitFor(() => expect(screen.getByTestId("conta")).toHaveTextContent("admin · recepcao"));
    expect(cache.getQueryData(["consulta-clinica"])).toBeUndefined();
  });
});
