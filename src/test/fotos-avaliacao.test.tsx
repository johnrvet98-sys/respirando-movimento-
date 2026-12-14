import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FotosAvaliacao } from "@/components/avaliacao/FotosAvaliacao";

const mocks = vi.hoisted(() => ({
  useMe: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  like: vi.fn(),
  order: vi.fn(),
  upsert: vi.fn(),
  enviar: vi.fn(),
  assinar: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ useMe: mocks.useMe }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/lib/storage", () => ({ enviarArquivo: mocks.enviar, urlAssinada: mocks.assinar }));

const pasta = "pacientes/paciente/avaliacoes/ficha";
const path = `${pasta}/registro.png`;
const nome = "registro.png";

function abrirFicha() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(
    <QueryClientProvider client={client}>
      <FotosAvaliacao pacienteId="paciente" avaliacaoId="ficha" />
    </QueryClientProvider>,
  );
}

function selecionar(arquivo: File) {
  fireEvent.change(screen.getByLabelText("Selecionar foto da ficha"), { target: { files: [arquivo] } });
}

beforeEach(() => {
  mocks.useMe.mockReturnValue({ isClinico: true, userId: "clinico" });
  mocks.from.mockReturnValue({ select: mocks.select, upsert: mocks.upsert });
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ eq: mocks.eq, like: mocks.like });
  mocks.like.mockReturnValue({ order: mocks.order });
  mocks.order.mockResolvedValue({ data: [], error: null });
  mocks.enviar.mockResolvedValue({ path, nome });
  mocks.upsert.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("vincula a foto já enviada ao repetir a operação após uma falha no vínculo", async () => {
  mocks.upsert.mockResolvedValueOnce({ error: { message: "Conexão interrompida" } });
  abrirFicha();
  await screen.findByText("Nenhuma foto adicionada a esta ficha.");

  const arquivo = new File(["foto"], nome, { type: "image/png" });
  selecionar(arquivo);
  const tentarNovamente = await screen.findByRole("button", { name: "Tentar adicionar foto novamente" });
  expect(screen.getByRole("alert")).toHaveTextContent("falta vinculá-la à ficha");
  expect(screen.getByRole("button", { name: "Adicionar foto" })).toBeDisabled();
  fireEvent.click(tentarNovamente);

  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Adicionar foto" })).toBeEnabled();
  expect(mocks.enviar).toHaveBeenCalledExactlyOnceWith(pasta, arquivo);
  expect(mocks.upsert).toHaveBeenCalledTimes(2);
  expect(mocks.upsert).toHaveBeenLastCalledWith({
    paciente_id: "paciente", categoria: "foto", nome, path, mime: "image/png", tamanho: 4, created_by: "clinico",
  }, { onConflict: "path", ignoreDuplicates: true });
  expect(mocks.upsert.mock.calls[0]).toEqual(mocks.upsert.mock.calls[1]);
});

it("rejeita arquivos vazios, acima do limite ou em formato não aceito antes do envio", async () => {
  abrirFicha();
  await screen.findByText("Nenhuma foto adicionada a esta ficha.");
  selecionar(new File([], nome, { type: "image/png" }));
  expect(screen.getByRole("alert")).toHaveTextContent("até 20 MB");

  const grande = new File(["foto"], nome, { type: "image/png" });
  Object.defineProperty(grande, "size", { value: 20 * 1024 * 1024 + 1 });
  selecionar(grande);
  expect(screen.getByRole("alert")).toHaveTextContent("até 20 MB");

  selecionar(new File(["pdf"], "arquivo.pdf", { type: "application/pdf" }));
  expect(screen.getByRole("alert")).toHaveTextContent("JPEG, PNG, WebP ou AVIF");
  expect(mocks.enviar).not.toHaveBeenCalled();
  expect(mocks.upsert).not.toHaveBeenCalled();
});

it("consulta apenas a pasta da ficha e conserva as fotos disponíveis se uma assinatura falhar", async () => {
  const segunda = `${pasta}/pendente.png`;
  mocks.order.mockResolvedValue({ data: [
    { id: "foto1", path, nome, created_at: "2026-11-20T12:00:00Z" },
    { id: "foto2", path: segunda, nome: "pendente.png", created_at: "2026-11-20T12:01:00Z" },
  ], error: null });
  const url = "https://storage.example.test/object/sign/registro.png?token=temporario";
  mocks.assinar.mockResolvedValueOnce(url).mockRejectedValueOnce(new Error("Tempo limite"));
  abrirFicha();

  expect(await screen.findByRole("link", { name: `Abrir foto ${nome}` })).toHaveAttribute("href", url);
  expect(screen.getByRole("img", { name: nome })).toHaveAttribute("referrerpolicy", "no-referrer");
  expect(screen.getByRole("button", { name: "Atualizar fotos" })).toBeEnabled();
  expect(screen.queryByRole("link", { name: "Abrir foto pendente.png" })).not.toBeInTheDocument();
  expect(mocks.from).toHaveBeenCalledWith("paciente_arquivos");
  expect(mocks.eq).toHaveBeenCalledWith("paciente_id", "paciente");
  expect(mocks.eq).toHaveBeenCalledWith("categoria", "foto");
  expect(mocks.like).toHaveBeenCalledWith("path", `${pasta}/%`);
  expect(mocks.assinar.mock.calls).toEqual([[path], [segunda]]);
});

it("omite as fotos e não consulta o armazenamento para usuários sem perfil clínico", () => {
  mocks.useMe.mockReturnValue({ isClinico: false, userId: "recepcao" });
  abrirFicha();

  expect(screen.queryByRole("heading", { name: "Fotos da ficha" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Adicionar foto" })).not.toBeInTheDocument();
  expect(mocks.from).not.toHaveBeenCalled();
  expect(mocks.assinar).not.toHaveBeenCalled();
});
