import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Respira } from "@/components/Respira";

const mocks = vi.hoisted(() => ({
  conta: { userId: "primeira-conta", isStaff: true, roles: ["recepcao"] },
  conversar: vi.fn(),
  executar: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ useMe: () => mocks.conta }));
vi.mock("@/lib/respira.functions", () => ({
  conversarRespira: mocks.conversar,
  executarAcaoRespira: mocks.executar,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));

beforeEach(() => {
  mocks.conta.userId = "primeira-conta";
  HTMLElement.prototype.scrollIntoView = vi.fn(async () => undefined);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function abrir() {
  fireEvent.click(screen.getByRole("button", { name: /Abrir a Respira/ }));
}

it("abre pelo botão e devolve o foco ao fechar com Escape", () => {
  render(<Respira />);
  abrir();
  const painel = screen.getByRole("dialog", { name: "Respira" });
  expect(painel).toHaveFocus();
  fireEvent.keyDown(painel, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: /Abrir a Respira/ })).toHaveFocus();
});

it("mantém o painel visível quando a tela é baixa e o teclado reduz a área útil", () => {
  localStorage.setItem("respira-canto", JSON.stringify("tr"));
  vi.stubGlobal("innerHeight", 350);
  const viewport = Object.assign(new EventTarget(), { height: 350, offsetTop: 0 });
  vi.stubGlobal("visualViewport", viewport);
  render(<Respira />);
  abrir();
  const painel = screen.getByRole("dialog", { name: "Respira" });
  expect(parseFloat(painel.style.top) + parseFloat(painel.style.height)).toBeLessThan(350);

  act(() => {
    viewport.height = 140;
    viewport.offsetTop = 50;
    viewport.dispatchEvent(new Event("resize"));
  });
  expect(parseFloat(painel.style.top)).toBeGreaterThanOrEqual(50);
  expect(parseFloat(painel.style.top) + parseFloat(painel.style.height)).toBeLessThan(190);
});

it("abre a Respira mesmo com uma preferência de posição inválida", () => {
  localStorage.setItem("respira-canto", JSON.stringify(null));
  render(<Respira />);
  abrir();
  expect(screen.getByRole("dialog", { name: "Respira" })).toBeInTheDocument();
});

it("mantém a mensagem digitada ao falhar a abertura do microfone", () => {
  class MicrofoneBloqueado {
    start() { throw new Error("Microfone bloqueado"); }
  }
  vi.stubGlobal("SpeechRecognition", MicrofoneBloqueado);
  render(<Respira />);
  abrir();
  const mensagem = screen.getByRole("textbox", { name: "Mensagem para a Respira" });
  fireEvent.change(mensagem, { target: { value: "Agenda de hoje" } });
  fireEvent.click(screen.getByRole("button", { name: "Falar" }));
  expect(mensagem).toHaveValue("Agenda de hoje");
  expect(screen.getByRole("status")).toHaveTextContent("Microfone indisponível");
  expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
});

it("isola a conversa quando troca a conta e ignora o cache antigo do navegador", async () => {
  localStorage.setItem("respira-conversa", JSON.stringify([{ role: "assistant", content: "Histórico antigo" }]));
  mocks.conversar.mockResolvedValue({ texto: "Resultado fictício da primeira conta" });
  const tela = render(<Respira />);
  abrir();
  expect(screen.queryByText("Histórico antigo")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Agenda de hoje" }));
  expect(await screen.findByText("Resultado fictício da primeira conta")).toBeInTheDocument();

  mocks.conta.userId = "segunda-conta";
  tela.rerender(<Respira />);
  abrir();
  expect(screen.queryByText("Resultado fictício da primeira conta")).toBeNull();
  expect(screen.getByRole("button", { name: "Agenda de hoje" })).toBeInTheDocument();
});

it("exibe execução em curso e evita duplicar a mesma confirmação", async () => {
  mocks.conversar.mockResolvedValue({
    texto: "Confira antes de confirmar.",
    acoes: [{ id: "acao-ficticia", tipo: "status", resumo: "Confirmar atendimento fictício", agendamento_id: "teste", status: "compareceu" }],
  });
  let resolver!: (result: { mensagem: string }) => void;
  mocks.executar.mockReturnValue(new Promise((resolve) => { resolver = resolve; }));

  render(<Respira />);
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Agenda de hoje" }));
  const confirmar = await screen.findByRole("button", { name: "Confirmar" });
  fireEvent.click(confirmar);
  fireEvent.click(confirmar);
  expect(mocks.executar).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Executando…")).toBeInTheDocument();
  resolver({ mensagem: "Atendimento confirmado" });
  expect(await screen.findByText("Atendimento confirmado")).toBeInTheDocument();
});
