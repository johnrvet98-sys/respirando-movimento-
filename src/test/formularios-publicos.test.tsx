import { observacaoId } from "@/lib/avaliacao";
import { addDaysISO, todayISO, weekdayLabel } from "@/lib/format";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  it("pede autorização para o WhatsApp e limpa dados pessoais após o envio", async () => {
    mocks.horarios.mockResolvedValue([primeiro]);
    mocks.solicitar.mockResolvedValue({ ok: true, profissional: "Pessoa de Teste", servico: "Pilates" });
    selecionarDia();
    fireEvent.click(await screen.findByRole("button", { name: /09:00/ }));
    preencherDados();
    const consentimento = screen.getByRole("checkbox", { name: /pelo WhatsApp/ });
    expect(consentimento).not.toBeChecked();
    fireEvent.click(consentimento);
    fireEvent.click(screen.getByRole("button", { name: "Solicitar horário" }));
    const pedidoEnviado = await screen.findByRole("heading", { name: "Pedido enviado!" });
    // o foco vai para o título num efeito depois de ele aparecer (falhou de forma intermitente no CI em 31/12)
    await waitFor(() => expect(pedidoEnviado).toHaveFocus());
    expect(mocks.solicitar).toHaveBeenCalledWith({ data: expect.objectContaining({ consentimento: true }) });

    fireEvent.click(screen.getByRole("button", { name: "Agendar outro horário" }));
    fireEvent.click(screen.getAllByRole("button", { pressed: false })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: /09:00/ }));
    expect(screen.getByLabelText("Nome completo")).toHaveValue("");
    expect(screen.getByLabelText("Celular com DDD")).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: /pelo WhatsApp/ })).not.toBeChecked();
  });

  it("distingue falha de consulta da resposta sem vagas e permite tentar o mesmo dia", async () => {
    mocks.horarios.mockRejectedValueOnce(new Error("sem conexão")).mockResolvedValueOnce([]);
    selecionarDia();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível consultar os horários.");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText(/Não há horários livres nesse dia/)).toBeInTheDocument();
    expect(mocks.horarios.mock.calls[0]).toEqual(mocks.horarios.mock.calls[1]);
  });

  it("navega até a última data configurada, mesmo depois dos primeiros 21 dias", async () => {
    const ultimaData = addDaysISO(todayISO(), 24);
    vi.spyOn(RotaAgendar, "useLoaderData").mockReturnValue({ ...agendamento, diasMax: 24 });
    mocks.horarios.mockResolvedValue([]);
    render(<Agendar />);
    fireEvent.click(screen.getByRole("button", { name: /Pilates/ }));

    expect(screen.getByRole("button", { name: "Dias anteriores" })).toBeDisabled();
    const proxima = screen.getByRole("button", { name: "Próximos dias" });
    for (let i = 0; i < 3; i++) fireEvent.click(proxima);

    expect(proxima).toBeDisabled();
    const dias = within(screen.getByRole("group", { name: "Dias disponíveis para consulta" }));
    expect(dias.getAllByRole("button")).toHaveLength(4);
    fireEvent.click(dias.getByRole("button", { name: weekdayLabel(ultimaData) }));
    expect(await screen.findByText(/Não há horários livres nesse dia/)).toBeInTheDocument();
    expect(mocks.horarios).toHaveBeenCalledExactlyOnceWith({ data: {
      servicoId: "servico", profissionalId: null, data: ultimaData,
    } });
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

function abrirFichaComNome() {
  vi.spyOn(RotaFicha, "useParams").mockReturnValue({ token });
  vi.spyOn(RotaFicha, "useLoaderData").mockReturnValue({
    status: "ok", nome: null, clinica: "Respirando Movimento",
    modelo: {
      nome: "Ficha de teste", descricao: null,
      estrutura: [{ id: "info", titulo: "Informações", campos: [
        { id: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true },
      ] }],
    },
  });
  render(<Ficha />);
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Pessoa de Teste" } });
}

describe("ficha digital", () => {
  it("revisa a versão nova no próprio link e reaproveita as respostas compatíveis", async () => {
    const antiga = "2026-12-14T12:00:00+00:00";
    const nova = "2026-12-14T13:00:00+00:00";
    const nome = { id: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true };
    const info = (versao: string, rotulo: string) => ({
      status: "ok" as const, nome: null, clinica: "Respirando Movimento",
      modelo: {
        nome: "Ficha de teste", descricao: null, versao,
        estrutura: [{ id: "info", titulo: "Informações", campos: [
          nome, { id: "dor", rotulo, tipo: "texto", obrigatorio: true },
        ] }],
      },
    });
    vi.spyOn(RotaFicha, "useParams").mockReturnValue({ token });
    vi.spyOn(RotaFicha, "useLoaderData").mockReturnValue(info(antiga, "Local do desconforto"));
    mocks.enviarFicha.mockResolvedValueOnce({ ok: false, modeloAlterado: true }).mockResolvedValueOnce({ ok: true });
    mocks.carregarFicha.mockResolvedValueOnce(info(nova, "Frequência do desconforto"));
    render(<Ficha />);

    const sair = () => {
      const evento = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(evento);
      return evento.defaultPrevented;
    };
    expect(sair()).toBe(false);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), { target: { value: "Pessoa de Teste" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Local do desconforto" }), { target: { value: "Ombro" } });
    expect(sair()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));

    const avisoNovaVersao = await screen.findByText(/A clínica atualizou a ficha/);
    // o foco vai para o aviso num efeito depois de ele aparecer (falha intermitente no CI)
    await waitFor(() => expect(avisoNovaVersao).toHaveFocus());
    expect(screen.getByRole("textbox", { name: "Nome" })).toHaveValue("Pessoa de Teste");
    const pergunta = screen.getByRole("textbox", { name: "Frequência do desconforto" });
    expect(pergunta).toHaveValue("");
    expect(mocks.enviarFicha).toHaveBeenCalledTimes(1);
    fireEvent.change(pergunta, { target: { value: "À noite" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    expect(await screen.findByRole("heading", { name: "Ficha recebida" })).toBeInTheDocument();
    expect(mocks.enviarFicha).toHaveBeenLastCalledWith({
      data: { token, versaoModelo: nova, respostas: { nome: "Pessoa de Teste", dor: "À noite" } },
    });
    expect(sair()).toBe(false);
  });

  it("exibe erros de validação e permite corrigir a resposta", async () => {
    mocks.enviarFicha.mockResolvedValue({ ok: false, error: "Revise o nome informado." });
    abrirFichaComNome();
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revise o nome informado.");
    expect(screen.getByRole("textbox", { name: "Nome" })).toBeEnabled();
    expect(mocks.carregarFicha).not.toHaveBeenCalled();
  });

  it("confere a gravação após perder a conexão, sem reenviar a ficha", async () => {
    mocks.enviarFicha.mockRejectedValue(new Error("conexão interrompida"));
    mocks.carregarFicha.mockResolvedValueOnce({ status: "processando" }).mockResolvedValueOnce({ status: "respondido" });
    abrirFichaComNome();
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A ficha ainda está sendo processada.");
    expect(screen.getByRole("textbox", { name: "Nome" })).toBeDisabled();
    expect(screen.queryByRole("heading", { name: "Ficha recebida" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Conferir envio" }));
    expect(await screen.findByRole("heading", { name: "Ficha recebida" })).toBeInTheDocument();
    expect(mocks.enviarFicha).toHaveBeenCalledTimes(1);
    expect(mocks.carregarFicha).toHaveBeenCalledTimes(2);
  });

  it("confere o recebimento quando o próprio servidor informa um envio em andamento", async () => {
    mocks.enviarFicha.mockResolvedValueOnce({ ok: false, conferir: true });
    mocks.carregarFicha.mockResolvedValueOnce({ status: "respondido" });
    abrirFichaComNome();
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    expect(await screen.findByRole("heading", { name: "Ficha recebida" })).toBeInTheDocument();
    expect(mocks.enviarFicha).toHaveBeenCalledTimes(1);
    expect(mocks.carregarFicha).toHaveBeenCalledWith({ data: { token } });
  });

  it("mantém as respostas editáveis quando a clínica ainda aguarda o envio", async () => {
    mocks.enviarFicha.mockRejectedValue(new Error("conexão interrompida"));
    mocks.carregarFicha.mockResolvedValue({ status: "ok" });
    abrirFichaComNome();
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Suas respostas continuam preenchidas.");
    const nome = screen.getByRole("textbox", { name: "Nome" });
    expect(nome).toBeEnabled();
    expect(nome).toHaveValue("Pessoa de Teste");
    expect(mocks.enviarFicha).toHaveBeenCalledTimes(1);
  });

  it("envia a observação junto com a versão da ficha e preserva a resposta Não", async () => {
    const versao = "2026-12-14T12:00:00+00:00";
    vi.spyOn(RotaFicha, "useParams").mockReturnValue({ token });
    vi.spyOn(RotaFicha, "useLoaderData").mockReturnValue({
      status: "ok", nome: null, clinica: "Respirando Movimento",
      modelo: {
        nome: "Ficha de teste", descricao: null, versao,
        estrutura: [{ id: "info", titulo: "Informações", campos: [
          { id: "dor", rotulo: "Sentiu desconforto?", tipo: "sim_nao", obrigatorio: true, observacao: true },
        ] }],
      },
    });
    mocks.enviarFicha.mockResolvedValue({ ok: true });
    render(<Ficha />);
    fireEvent.click(screen.getByRole("button", { name: "Não" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Observação/ }), { target: { value: "Nota fictícia" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar ficha" }));
    expect(await screen.findByRole("heading", { name: "Ficha recebida" })).toBeInTheDocument();
    expect(mocks.enviarFicha).toHaveBeenCalledWith({
      data: { token, versaoModelo: versao, respostas: { dor: false, [observacaoId("dor")]: "Nota fictícia" } },
    });
  });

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
