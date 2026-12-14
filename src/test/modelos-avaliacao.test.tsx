import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_app.avaliacoes";

const { consultar, inserir, editar, filtrar, confirmar } = vi.hoisted(() => ({
  consultar: vi.fn(),
  inserir: vi.fn(),
  editar: vi.fn(),
  filtrar: vi.fn(),
  confirmar: vi.fn(),
}));

vi.mock("@/lib/queries", () => ({ useModelos: consultar }));
vi.mock("@/lib/session", () => ({
  useMe: () => ({ userId: "usuario", roles: ["profissional"], isAdmin: false }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    eq: (campo: string, valor: string) => {
      filtrar(campo, valor);
      return query;
    },
    select: () => query,
    maybeSingle: confirmar,
  };
  return {
    supabase: {
      from: () => ({
        insert: (row: unknown) => {
          inserir(row);
          return query;
        },
        update: (row: unknown) => {
          editar(row);
          return query;
        },
      }),
    },
  };
});

const Modelos = Route.options.component!;

function montarModelos() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Modelos />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  consultar.mockReturnValue({ data: [] });
  confirmar.mockResolvedValue({ data: { id: "ficha" }, error: null });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("pré-visualiza os formatos e salva somente a estrutura da nova ficha", async () => {
  montarModelos();
  fireEvent.click(screen.getByRole("button", { name: "Nova ficha" }));
  const dialogo = within(screen.getByRole("dialog"));
  fireEvent.change(dialogo.getByLabelText("Nome da ficha"), {
    target: { value: "Triagem funcional" },
  });
  const primeira = within(dialogo.getByRole("group", { name: "Pergunta 1" }));
  fireEvent.change(primeira.getByLabelText("Enunciado da pergunta"), {
    target: { value: "Nível de dor" },
  });
  fireEvent.change(primeira.getByLabelText("Formato da resposta"), {
    target: { value: "escala_0_10" },
  });
  fireEvent.click(primeira.getByRole("checkbox", { name: "Permitir observação" }));
  fireEvent.click(primeira.getByRole("checkbox", { name: "Resposta obrigatória" }));

  fireEvent.click(dialogo.getByRole("button", { name: "Adicionar pergunta" }));
  const segunda = within(dialogo.getByRole("group", { name: "Pergunta 2" }));
  expect(segunda.getByLabelText("Enunciado da pergunta")).toHaveFocus();
  fireEvent.change(segunda.getByLabelText("Enunciado da pergunta"), {
    target: { value: "Caminhou hoje?" },
  });
  fireEvent.change(segunda.getByLabelText("Formato da resposta"), { target: { value: "sim_nao" } });
  fireEvent.click(dialogo.getByRole("button", { name: "Prévia" }));
  fireEvent.change(dialogo.getByRole("slider", { name: "Nível de dor" }), {
    target: { value: "8" },
  });
  fireEvent.click(dialogo.getByRole("button", { name: "Sim" }));
  const observacoes = dialogo.getAllByRole("textbox", { name: /Observação/ });
  expect(observacoes).toHaveLength(1);
  fireEvent.change(observacoes[0]!, { target: { value: "Teste de prévia" } });

  fireEvent.click(dialogo.getByRole("button", { name: "Salvar ficha" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(inserir).toHaveBeenCalledOnce();
  const payload = inserir.mock.calls[0]![0];
  expect(payload).toMatchObject({
    nome: "Triagem funcional",
    created_by: "usuario",
    estrutura: [
      {
        campos: [
          { rotulo: "Nível de dor", tipo: "escala_0_10", obrigatorio: true, observacao: true },
          { rotulo: "Caminhou hoje?", tipo: "sim_nao" },
        ],
      },
    ],
  });
  expect(payload).not.toHaveProperty("respostas");
  expect(payload.estrutura[0].campos[1]).not.toHaveProperty("observacao");
});

it("valida as opções e preserva o identificador ao modificar uma pergunta existente", async () => {
  const atualizadoEm = "2026-12-07T13:00:00+00:00";
  consultar.mockReturnValue({
    data: [
      {
        id: "ficha",
        updated_at: atualizadoEm,
        nome: "Triagem",
        categoria: "avaliacao",
        ativo: true,
        estrutura: [
          {
            id: "secao",
            titulo: "Sintomas",
            campos: [{ id: "sintomas", rotulo: "Quando piora?", tipo: "texto", observacao: true }],
          },
        ],
      },
    ],
  });
  montarModelos();
  fireEvent.click(screen.getByRole("button", { name: "Editar" }));
  const dialogo = within(screen.getByRole("dialog"));
  const observacao = dialogo.getByRole("checkbox", { name: "Permitir observação" });
  expect(observacao).toBeChecked();
  fireEvent.click(observacao);
  fireEvent.change(dialogo.getByLabelText("Formato da resposta"), {
    target: { value: "multipla_escolha" },
  });
  fireEvent.click(dialogo.getByRole("button", { name: "Salvar ficha" }));
  expect(dialogo.getByRole("alert")).toHaveTextContent("Inclua pelo menos uma opção de resposta.");
  expect(editar).not.toHaveBeenCalled();

  fireEvent.change(dialogo.getByLabelText("Opções, uma por linha"), {
    target: { value: "Caminhada\n\n Repouso \nCaminhada" },
  });
  fireEvent.click(dialogo.getByRole("button", { name: "Prévia" }));
  expect(dialogo.getAllByRole("button", { name: "Caminhada" })).toHaveLength(1);
  expect(dialogo.queryByRole("textbox", { name: /Observação/ })).not.toBeInTheDocument();
  fireEvent.click(dialogo.getByRole("button", { name: "Salvar ficha" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(editar).toHaveBeenCalledWith(
    expect.objectContaining({
      estrutura: [
        {
          id: "secao",
          titulo: "Sintomas",
          campos: [
            {
              id: "sintomas",
              rotulo: "Quando piora?",
              tipo: "multipla_escolha",
              opcoes: ["Caminhada", "Repouso"],
            },
          ],
        },
      ],
    }),
  );
  expect(filtrar.mock.calls).toEqual([
    ["id", "ficha"],
    ["updated_at", atualizadoEm],
  ]);
});
