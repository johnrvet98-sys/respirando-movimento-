import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route as RotaAgendar } from "@/routes/agendar";
import { Route as RotaFicha } from "@/routes/ficha.$token";

const mocks = vi.hoisted(() => ({
  horarios: vi.fn(),
  solicitar: vi.fn(),
  enviarFicha: vi.fn(),
  carregarFicha: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@/lib/agendamento-online.functions", () => ({
  dadosAgendamentoOnline: vi.fn(),
  horariosDisponiveis: mocks.horarios,
  solicitarAgendamento: mocks.solicitar,
}));

vi.mock("@/lib/ficha-publica.functions", () => ({
  enviarFichaPublica: mocks.enviarFicha,
  carregarFichaPublica: mocks.carregarFicha,
  tokenFichaPublica: { safeParse: (token: string) => ({ success: /^[a-f0-9]{48}$/.test(token) }) },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  useRouter: () => ({ invalidate: mocks.invalidate }),
}));

const Agendar = RotaAgendar.options.component!;
const Ficha = RotaFicha.options.component!;
const token = "a".repeat(48);
const agendamento = {
  ativo: true,
  clinica: { nome: "Respirando Movimento", telefone: null, endereco: null },
  diasMax: 2,
  servicos: [{ id: "servico", nome: "Pilates", descricao: null, duracao_min: 45, valor: null }],
  profissionais: [],
};
const primeiro = {
  inicio: "2026-12-14T12:00:00.000Z", profissional_id: "profissional", profissional_nome: "Pessoa de Teste",
};
const segundo = { ...primeiro, inicio: "2026-12-14T13:00:00.000Z" };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.values(mocks).forEach((mock) => mock.mockReset());
});

function selecionarDia() {
  vi.spyOn(RotaAgendar, "useLoaderData").mockReturnValue(agendamento);
  render(<Agendar />);
  fireEvent.click(screen.getByRole("button", { name: /Pilates/ }));
  fireEvent.click(screen.getAllByRole("button", { pressed: false })[0]!);
}

function preencherDados() {
  fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Paciente de Teste" } });
  fireEvent.change(screen.getByLabelText("Celular com DDD"), { target: { value: "31912345678" } });
}

describe("agendamento público", () => {
  it("distingue falha de consulta da resposta sem vagas e permite tentar o mesmo dia", async () => {
    mocks.horarios.mockRejectedValueOnce(new Error("sem conexão")).mockResolvedValueOnce([]);
    selecionarDia();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível consultar os horários.");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText(/Não há horários livres nesse dia/)).toBeInTheDocument();
    expect(mocks.horarios.mock.calls[0]).toEqual(mocks.horarios.mock.calls[1]);
  });

  it("preserva horário e dados após uma falha e reconsulta somente diante de conflito", async () => {
    mocks.horarios.mockResolvedValueOnce([primeiro]).mockResolvedValueOnce([segundo]);
    mocks.solicitar.mockRejectedValueOnce(new Error("sem conexão"))
      .mockResolvedValueOnce({ ok: false, conflito: true, error: "Escolha outro horário." });
    selecionarDia();
    fireEvent.click(await screen.findByRole("button", { name: /09:00/ }));
    preencherDados();

    fireEvent.click(screen.getByRole("button", { name: "Solicitar horário" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível enviar o pedido.");
    expect(screen.getByRole("button", { name: /09:00/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Nome completo")).toHaveValue("Paciente de Teste");
    expect(mocks.horarios).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Solicitar horário" }));
    expect(await screen.findByText("Escolha outro horário.")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /10:00/ }));
    expect(screen.getByLabelText("Nome completo")).toHaveValue("Paciente de Teste");
    expect(mocks.horarios).toHaveBeenCalledTimes(2);
  });
});

describe("ficha digital", () => {
  it("foca o obrigatório faltante e trata Não como resposta preenchida", async () => {
    vi.spyOn(RotaFicha, "useParams").mockReturnValue({ token });
    vi.spyOn(RotaFicha, "useLoaderData").mockReturnValue({
      status: "ok", nome: null, clinica: "Respirando Movimento",
      modelo: {
        nome: "Ficha de teste", descricao: null, ativo: true,
        estrutura: [{ id: "info", titulo: "Informações", campos: [
          { id: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true },
          { id: "dor", rotulo: "Sentiu desconforto?", tipo: "sim_nao", obrigatorio: true },
        ] }],
      },
    });
    mocks.enviarFicha.mockResolvedValue({ ok: true });
    render(<Ficha />);

    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Nome" })).toHaveFocus());
    expect(mocks.enviarFicha).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Pessoa de Teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Não" }));
    expect(screen.getByRole("status")).toHaveTextContent("2 de 2 campos obrigatórios preenchidos");
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    expect(await screen.findByRole("heading", { name: "Ficha recebida" })).toBeInTheDocument();
    expect(mocks.enviarFicha).toHaveBeenCalledWith({ data: { token, respostas: { nome: "Pessoa de Teste", dor: false } } });
  });
});
