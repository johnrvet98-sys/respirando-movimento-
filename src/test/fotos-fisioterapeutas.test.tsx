import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_app.fisioterapeutas";

const mocks = vi.hoisted(() => ({
  sessao: { isAdmin: true, userId: "equipe-teste" },
  profissionais: [] as { id: string; user_id: string | null; nome: string; ativo: boolean; cor: string; foto_path: string | null }[],
  inserir: vi.fn(),
  atualizar: vi.fn(),
  upload: vi.fn(),
  urlAssinada: vi.fn(),
  bucket: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ useMe: () => mocks.sessao, ROLE_LABEL: {} }));
vi.mock("@/lib/queries", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/queries")>(),
  useProfissionais: () => ({ data: mocks.profissionais }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => ({
      select: () => ({
        then: (resolver: (valor: { data: unknown[] }) => void) => resolver({ data: [] }),
        order: async () => ({ data: [] }),
      }),
      insert: (valores: unknown) => ({ select: () => ({ single: () => mocks.inserir(tabela, valores) }) }),
      update: (valores: unknown) => ({
        eq: (_coluna: string, id: string) => ({
          select: () => ({ single: () => mocks.atualizar(tabela, id, valores) }),
        }),
      }),
    }),
    storage: { from: (bucket: string) => {
      mocks.bucket(bucket);
      return { upload: mocks.upload, createSignedUrl: mocks.urlAssinada };
    } },
  },
}));

const Fisioterapeutas = Route.options.component!;

function montar() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Fisioterapeutas />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.sessao.isAdmin = true;
  mocks.profissionais = [];
  mocks.inserir.mockResolvedValue({ data: { id: "fisio-teste" }, error: null });
  mocks.atualizar.mockResolvedValue({ data: { id: "fisio-teste" }, error: null });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.urlAssinada.mockResolvedValue({ data: { signedUrl: "https://exemplo.test/foto-assinada" } });
  class URLComPreview extends URL {
    static override createObjectURL = vi.fn(() => "blob:foto-teste");
    static override revokeObjectURL = vi.fn();
  }
  vi.stubGlobal("URL", URLComPreview);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("exibe a prévia antes de cadastrar e reaproveita o upload se o vínculo precisar ser repetido", async () => {
  mocks.atualizar.mockResolvedValueOnce({ data: null, error: { message: "Vínculo temporariamente indisponível" } });
  montar();
  fireEvent.click(screen.getByRole("button", { name: "Novo fisioterapeuta" }));
  const modal = within(screen.getByRole("dialog"));
  fireEvent.change(modal.getByRole("textbox", { name: "Nome completo" }), { target: { value: "Fisioterapeuta de teste" } });
  const png = new File(["foto fictícia"], "foto-teste.png", { type: "image/png" });
  fireEvent.change(modal.getByLabelText("Adicionar foto"), { target: { files: [png] } });
  expect(await modal.findByRole("img", { name: "Prévia da foto" })).toHaveAttribute("src", "blob:foto-teste");
  expect(mocks.upload).not.toHaveBeenCalled();

  fireEvent.click(modal.getByRole("button", { name: "Salvar" }));
  const repetir = await modal.findByRole("button", { name: "Tentar salvar foto novamente" });
  expect(modal.getByRole("alert")).toHaveTextContent("O cadastro foi salvo");
  expect(mocks.inserir).toHaveBeenCalledWith("profissionais", expect.objectContaining({ nome: "Fisioterapeuta de teste" }));
  expect(mocks.bucket).toHaveBeenCalledWith("arquivos");
  expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^profissionais\/fisio-teste\/.+-foto-teste\.png$/), png, { contentType: "image/png", upsert: false });
  const path = mocks.upload.mock.calls[0]![0];
  fireEvent.click(repetir);

  expect(await modal.findByLabelText("Trocar foto")).toBeEnabled();
  expect(mocks.inserir).toHaveBeenCalledTimes(1);
  expect(mocks.upload).toHaveBeenCalledTimes(1);
  expect(mocks.atualizar).toHaveBeenCalledTimes(2);
  expect(mocks.atualizar).toHaveBeenLastCalledWith("profissionais", "fisio-teste", { foto_path: path });
  await waitFor(() => expect(mocks.urlAssinada).toHaveBeenCalledWith(path, 600));
});

it("oferece o acesso à foto ao titular e recusa arquivos que não são imagens válidas", async () => {
  mocks.sessao.isAdmin = false;
  mocks.profissionais = [
    { id: "proprio", user_id: "equipe-teste", nome: "Fisioterapeuta titular", ativo: true, cor: "#0784CC", foto_path: null },
    { id: "outra-pessoa", user_id: "outro-usuario", nome: "Outro fisioterapeuta", ativo: true, cor: "#0784CC", foto_path: null },
  ];
  montar();
  expect(screen.getByText("Outro fisioterapeuta")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar foto" }));
  const modal = within(screen.getByRole("dialog", { name: "Foto de perfil · Fisioterapeuta titular" }));
  const arquivo = new File(["documento fictício"], "arquivo.pdf", { type: "application/pdf" });
  fireEvent.change(modal.getByLabelText("Adicionar foto"), { target: { files: [arquivo] } });
  expect(await modal.findByRole("alert")).toHaveTextContent("Escolha uma imagem");
  expect(mocks.upload).not.toHaveBeenCalled();
});
