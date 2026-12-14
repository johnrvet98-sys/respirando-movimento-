import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ComprovanteServico } from "@/components/ComprovanteServico";

const { imprimir, buscar } = vi.hoisted(() => ({ imprimir: vi.fn(), buscar: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const consulta = {
        select: () => consulta,
        eq: () => consulta,
        order: () => consulta,
        range: (inicio: number, fim: number) => ({ abortSignal: () => buscar(inicio, fim) }),
      };
      return consulta;
    },
  },
}));
vi.mock("@/lib/queries", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/queries")>(),
  useSettings: () => ({ data: { nome: "Respirando Movimento" } }),
}));
vi.mock("@/lib/print", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/print")>(),
  imprimir,
}));

afterEach(() => {
  cleanup();
  imprimir.mockClear();
  buscar.mockReset();
});

const atendimento = { id: "atendimento", inicio: "2026-12-12T13:00:00Z", servicos: { nome: "Fisioterapia", valor: 150 } };

function abrirRecibo() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ComprovanteServico paciente={{
        id: "paciente-ficticio", nome: "Paciente fictício", cpf: null, telefone: null,
        telefone_e164: "5531999990000", consentimento_whatsapp_at: "2026-12-12",
      }} />
    </QueryClientProvider>,
  );
}

it("libera impressão e WhatsApp mediante confirmação do recebimento de um valor colado", async () => {
  buscar.mockResolvedValueOnce({ data: [atendimento], error: null });
  abrirRecibo();
  const botao = screen.getByRole("button", { name: "Imprimir / PDF" });
  expect(botao).toBeDisabled();

  await screen.findByRole("option", { name: /Fisioterapia/ });
  fireEvent.change(screen.getByLabelText("Atendimento realizado"), { target: { value: "atendimento" } });
  const campoValor = screen.getByLabelText("Valor recebido (R$)");
  expect(campoValor).toHaveValue("150");
  fireEvent.change(campoValor, { target: { value: "1,250" } });
  expect(campoValor).toHaveAttribute("aria-invalid", "true");
  expect(campoValor).toHaveAccessibleDescription("Informe um valor como 1.250,50.");
  fireEvent.change(campoValor, { target: { value: "R$\u00A01.250,50" } });
  expect(campoValor).not.toHaveAttribute("aria-invalid");
  expect(botao).toBeDisabled();

  fireEvent.click(screen.getByRole("checkbox", { name: "Confirmo que este valor foi recebido" }));
  expect(botao).toBeEnabled();
  expect(decodeURIComponent(screen.getByRole("link", { name: "Abrir no WhatsApp" }).getAttribute("href") ?? "")).toContain("Recibo de serviço");
  fireEvent.click(botao);
  expect(imprimir).toHaveBeenCalledWith(expect.objectContaining({
    titulo: "Recibo de serviço",
    corpoHtml: expect.stringContaining("1.250,50"),
  }));

  fireEvent.change(screen.getByLabelText("Valor recebido (R$)"), { target: { value: "90,50" } });
  expect(botao).toBeDisabled();
  expect(screen.queryByRole("link", { name: "Abrir no WhatsApp" })).toBeNull();
});

it("mantém a seleção quando falha o carregamento e permite abrir um atendimento mais antigo após tentar de novo", async () => {
  const primeiros = Array.from({ length: 51 }, (_, indice) => ({ ...atendimento, id: `recente-${indice}` }));
  const anterior = { ...atendimento, id: "anterior", servicos: { nome: "Pilates", valor: 120 } };
  buscar
    .mockResolvedValueOnce({ data: primeiros, error: null })
    .mockResolvedValueOnce({ data: null, error: { message: "Falha de conexão" } })
    .mockResolvedValueOnce({ data: [anterior], error: null });
  abrirRecibo();
  const select = screen.getByLabelText("Atendimento realizado");
  const carregar = await screen.findByRole("button", { name: "Carregar atendimentos anteriores" });
  expect(screen.getAllByRole("option")).toHaveLength(51);
  fireEvent.change(select, { target: { value: "recente-0" } });
  fireEvent.click(carregar);
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar mais atendimentos.");
  expect(select).toHaveValue("recente-0");
  fireEvent.click(screen.getByRole("button", { name: "Tentar carregar mais" }));
  await screen.findByRole("option", { name: /Pilates/ });
  expect(buscar.mock.calls).toEqual([[0, 50], [50, 100], [50, 100]]);
  fireEvent.change(select, { target: { value: "anterior" } });
  expect(screen.getByLabelText("Serviço realizado")).toHaveValue("Pilates");
  expect(screen.getByLabelText("Valor recebido (R$)")).toHaveValue("120");
});
