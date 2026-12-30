import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgendamentoModal, draftFromRow, LinkAgendamentoOnline } from "@/components/AgendamentoModal";
import type { AgendamentoRow } from "@/integrations/supabase/types";
import { localToISO } from "@/lib/format";

const escrita = vi.hoisted(() => ({
  atualizar: vi.fn(), inserir: vi.fn(), filtrar: vi.fn(), retornar: vi.fn(), unico: vi.fn(), talvezUnico: vi.fn(),
  sucesso: vi.fn(), erro: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ update: escrita.atualizar, insert: escrita.inserir }) },
}));
vi.mock("@/lib/queries", () => ({
  useProfissionais: () => ({ data: [
    { id: "profissional-1", nome: "Profissional de Teste", ativo: true },
    { id: "profissional-2", nome: "Profissional anterior", ativo: false },
  ] }),
  useServicos: () => ({ data: [{ id: "servico-1", nome: "Serviço anterior", duracao_min: 50, ativo: false }] }),
  useSettings: () => ({ data: null }),
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ profissional: null, userId: "equipe" }) }));
vi.mock("sonner", () => ({ toast: { success: escrita.sucesso, error: escrita.erro } }));
vi.mock("@/components/PacientePicker", () => ({
  PacientePicker: ({ value }: { value: { nome: string } | null }) => <span>{value?.nome}</span>,
}));
vi.mock("@/components/kit", async (importar) => {
  const kit = await importar<typeof import("@/components/kit")>();
  return {
    ...kit,
    Modal: ({ open, title, children, onClose }: { open: boolean; title: string; children: ReactNode; onClose: () => void }) => (
      open ? (
        <div role="dialog" aria-label={title}>
          <button type="button" onClick={onClose}>Fechar pelo painel</button>
          {children}
        </div>
      ) : null
    ),
  };
});

const registro: AgendamentoRow = {
  id: "agendamento-1",
  paciente_id: "paciente-1",
  profissional_id: "profissional-1",
  servico_id: null,
  inicio: "2026-12-14T12:17:00Z",
  fim: "2026-12-14T13:07:00Z",
  status: "agendado",
  observacoes: "Observação original",
  created_at: "2026-12-13T15:00:00Z",
  updated_at: "2026-12-14T11:04:02.000Z",
  created_by: "equipe",
};
const draft = draftFromRow(registro);

function montar(dados = draft) {
  const cliente = new QueryClient();
  const atualizar = vi.spyOn(cliente, "invalidateQueries");
  const fechar = vi.fn();
  render(
    <QueryClientProvider client={cliente}>
      <AgendamentoModal draft={dados} onClose={fechar} />
    </QueryClientProvider>,
  );
  return { atualizar, fechar, modal: within(screen.getByRole("dialog")) };
}

