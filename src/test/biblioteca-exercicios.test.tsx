import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BibliotecaClinica } from "@/components/AssistenteClinico";
import type { AssistenteBibliotecaRow } from "@/integrations/supabase/types";

const banco = vi.hoisted(() => ({
  fichas: [] as AssistenteBibliotecaRow[],
  insert: vi.fn(),
  update: vi.fn(),
  filtro: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: async () => ({ data: banco.fichas, error: null }) }),
      insert: banco.insert,
      update: banco.update,
    }),
  },
}));
vi.mock("@/lib/session", () => ({
  useMe: () => ({ isClinico: true, isAdmin: false, userId: "clinico" }),
}));
vi.mock("@/lib/assistente-clinico", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/assistente-clinico")>(),
  inventario: {},
}));

afterEach(() => {
  cleanup();
  banco.fichas = [];
  vi.resetAllMocks();
});

function abrirBiblioteca(categoria: "Exercícios" | "Protocolos" = "Exercícios") {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cliente}><BibliotecaClinica categoria={categoria} /></QueryClientProvider>);
}

it("cria e edita as perguntas do exercício sem persistir respostas da prévia nem mudar seu estado", async () => {
  banco.insert.mockImplementation(async (dados) => {
    banco.fichas = [{
      ...dados,
      id: "exercicio",
      estado: "rascunho",
      created_by: "clinico",
      versao_edicao: 1,
    }];
    return { error: null };
  });
  banco.filtro.mockReturnValue({
    eq: banco.filtro,
    select: () => ({
      maybeSingle: () => ({ data: { id: "exercicio" }, error: null }),
    }),
  });
  banco.update.mockImplementation((dados) => {
    banco.fichas = banco.fichas.map((ficha) => ({ ...ficha, ...dados, versao_edicao: 2 }));
    return { eq: banco.filtro };
  });

  abrirBiblioteca();
  fireEvent.click(screen.getByRole("button", { name: "Novo rascunho" }));
  const novo = screen.getByRole("dialog", { name: "Novo rascunho" });
  fireEvent.change(within(novo).getByLabelText("Nome do exercício"), { target: { value: "Exercício de teste" } });
  fireEvent.change(within(novo).getByLabelText("Região"), { target: { value: "Joelho" } });
  fireEvent.click(within(novo).getByRole("button", { name: "Adicionar pergunta" }));
  fireEvent.change(within(novo).getByLabelText("Enunciado da pergunta"), { target: { value: "Como está a dor?" } });
  fireEvent.change(within(novo).getByLabelText("Formato da resposta"), { target: { value: "escala_0_10" } });
  fireEvent.click(within(novo).getByLabelText("Permitir observação"));
  fireEvent.click(within(novo).getByText("Prévia das perguntas"));
  fireEvent.change(within(novo).getByRole("slider"), { target: { value: "6" } });
  fireEvent.change(within(novo).getByRole("textbox", { name: /Observação.*Como está a dor/ }), { target: { value: "Resposta temporária" } });
  fireEvent.click(within(novo).getByRole("button", { name: "Salvar rascunho" }));

  await waitFor(() => expect(banco.insert).toHaveBeenCalledWith({
    categoria: "Exercícios", regiao: "Joelho", titulo: "Exercício de teste", referencia: "",
    conteudo: {
      "Perguntas do exercício": [{ id: expect.any(String), rotulo: "Como está a dor?", tipo: "escala_0_10", observacao: true }],
    },
  }));
  fireEvent.click(await screen.findByText("Exercício de teste", { selector: "summary" }));
  fireEvent.click(await screen.findByRole("button", { name: "Editar rascunho" }));
  const editar = screen.getByRole("dialog", { name: "Editar rascunho" });
  expect(within(editar).getByLabelText("Enunciado da pergunta")).toHaveValue("Como está a dor?");
  expect(within(editar).getByLabelText("Permitir observação")).toBeChecked();
  fireEvent.change(within(editar).getByLabelText("Formato da resposta"), { target: { value: "sim_nao" } });
  fireEvent.click(within(editar).getByLabelText("Permitir observação"));
  fireEvent.click(within(editar).getByRole("button", { name: "Salvar rascunho" }));

  await waitFor(() => expect(banco.update).toHaveBeenCalledWith(expect.objectContaining({
    conteudo: { "Perguntas do exercício": [{ id: expect.any(String), rotulo: "Como está a dor?", tipo: "sim_nao" }] },
  })));
  expect(banco.filtro.mock.calls).toEqual([["id", "exercicio"], ["estado", "rascunho"], ["versao_edicao", 1]]);
});

it("mantém o editor e o título dos outros módulos", () => {
  abrirBiblioteca("Protocolos");
  fireEvent.click(screen.getByRole("button", { name: "Novo rascunho" }));
  expect(screen.getByLabelText("Título")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Adicionar pergunta" })).not.toBeInTheDocument();
});
