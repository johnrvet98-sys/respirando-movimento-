import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Evolucoes } from "@/components/prontuario/Evolucoes";

const mocks = vi.hoisted(() => ({
  consulta: vi.fn(),
  refetch: vi.fn(),
  invalida: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  upsert: vi.fn(),
  single: vi.fn(),
  enviar: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => queryKey[0] === "evolucoes" ? mocks.consulta() : { data: [] },
  useQueryClient: () => ({ invalidateQueries: mocks.invalida }),
}));
vi.mock("@/lib/queries", () => ({ useProfissionais: () => ({ data: [] }), useSettings: () => ({}) }));
vi.mock("@/lib/session", () => ({ useMe: () => ({ userId: "clinico-teste" }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: mocks.insert, update: mocks.update, upsert: mocks.upsert }) },
}));
vi.mock("@/lib/storage", () => ({ enviarArquivo: mocks.enviar, abrirArquivo: vi.fn() }));
vi.mock("@/components/prontuario/GraficosEvolucao", () => ({ GraficosEvolucao: () => null }));
vi.mock("@/components/prontuario/AssinaturasDoRegistro", () => ({ AssinaturasDoRegistro: () => null }));
vi.mock("@/components/kit", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/kit")>(),
  Modal: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) => (
    open ? <section role="dialog" aria-label={title}>{children}</section> : null
  ),
}));

beforeEach(() => {
  mocks.consulta.mockReturnValue({ data: [], isSuccess: true });
  mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
  mocks.single.mockResolvedValue({ data: { id: "evolucao" }, error: null });
  mocks.enviar.mockImplementation(async (_pasta: string, arquivo: File) => ({ path: `pacientes/teste/${arquivo.name}`, nome: arquivo.name }));
  mocks.upsert.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("mantém a evolução gravada e retenta somente os vínculos de anexo pendentes", async () => {
  mocks.upsert
    .mockResolvedValueOnce({ error: null })
    .mockResolvedValueOnce({ error: { message: "Conexão interrompida" } })
    .mockResolvedValueOnce({ error: null });
  render(<Evolucoes pacienteId="paciente-teste" pacienteNome="Paciente de teste" />);
  fireEvent.click(screen.getByRole("button", { name: "Nova evolução" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Conduta / evolução" }), { target: { value: "Atendimento registrado." } });
  const fotos = [new File(["1"], "primeira.png", { type: "image/png" }), new File(["2"], "segunda.png", { type: "image/png" })];
  fireEvent.change(screen.getByLabelText("Selecionar fotos ou PDF"), { target: { files: fotos } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar evolução" }));

  const reenviar = await screen.findByRole("button", { name: "Reenviar anexos pendentes" });
  expect(screen.getByText("A evolução foi salva. Há 1 anexo pendente.")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Conduta / evolução" })).toHaveValue("Atendimento registrado.");
  expect(mocks.invalida).toHaveBeenCalledWith({ queryKey: ["evolucoes", "paciente-teste"] });
  expect(mocks.invalida).toHaveBeenCalledWith({ queryKey: ["evolucao-anexos", "paciente-teste"] });
  fireEvent.click(reenviar);

  await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.enviar).toHaveBeenCalledTimes(2);
  expect(mocks.upsert.mock.calls.map(([linhas]) => linhas.path)).toEqual([
    "pacientes/teste/primeira.png", "pacientes/teste/segunda.png", "pacientes/teste/segunda.png",
  ]);
  expect(mocks.upsert.mock.calls[2]).toEqual(mocks.upsert.mock.calls[1]);
});

it("indica a falha de consulta e permite refazer a busca de evoluções", () => {
  mocks.consulta.mockReturnValue({ isError: true, refetch: mocks.refetch });
  render(<Evolucoes pacienteId="paciente-teste" pacienteNome="Paciente de teste" />);
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar as evoluções.");
  expect(screen.queryByText("Nenhuma evolução registrada.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(mocks.refetch).toHaveBeenCalledTimes(1);
});

it("protege contra gravação em uma evolução atualizada ou excluída por outro usuário", async () => {
  const versao = "2026-12-15T10:30:00.000Z";
  mocks.consulta.mockReturnValue({ data: [{
    id: "evolucao-existente", data: "2026-12-15", conduta: "Conduta anterior", updated_at: versao, dor_eva: null,
  }], isSuccess: true });
  const eq = vi.fn();
  const is = vi.fn();
  const select = vi.fn(() => ({ maybeSingle: async () => ({ data: null, error: null }) }));
  eq.mockReturnValue({ eq, is });
  is.mockReturnValue({ select });
  mocks.update.mockReturnValue({ eq });
  render(<Evolucoes pacienteId="paciente-teste" pacienteNome="Paciente de teste" />);
  fireEvent.click(screen.getByRole("button", { name: "Editar" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Conduta / evolução" }), { target: { value: "Conduta em edição" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar evolução" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("A evolução mudou ou foi excluída.");
  expect(eq).toHaveBeenCalledWith("updated_at", versao);
  expect(is).toHaveBeenCalledWith("deleted_at", null);
  expect(screen.getByRole("textbox", { name: "Conduta / evolução" })).toHaveValue("Conduta em edição");
  expect(screen.getByRole("button", { name: "Salvar evolução" })).toBeDisabled();
  expect(mocks.enviar).not.toHaveBeenCalled();
});

it("copia o texto da última evolução para a nova, para só ajustar o que mudou", () => {
  mocks.consulta.mockReturnValue({ isSuccess: true, data: [
    { id: "recente", data: "2026-12-28", conduta: "Pilates solo, fortalecimento de core.", updated_at: "v2", dor_eva: 2, profissional_id: null },
    { id: "antiga", data: "2026-12-20", conduta: "Avaliação inicial.", updated_at: "v1", dor_eva: 5, profissional_id: null },
  ] });
  render(<Evolucoes pacienteId="paciente-teste" pacienteNome="Paciente de teste" />);
  fireEvent.click(screen.getByRole("button", { name: "Nova evolução" }));
  fireEvent.click(screen.getByRole("button", { name: "Copiar a última evolução" }));
  expect(screen.getByRole("textbox", { name: "Conduta / evolução" })).toHaveValue("Pilates solo, fortalecimento de core.");
  expect(screen.queryByRole("button", { name: "Copiar a última evolução" })).not.toBeInTheDocument();
});

it("o atalho do agendamento já abre a nova evolução", () => {
  const aoAbrirNova = vi.fn();
  render(<Evolucoes pacienteId="paciente-teste" pacienteNome="Paciente de teste" novaParaAgendamento="0b7c1a2e-1111-4222-8333-123456789abc" aoAbrirNova={aoAbrirNova} />);
  expect(screen.getByRole("dialog", { name: "Nova evolução" })).toBeInTheDocument();
  expect(aoAbrirNova).toHaveBeenCalledOnce();
});
