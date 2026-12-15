import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FotoPerfilPaciente } from "@/components/FotoPerfilPaciente";

const mocks = vi.hoisted(() => ({ bucket: vi.fn(), upload: vi.fn(), assinar: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: mocks.bucket } } }));
vi.mock("@/lib/storage", () => ({ urlAssinada: mocks.assinar }));

const caminho = "pacientes/paciente-teste/perfil/avatar";
const url = "https://storage.example.test/object/sign/avatar?token=temporario";

function abrir() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function perfil(pacienteId: string, nome: string) {
    return (
      <QueryClientProvider client={cliente}>
        <FotoPerfilPaciente key={pacienteId} pacienteId={pacienteId} nome={nome} />
      </QueryClientProvider>
    );
  }
  const tela = render(perfil("paciente-teste", "Paciente de teste"));
  return { trocarPaciente: () => tela.rerender(perfil("outro-paciente", "Outro paciente")) };
}

function selecionar(acao: RegExp, arquivo: File) {
  fireEvent.change(screen.getByLabelText(acao, { selector: "input[type=file]" }), { target: { files: [arquivo] } });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.bucket.mockReturnValue({ upload: mocks.upload });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.assinar.mockResolvedValue(null);
});

afterEach(cleanup);

it("adiciona e substitui a foto no mesmo caminho privado do paciente", async () => {
  mocks.assinar.mockResolvedValueOnce(null).mockResolvedValueOnce(url).mockResolvedValueOnce(`${url}-nova`);
  abrir();
  await waitFor(() => expect(mocks.assinar.mock.lastCall?.[0]).toBe(caminho));

  const foto = new File(["imagem"], "perfil.png", { type: "image/png" });
  selecionar(/adicionar foto/i, foto);
  expect(await screen.findByRole("img")).toHaveAttribute("src", url);
  expect(screen.getByRole("img")).toHaveAttribute("referrerpolicy", "no-referrer");

  const substituta = new File(["outra imagem"], "perfil.jpg", { type: "image/jpeg" });
  selecionar(/trocar foto/i, substituta);
  await waitFor(() => expect(screen.getByRole("img")).toHaveAttribute("src", `${url}-nova`));
  expect(mocks.bucket).toHaveBeenCalledWith("arquivos");
  expect(mocks.upload).toHaveBeenNthCalledWith(1, caminho, foto, { upsert: true, contentType: "image/png", cacheControl: "0" });
  expect(mocks.upload).toHaveBeenNthCalledWith(2, caminho, substituta, { upsert: true, contentType: "image/jpeg", cacheControl: "0" });
});

it("conserva a foto existente quando a substituição falha", async () => {
  mocks.assinar.mockResolvedValue(url);
  mocks.upload.mockResolvedValue({ error: { message: "Falha temporária" } });
  abrir();
  await screen.findByRole("img");

  selecionar(/trocar foto/i, new File(["imagem"], "nova.png", { type: "image/png" }));
  await screen.findByRole("alert");
  expect(screen.getByRole("img")).toHaveAttribute("src", url);
  expect(screen.getByLabelText(/trocar foto/i, { selector: "input[type=file]" })).toBeEnabled();
});

it("rejeita formatos diferentes de imagem e arquivos maiores que 20 MB", async () => {
  abrir();
  await waitFor(() => expect(mocks.assinar).toHaveBeenCalled());

  selecionar(/adicionar foto/i, new File(["documento"], "arquivo.pdf", { type: "application/pdf" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/JPEG|JPG/);

  const grande = new File(["imagem"], "grande.webp", { type: "image/webp" });
  Object.defineProperty(grande, "size", { value: 20 * 1024 * 1024 + 1 });
  selecionar(/adicionar foto/i, grande);
  expect(screen.getByRole("alert")).toHaveTextContent("20 MB");
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("exibe o controle para adicionar foto ao abrir outro paciente sem foto", async () => {
  mocks.assinar.mockResolvedValueOnce(url);
  const { trocarPaciente } = abrir();
  expect(await screen.findByRole("img")).toHaveAttribute("src", url);

  trocarPaciente();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(await screen.findByLabelText(/adicionar foto/i, { selector: "input[type=file]" })).toBeEnabled();
  await waitFor(() => expect(mocks.assinar.mock.lastCall?.[0]).toBe("pacientes/outro-paciente/perfil/avatar"));
});