beforeEach(() => {
  const comando = { eq: escrita.filtrar, select: escrita.retornar, single: escrita.unico, maybeSingle: escrita.talvezUnico };
  escrita.atualizar.mockReturnValue(comando);
  escrita.inserir.mockReturnValue(comando);
  escrita.filtrar.mockReturnValue(comando);
  escrita.retornar.mockReturnValue(comando);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("gravação do agendamento", { timeout: 15_000 }, () => {
  it("exibe e mantém o profissional e o serviço de um atendimento antigo mesmo desativados", async () => {
    escrita.talvezUnico.mockResolvedValueOnce({ data: { id: registro.id }, error: null });
    const { modal } = montar(draftFromRow({ ...registro, profissional_id: "profissional-2", servico_id: "servico-1" }));

    expect(modal.getByRole("option", { name: "Profissional anterior (inativo)" })).toBeInTheDocument();
    expect(modal.getByRole("option", { name: "Serviço anterior (50 min) (inativo)" })).toBeInTheDocument();
    expect(modal.getByLabelText("Profissional")).toHaveValue("profissional-2");
    expect(modal.getByLabelText("Serviço")).toHaveValue("servico-1");

    await act(async () => fireEvent.click(modal.getByRole("button", { name: "Salvar" })));
    expect(escrita.atualizar).toHaveBeenCalledWith(expect.objectContaining({
      profissional_id: "profissional-2", servico_id: "servico-1",
    }));
  });

  it("só altera a versão aberta e preserva o formulário se outra pessoa já alterou", async () => {
    escrita.talvezUnico.mockResolvedValue({ data: null, error: null });
    const { fechar, modal, atualizar } = montar();
    const observacoes = modal.getByLabelText("Observações");
    fireEvent.change(observacoes, { target: { value: "Observação digitada" } });
    fireEvent.click(modal.getByRole("button", { name: "Salvar" }));

    expect(await modal.findByRole("alert")).toHaveTextContent("O agendamento foi alterado");
    expect(observacoes).toHaveValue("Observação digitada");
    expect(escrita.filtrar.mock.calls).toEqual([["id", registro.id], ["updated_at", registro.updated_at]]);
    expect(escrita.retornar).toHaveBeenCalledWith("id");
    expect(escrita.sucesso).not.toHaveBeenCalled();
    expect(fechar).not.toHaveBeenCalled();
    expect(atualizar).toHaveBeenCalledWith({ queryKey: ["paciente-agenda"] });
  });

  it("bloqueia outros comandos enquanto grava status e atualiza o histórico do paciente após confirmação", async () => {
    let confirmar!: (valor: { data: { id: string }; error: null }) => void;
    escrita.talvezUnico.mockReturnValueOnce(new Promise((resolve) => { confirmar = resolve; }));
    const { modal, fechar, atualizar } = montar();

    fireEvent.click(modal.getByRole("button", { name: "Compareceu" }));
    expect(modal.getByRole("button", { name: "Confirmar" })).toBeDisabled();
    expect(modal.getByRole("button", { name: "Fechar" })).toBeDisabled();
    fireEvent.click(modal.getByRole("button", { name: "Fechar pelo painel" }));
    expect(fechar).not.toHaveBeenCalled();
    expect(escrita.atualizar).toHaveBeenCalledExactlyOnceWith({ status: "compareceu" });

    await act(async () => confirmar({ data: { id: registro.id }, error: null }));
    expect(fechar).toHaveBeenCalledOnce();
    expect(atualizar).toHaveBeenCalledWith({ queryKey: ["paciente-agenda"] });
    expect(atualizar).toHaveBeenCalledWith({ queryKey: ["nav-pendentes"] });
  });

  it("preserva o período original ao editar somente as observações de um agendamento curto", async () => {
    escrita.talvezUnico.mockResolvedValueOnce({ data: { id: registro.id }, error: null });
    const inicio = "2026-12-14T12:17:26Z";
    const fim = "2026-12-14T12:19:44Z";
    const { modal, fechar } = montar(draftFromRow({ ...registro, inicio, fim }));

    fireEvent.change(modal.getByLabelText("Observações"), { target: { value: "Atualização de observação" } });
    await act(async () => fireEvent.click(modal.getByRole("button", { name: "Salvar" })));

    expect(escrita.atualizar).toHaveBeenCalledWith(expect.objectContaining({
      inicio, fim, observacoes: "Atualização de observação",
    }));
    expect(fechar).toHaveBeenCalledOnce();
  });

  it("valida a duração e permite repetir após falha sem perder dados", async () => {
    escrita.talvezUnico.mockRejectedValueOnce(new Error("Conexão interrompida"))
      .mockResolvedValueOnce({ data: { id: registro.id }, error: null });
    const { modal, fechar } = montar();
    const campo = modal.getByLabelText("Duração (min)");
    fireEvent.change(campo, { target: { value: "" } });
    fireEvent.click(modal.getByRole("button", { name: "Salvar" }));
    expect(modal.getByRole("alert")).toHaveTextContent("entre 5 e 480 minutos");
    expect(escrita.atualizar).not.toHaveBeenCalled();

    fireEvent.change(campo, { target: { value: "60" } });
    fireEvent.click(modal.getByRole("button", { name: "Salvar" }));
    expect(await modal.findByRole("alert")).toHaveTextContent("Conexão interrompida");
    expect(campo).toHaveValue(60);
    expect(fechar).not.toHaveBeenCalled();

    await act(async () => fireEvent.click(modal.getByRole("button", { name: "Salvar" })));
    expect(fechar).toHaveBeenCalledOnce();
    expect(escrita.atualizar).toHaveBeenLastCalledWith(expect.objectContaining({
      inicio: "2026-12-14T12:17:00.000Z", fim: "2026-12-14T13:17:00.000Z",
    }));
  });
});

it("horário fixo aceita uma hora diferente em cada dia da semana (terça 08:00, quinta 10:00)", async () => {
  const { modal, fechar } = montar({ paciente: { id: "paciente-1", nome: "Paciente de Teste" }, profissional_id: "profissional-1", data: "2026-12-29", hora: "08:00" });
  fireEvent.click(modal.getByRole("checkbox"));
  fireEvent.click(modal.getByRole("button", { name: "Qui" }));
  fireEvent.change(modal.getByLabelText("Hora de Qui"), { target: { value: "10:00" } });
  fireEvent.change(modal.getByLabelText("Repetir até"), { target: { value: "2027-01-07" } });
  expect(modal.getByText(/Serão criados 4 atendimentos \(Ter 08:00, Qui 10:00\)/)).toBeInTheDocument();

  await act(async () => fireEvent.click(modal.getByRole("button", { name: "Salvar" })));
  expect(fechar).toHaveBeenCalledOnce();
  const inicios = escrita.inserir.mock.calls.map(([linha]) => (linha as { inicio: string }).inicio);
  expect(inicios).toEqual([
    localToISO("2026-12-29", "08:00"), localToISO("2026-12-31", "10:00"),
    localToISO("2027-01-05", "08:00"), localToISO("2027-01-07", "10:00"),
  ]);
});

it("avisa quando não consegue copiar o endereço e permite selecioná-lo manualmente", async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = vi.fn().mockRejectedValueOnce(new Error("Permissão negada"))
    .mockResolvedValueOnce(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  try {
    render(<LinkAgendamentoOnline />);
    const campo = screen.getByRole<HTMLInputElement>("textbox", { name: "Endereço para agendamento" });
    const copiar = screen.getByRole("button", { name: "Copiar link" });
    await act(async () => fireEvent.click(copiar));
    expect(escrita.sucesso).not.toHaveBeenCalled();
    expect(escrita.erro).toHaveBeenCalledWith(expect.stringContaining("Não foi possível copiar."));
    campo.focus();
    expect(campo.selectionStart).toBe(0);
    expect(campo.selectionEnd).toBe(campo.value.length);

    await act(async () => fireEvent.click(copiar));
    expect(escrita.sucesso).toHaveBeenCalledWith("Link de agendamento copiado");
    expect(writeText).toHaveBeenCalledWith(campo.value);
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});
