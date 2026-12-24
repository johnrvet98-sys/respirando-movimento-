import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { ControlePortalExercicios, RelatosPortalExercicios } from "@/components/PortalExerciciosClinica";
import { Route } from "@/routes/portal";

const { abrir, enviar, listarRelatos, gerenciar, listarAcessos } = vi.hoisted(() => ({
  abrir: vi.fn(), enviar: vi.fn(), listarRelatos: vi.fn(),
  gerenciar: vi.fn(), listarAcessos: vi.fn(),
}));

vi.mock("@/lib/portal-exercicios.functions", () => ({
  abrirPortal: abrir, enviarRelatoPortal: enviar, listarRelatosPortal: listarRelatos,
  gerenciarPortal: gerenciar, listarAcessosPortal: listarAcessos,
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-router")>(),
  Link: ({ children }: { children: ReactNode }) => <a href="/pacientes/paciente">{children}</a>,
}));

const Portal = Route.options.component!;
const primeiro = "a".repeat(64);
const segundo = "b".repeat(64);

function abrirLink(token: string) {
  window.history.replaceState(null, "", `/portal#${token}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

function plano(titulo: string, nome = "Elevação") {
  return { titulo, itens: [{ id: "item-1", nome, orientacoes: "Orientação de teste", series: "2" }] };
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("uso do portal pelo paciente", () => {
  it("tenta abrir o mesmo link novamente após uma falha de conexão", async () => {
    abrir.mockRejectedValueOnce(new Error("Conexão interrompida")).mockResolvedValueOnce(plano("Plano individual"));
    abrirLink(primeiro);
    render(<Portal />);
    fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Plano individual")).toBeInTheDocument();
    expect(abrir.mock.calls).toEqual([[{ data: { token: primeiro } }], [{ data: { token: primeiro } }]]);
  });

  it("limpa as marcações e o relato ao trocar de link no mesmo navegador", async () => {
    abrir.mockResolvedValueOnce(plano("Primeiro plano")).mockResolvedValueOnce(plano("Segundo plano", "Equilíbrio"));
    abrirLink(primeiro);
    render(<Portal />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Concluí Elevação" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Relato do primeiro plano" } });
    expect(screen.getByLabelText("Progresso nesta sessão")).toHaveValue(1);

    act(() => abrirLink(segundo));

    const caixa = await screen.findByRole("checkbox", { name: "Concluí Equilíbrio" });
    expect(caixa).not.toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByLabelText("Progresso nesta sessão")).toHaveValue(0);
    expect(screen.queryByText("Primeiro plano")).not.toBeInTheDocument();
  });

  it("ignora a resposta do link anterior se ele terminar depois da troca", async () => {
    let responderPrimeiro!: (valor: ReturnType<typeof plano>) => void;
    abrir.mockReturnValueOnce(new Promise((resolve) => { responderPrimeiro = resolve; }))
      .mockResolvedValueOnce(plano("Segundo plano"));
    abrirLink(primeiro);
    render(<Portal />);

    act(() => abrirLink(segundo));
    expect(await screen.findByText("Segundo plano")).toBeInTheDocument();
    await act(async () => responderPrimeiro(plano("Primeiro plano")));
    expect(screen.queryByText("Primeiro plano")).not.toBeInTheDocument();
  });

  it("não confirma no novo plano um relato que ainda estava a caminho", async () => {
    let confirmar!: () => void;
    enviar.mockImplementationOnce(() => new Promise((resolve) => { confirmar = () => resolve({ ok: true }); }));
    abrir.mockResolvedValueOnce(plano("Primeiro plano")).mockResolvedValueOnce(plano("Segundo plano", "Equilíbrio"));
    abrirLink(primeiro);
    render(<Portal />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Concluí Elevação" }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar relato à clínica" }));
    expect(screen.getByText("Enviando seu relato…")).toBeInTheDocument();

    act(() => abrirLink(segundo));
    expect(await screen.findByText("Segundo plano")).toBeInTheDocument();
    await act(async () => confirmar());

    expect(screen.queryByText("Relato recebido pela clínica.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar relato à clínica" })).toBeDisabled();
  });

  it("protege o relato pendente ao sair e libera a saída após confirmar o envio", async () => {
    abrir.mockResolvedValueOnce(plano("Plano individual"));
    enviar.mockResolvedValueOnce({ ok: true });
    abrirLink(primeiro);
    render(<Portal />);
    const campo = await screen.findByRole("textbox");
    const saidaBloqueada = () => {
      const evento = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(evento);
      return evento.defaultPrevented;
    };
    expect(saidaBloqueada()).toBe(false);
    fireEvent.change(campo, { target: { value: "Relato em edição" } });
    expect(saidaBloqueada()).toBe(true);
    fireEvent.change(campo, { target: { value: "" } });
    expect(saidaBloqueada()).toBe(false);

    fireEvent.click(screen.getByRole("checkbox", { name: "Concluí Elevação" }));
    expect(saidaBloqueada()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Enviar relato à clínica" }));
    expect(await screen.findByText("Relato recebido pela clínica.")).toBeInTheDocument();
    // o efeito que remove a proteção roda logo depois da tela mudar; espera por ele (evita falha intermitente no CI)
    await waitFor(() => expect(saidaBloqueada()).toBe(false));
  });

  it("repete o mesmo relato após falha e inicia uma sessão limpa", async () => {
    abrir.mockResolvedValueOnce(plano("Plano individual"));
    enviar.mockRejectedValueOnce(new Error("Conexão interrompida")).mockResolvedValueOnce({ ok: true });
    abrirLink(primeiro);
    render(<Portal />);
    const caixa = await screen.findByRole("checkbox", { name: "Concluí Elevação" });
    fireEvent.click(caixa);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Relato de teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar relato à clínica" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Seus dados continuam preenchidos");
    expect(caixa).toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("Relato de teste");

    fireEvent.click(screen.getByRole("button", { name: "Tentar enviar de novo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Registrar outra sessão" }));
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(enviar.mock.calls[0]).toEqual(enviar.mock.calls[1]);
    expect(caixa).not.toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});

it("filtra relatos do prontuário por versão mesmo com prescrições de mesmo título", async () => {
  listarRelatos.mockResolvedValue([
    { id: "relato", plano_id: "versao-antiga", plano_titulo: "Meu plano", concluidos: [], total: 2, dificuldade: "Primeiro relato", created_at: "2026-12-10T15:00:00Z" },
    { id: "relato", plano_id: "versao-atual", plano_titulo: "Meu plano", concluidos: ["Elevação"], total: 2, dificuldade: "Segundo relato", created_at: "2026-12-12T15:00:00Z" },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RelatosPortalExercicios pacienteId="paciente" planos={[
        { id: "versao-antiga", created_at: "2026-12-09T15:00:00Z" },
        { id: "versao-atual", created_at: "2026-12-11T15:00:00Z" },
      ]} />
    </QueryClientProvider>,
  );
  const filtro = await screen.findByRole("combobox", { name: "Filtrar relatos por prescrição" });
  expect(screen.getByRole("option", { name: /Meu plano · 11\/12/ })).toBeInTheDocument();
  fireEvent.change(filtro, { target: { value: "versao-atual" } });
  await waitFor(() => expect(screen.queryByText("Primeiro relato")).not.toBeInTheDocument());
  expect(screen.getByText("Segundo relato")).toBeInTheDocument();
});


it("seleciona o link para cópia manual quando o navegador bloqueia a área de transferência", async () => {
  const validade = new Date(Date.now() + 14 * 86_400_000).toISOString();
  const copiar = vi.fn().mockRejectedValue(new Error("Sem acesso"));
  vi.stubGlobal("navigator", Object.create(window.navigator, {
    clipboard: { value: { writeText: copiar } },
  }));
  listarAcessos.mockResolvedValueOnce([]).mockResolvedValue([
    { plano_id: "plano", expira_em: validade, revogado_em: null },
  ]);
  gerenciar.mockResolvedValue({ token: primeiro, validade });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ControlePortalExercicios pacienteId="paciente" planoId="plano" />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Liberar no portal" }));
  const campo = await screen.findByRole<HTMLInputElement>("textbox", { name: "Link individual do paciente" });
  const esperado = `${window.location.origin}/portal#${primeiro}`;
  expect(campo).toHaveValue(esperado);

  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));

  await waitFor(() => {
    expect(campo).toHaveFocus();
    expect(campo.selectionStart).toBe(0);
    expect(campo.selectionEnd).toBe(esperado.length);
  });
  expect(copiar).toHaveBeenCalledWith(esperado);
});

it("preserva o link gerado quando uma troca falha e o acesso original continua ativo", async () => {
  const validade = new Date(Date.now() + 14 * 86_400_000).toISOString();
  listarAcessos.mockResolvedValueOnce([]).mockResolvedValue([
    { plano_id: "plano", expira_em: validade, revogado_em: null },
  ]);
  gerenciar.mockResolvedValueOnce({ token: primeiro, validade }).mockRejectedValueOnce(new Error("Falha de conexão"));
  const confirmar = vi.spyOn(window, "confirm").mockReturnValue(true);
  try {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ControlePortalExercicios pacienteId="paciente" planoId="plano" />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Liberar no portal" }));
    expect(await screen.findByRole("textbox", { name: "Link individual do paciente" })).toHaveValue(`${window.location.origin}/portal#${primeiro}`);
    fireEvent.click(screen.getByRole("button", { name: "Gerar novo link" }));
    await waitFor(() => expect(listarAcessos).toHaveBeenCalledTimes(3));
    expect(await screen.findByRole("textbox", { name: "Link individual do paciente" })).toHaveValue(`${window.location.origin}/portal#${primeiro}`);
  } finally {
    confirmar.mockRestore();
  }
});
