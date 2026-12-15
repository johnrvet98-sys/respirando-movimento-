import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EnviarFichaModal } from "@/components/EnviarFichaModal";

const { inserir, gravar, enviar, erroToast, infoToast } = vi.hoisted(() => ({
  inserir: vi.fn(), gravar: vi.fn(), enviar: vi.fn(), erroToast: vi.fn(), infoToast: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: inserir }) },
}));
vi.mock("@/lib/queries", () => ({
  useModelos: () => ({ data: [{ id: "modelo", nome: "Avaliação", permite_link_publico: true }] }),
  useSettings: () => ({ data: { nome: "Clínica de Teste" } }),
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ userId: "usuario" }) }));
vi.mock("@/lib/whatsapp.functions", () => ({ enviarWhatsApp: enviar }));
vi.mock("sonner", () => ({ toast: { error: erroToast, info: infoToast, success: vi.fn() } }));

const destino = { pacienteId: "paciente", nome: "Pessoa de Teste", telefone: "31912345678" };
const token = "e".repeat(48);
const url = `${window.location.origin}/ficha/${token}`;

function abrir(onClose = vi.fn()) {
  inserir.mockReturnValue({ select: () => ({ single: gravar }) });
  const tela = render(<EnviarFichaModal open destino={destino} onClose={onClose} />);
  return { ...tela, onClose };
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("libera a geração após falha e impede duplicatas enquanto grava", async () => {
  let confirmar!: () => void;
  gravar.mockRejectedValueOnce(new Error("conexão interrompida")).mockImplementationOnce(() => new Promise((resolve) => {
    confirmar = () => resolve({ data: { token }, error: null });
  }));
  const { onClose } = abrir();
  fireEvent.click(screen.getByRole("button", { name: "Gerar link" }));
  await waitFor(() => expect(erroToast).toHaveBeenCalledWith("conexão interrompida"));
  fireEvent.click(screen.getByRole("button", { name: "Gerar link" }));
  fireEvent.click(screen.getByRole("button", { name: "Gerando link…" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
  expect(inserir).toHaveBeenCalledTimes(2);
  await act(async () => confirmar());
  expect(await screen.findByRole("textbox", { name: "Link da ficha" })).toHaveValue(url);
});

it("preserva o link ao personalizar a mensagem e oferece cópia manual", async () => {
  gravar.mockResolvedValueOnce({ data: { token }, error: null });
  enviar.mockResolvedValueOnce({ ok: false, error: "Envio indisponível" });
  vi.stubGlobal("navigator", Object.create(window.navigator, {
    clipboard: { value: { writeText: vi.fn().mockRejectedValue(new Error("sem permissão")) } },
  }));
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Gerar link" }));
  const campo = await screen.findByRole<HTMLInputElement>("textbox", { name: "Link da ficha" });
  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));
  await waitFor(() => expect(campo).toHaveFocus());
  expect(campo.selectionEnd).toBe(url.length);
  expect(infoToast).toHaveBeenCalledWith("Link selecionado para copiar manualmente.");

  fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), { target: { value: "Pode preencher esta ficha?" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar pelo sistema" }));
  await waitFor(() => expect(erroToast).toHaveBeenCalledWith("Envio indisponível"));
  expect(enviar).toHaveBeenCalledWith({ data: expect.objectContaining({ texto: `Pode preencher esta ficha?\n\n${url}` }) });
  expect(campo).toHaveValue(url);
});
