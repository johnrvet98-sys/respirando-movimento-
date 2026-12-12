import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AcompanhamentoFuncional } from "@/components/AcompanhamentoFuncional";
import { addDaysISO, todayISO } from "@/lib/format";
import { dadosAcompanhamento, identificarMeta, lerAcompanhamento, metasEmAberto, novoAcompanhamento, validarAcompanhamento } from "@/lib/acompanhamento-funcional";

const { insert, clinico, order, eq } = vi.hoisted(() => ({
  insert: vi.fn(), clinico: { ativo: true }, order: vi.fn(), eq: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq }), insert }) },
}));
vi.mock("@/lib/portal-exercicios.functions", () => ({ listarRelatosPortal: async () => [] }));
vi.mock("@/lib/session", () => ({ useMe: () => ({ isClinico: clinico.ativo }) }));

const hoje = "2026-12-12";
const meta = {
  ...novoAcompanhamento(hoje), tarefa: "Alcançar a prateleira de trabalho",
  meta: "Guardar objetos leves na altura combinada", contexto: "Trabalho",
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  clinico.ativo = true;
});

describe("acompanhamento funcional", () => {
  it("valida as datas e a contagem do plano sem confundir zero com ausência de relato", () => {
    expect(validarAcompanhamento({ ...meta, data: "2026-11-31" }, hoje)).toMatch(/data/);
    expect(validarAcompanhamento({ ...meta, proxima: "2026-12-11" }, hoje)).toMatch(/reavaliação/);
    expect(validarAcompanhamento({ ...meta, previstas: "2", realizadas: "0" }, hoje)).toMatch(/Selecione/);
    expect(validarAcompanhamento({ ...meta, plano: "plano", previstas: "2", realizadas: "3" }, hoje)).toMatch(/superar/);
    expect(validarAcompanhamento({ ...meta, plano: "plano", previstas: "2", realizadas: "0" }, hoje)).toBeNull();
  });

  it("distingue o registro da conduta antiga e mantém os campos internos fora da exibição", () => {
    const dados = dadosAcompanhamento({ ...meta, plano: "plano-1", previstas: "2", realizadas: "0", proxima: "2026-12-20" }, "Plano de teste");
    const r = lerAcompanhamento(dados);
    expect(r).toMatchObject({ tarefa: meta.tarefa, contexto: "Trabalho", plano: "plano-1", proxima: "2026-12-20" });
    expect(r?.campos).toContainEqual({ rotulo: "Sessões concluídas desde o último contato", valor: "0 de 2" });
    expect(r?.campos).not.toContainEqual(expect.objectContaining({ rotulo: "acompanhamento_funcional" }));
    expect(lerAcompanhamento({ Objetivo: "Registro histórico" })).toBeNull();
  });

  it("salva apenas no prontuário aberto, vinculando um plano existente do paciente", async () => {
    const plano = { id: "plano-1", titulo: "Plano individual de teste", categoria: "Exercícios", created_at: "2026-12-11T12:00:00Z", dados: { Plano: "Teste" } };
    eq.mockReturnValue({ order });
    order.mockResolvedValue({ data: [plano], error: null });
    insert.mockResolvedValue({ error: null });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AcompanhamentoFuncional pacienteId="paciente-ficticio" />
      </QueryClientProvider>,
    );
    await screen.findByRole("option", { name: /Plano individual de teste/ });
    expect(eq).toHaveBeenCalledWith("paciente_id", "paciente-ficticio");
    fireEvent.change(screen.getByLabelText("Tarefa importante para o paciente"), { target: { value: meta.tarefa } });
    fireEvent.change(screen.getByLabelText("Meta combinada"), { target: { value: meta.meta } });
    fireEvent.change(screen.getByLabelText("Plano registrado (opcional)"), { target: { value: "plano-1" } });
    fireEvent.change(screen.getByLabelText("Sessões planejadas desde o último contato"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Sessões concluídas segundo o paciente"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar acompanhamento" }));
    await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      paciente_id: "paciente-ficticio",
      categoria: "Conduta clínica",
      dados: expect.objectContaining({
        "Plano de exercícios": "Plano individual de teste",
        "Sessões concluídas desde o último contato": "2 de 3",
      }),
    })));
  });

  it("ordena reavaliações pendentes sem ressuscitar uma meta concluída ao registrar uma consulta retroativa", () => {
    const registros = [
      { id: "ajustada", data: "2026-12-12", proxima: "2026-12-20", metaId: "meta-a" },
      { id: "antiga", data: "2026-12-01", proxima: "2026-12-02", metaId: "meta-a" },
      { id: "pendente", data: "2026-12-11", proxima: "2026-12-12", metaId: "meta-b" },
      { id: "sem-data", data: "2026-12-11", proxima: "", metaId: "meta-c" },
      { id: "retroativa", data: "2026-12-10", proxima: "2026-12-12", metaId: "meta-d" },
      { id: "alcançada", data: "2026-12-11", proxima: "", metaId: "meta-d", situacao: "Alcançada" },
    ].map(({ id, ...form }, indice) => ({
      registro: { id, created_at: `2026-12-12T1${5 - indice}:00:00Z` },
      acompanhamento: lerAcompanhamento(dadosAcompanhamento({ ...meta, ...form }, null))!,
    }));

    expect(metasEmAberto(registros).map(({ registro }) => registro.id))
      .toEqual(["pendente", "ajustada", "sem-data"]);
  });

  it("reavalia a partir da meta em aberto e mantém o vínculo com o registro anterior", async () => {
    const dia = todayISO();
    const anterior = addDaysISO(dia, -2);
    const dados = dadosAcompanhamento({
      ...meta, data: anterior, proxima: addDaysISO(dia, -1), situacao: "Em andamento",
      resposta: "Resposta registrada na consulta anterior",
    }, null);
    const registro = { id: "registro-1", created_at: `${anterior}T12:00:00Z`, dados };
    eq.mockReturnValue({ order });
    order.mockResolvedValue({ data: [registro], error: null });
    insert.mockResolvedValue({ error: null });

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AcompanhamentoFuncional pacienteId="paciente-ficticio" />
      </QueryClientProvider>,
    );
    const retomar = await screen.findByRole("button", { name: `Reavaliar: ${meta.tarefa}` });
    expect(screen.getByText(/Reavaliação atrasada desde/)).toBeInTheDocument();
    fireEvent.click(retomar);
    expect(screen.getByLabelText("Tarefa importante para o paciente")).toHaveFocus();
    expect(screen.getByLabelText("Tarefa importante para o paciente")).toHaveValue(meta.tarefa);
    expect(screen.getByLabelText("Próxima reavaliação (opcional)")).toHaveValue("");
    expect(screen.getByLabelText("Resposta do paciente e orientação discutida")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar reavaliação" }));
    expect(screen.getByLabelText("Tarefa importante para o paciente")).toHaveValue("");
    fireEvent.click(retomar);
    fireEvent.change(screen.getByLabelText("Meta combinada"), { target: { value: "Meta ajustada da reavaliação" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar acompanhamento" }));

    await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      dados: expect.objectContaining({
        "Meta combinada": "Meta ajustada da reavaliação",
        acompanhamento_funcional: expect.objectContaining({
          meta_id: identificarMeta(lerAcompanhamento(dados)!),
        }),
      }),
    })));
  });

  it("não consulta registros de um usuário sem acesso clínico", () => {
    clinico.ativo = false;
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <AcompanhamentoFuncional pacienteId="paciente-ficticio" />
      </QueryClientProvider>,
    );
    expect(container).toBeEmptyDOMElement();
    expect(eq).not.toHaveBeenCalled();
  });
});
