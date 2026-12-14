import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ComprovanteServico } from "@/components/ComprovanteServico";

const { imprimir } = vi.hoisted(() => ({ imprimir: vi.fn() }));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: [{ id: "atendimento", inicio: "2026-12-12T13:00:00Z", servicos: { nome: "Fisioterapia", valor: 150 } }],
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/queries", () => ({ useSettings: () => ({ data: { nome: "Respirando Movimento" } }) }));
vi.mock("@/lib/print", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/print")>(),
  imprimir,
}));

afterEach(() => {
  cleanup();
  imprimir.mockClear();
});

it("libera impressão e WhatsApp mediante confirmação do recebimento", () => {
  render(<ComprovanteServico paciente={{
    id: "paciente-ficticio", nome: "Paciente fictício", cpf: null, telefone: null,
    telefone_e164: "5531999990000", consentimento_whatsapp_at: "2026-12-12",
  }} />);
  const botao = screen.getByRole("button", { name: "Imprimir / PDF" });
  expect(botao).toBeDisabled();

  fireEvent.change(screen.getByLabelText("Atendimento realizado"), { target: { value: "atendimento" } });
  expect(screen.getByLabelText("Valor recebido (R$)")).toHaveValue("150");
  expect(botao).toBeDisabled();

  fireEvent.click(screen.getByRole("checkbox", { name: "Confirmo que este valor foi recebido" }));
  expect(botao).toBeEnabled();
  expect(decodeURIComponent(screen.getByRole("link", { name: "Abrir no WhatsApp" }).getAttribute("href") ?? "")).toContain("Recibo de serviço");
  fireEvent.click(botao);
  expect(imprimir).toHaveBeenCalledWith(expect.objectContaining({
    titulo: "Recibo de serviço",
    corpoHtml: expect.stringContaining("Confirmamos o recebimento"),
  }));

  fireEvent.change(screen.getByLabelText("Valor recebido (R$)"), { target: { value: "90,50" } });
  expect(botao).toBeDisabled();
  expect(screen.queryByRole("link", { name: "Abrir no WhatsApp" })).toBeNull();
});
