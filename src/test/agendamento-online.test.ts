import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { horariosDisponiveis, solicitarAgendamento } from "@/lib/agendamento-online.functions";

const { from, horariosLivres } = vi.hoisted(() => ({ from: vi.fn(), horariosLivres: vi.fn() }));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validar: ((dados: unknown) => unknown) | undefined;
    const api = {
      inputValidator: (fn: (dados: unknown) => unknown) => {
        validar = fn;
        return api;
      },
      handler: (handler: (contexto: { data: unknown }) => unknown) => async ({ data }: { data: unknown }) =>
        handler({ data: validar ? validar(data) : data }),
    };
    return api;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from } }));
vi.mock("@/lib/slots", () => ({ horariosLivres }));

const dados = {
  servicoId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  profissionalId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  inicio: "2026-12-15T12:00:00.000Z",
  nome: "Ana   Luz",
  telefone: "31999990000",
  consentimento: false,
};
const cadastroAntigo = { id: "beatriz", nome: "Beatriz Luz", data_nascimento: "1977-01-01", consentimento_whatsapp_at: null };
const cadastroAna = { id: "ana", nome: "Ana Lúz", data_nascimento: "1990-01-01", consentimento_whatsapp_at: null };

function respostaTabela(tabela: string, data: unknown, count?: number) {
  const resposta = { data, error: null, count };
  const consultaPronta = Promise.resolve(resposta);
  const consulta = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(resposta),
    maybeSingle: vi.fn().mockResolvedValue(resposta),
    then: consultaPronta.then.bind(consultaPronta),
  };
  from.mockImplementationOnce((recebida) => {
    expect(recebida).toBe(tabela);
    return consulta;
  });
  return consulta;
}

function prepararDisponibilidade() {
  respostaTabela("clinic_settings", { agendamento_online_ativo: true, agendamento_antecedencia_horas: 1, agendamento_dias_max: 30 });
  respostaTabela("servicos", { id: dados.servicoId, nome: "Pilates", duracao_min: 40 });
  respostaTabela("profissionais", [{ id: dados.profissionalId, nome: "Profissional de teste" }]);
  respostaTabela("profissional_horarios", []);
  respostaTabela("agendamentos", []);
  horariosLivres.mockReturnValue([{ inicio: dados.inicio, profissional_id: dados.profissionalId }]);
}

beforeEach(() => {
  from.mockReset();
  horariosLivres.mockReset();
  vi.setSystemTime(new Date("2026-12-14T14:00:00Z"));
});

afterEach(() => vi.useRealTimers());

describe("agendamento online no servidor", () => {
  it.each(["2027-01-01", "2026-02-30", "0000-01-01"])("recusa nascimento inválido antes de consultar o banco (%s)", async (nascimento) => {
    expect(await solicitarAgendamento({ data: { ...dados, nascimento } })).toMatchObject({
      ok: false, error: "Informe uma data de nascimento válida.",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("rejeita consulta de horários de um dia inexistente", async () => {
    await expect(horariosDisponiveis({ data: { servicoId: dados.servicoId, profissionalId: null, data: "2026-02-30" } }))
      .rejects.toThrow();
    expect(from).not.toHaveBeenCalled();
  });

  it("vincula o pedido ao paciente pelo nome quando outro cadastro compartilha o telefone", async () => {
    prepararDisponibilidade();
    respostaTabela("pacientes", [cadastroAntigo, cadastroAna]);
    const pedidos = respostaTabela("agendamentos", null, 2);
    const registro = respostaTabela("agendamentos", null);
    expect(await solicitarAgendamento({ data: dados })).toMatchObject({ ok: true });
    expect(pedidos.eq).toHaveBeenCalledWith("pacientes.telefone_e164", "5531999990000");
    expect(registro.insert).toHaveBeenCalledWith(expect.objectContaining({ paciente_id: "ana" }));
  });

  it("pede data de nascimento diante de homônimos sem criar nem vincular um pedido", async () => {
    prepararDisponibilidade();
    const cadastros = respostaTabela("pacientes", [cadastroAna, { ...cadastroAna, id: "outra-ana", data_nascimento: "2000-01-01" }]);
    expect(await solicitarAgendamento({ data: dados })).toMatchObject({
      ok: false, error: "Informe sua data de nascimento para identificar seu cadastro.",
    });
    expect(cadastros.insert).not.toHaveBeenCalled();
    expect(from).toHaveBeenCalledTimes(6);
  });

  it("usa a data de nascimento para distinguir cadastros de mesmo nome e telefone", async () => {
    prepararDisponibilidade();
    respostaTabela("pacientes", [cadastroAna, { ...cadastroAna, id: "outra-ana", data_nascimento: "2000-01-01" }]);
    respostaTabela("agendamentos", null, 1);
    const registro = respostaTabela("agendamentos", null);
    expect(await solicitarAgendamento({ data: { ...dados, nascimento: "2000-01-01" } })).toMatchObject({ ok: true });
    expect(registro.insert).toHaveBeenCalledWith(expect.objectContaining({ paciente_id: "outra-ana" }));
  });

  it("cria um cadastro separado para outra pessoa que usa o mesmo telefone", async () => {
    prepararDisponibilidade();
    respostaTabela("pacientes", [cadastroAntigo]);
    respostaTabela("agendamentos", null, 1);
    const novo = respostaTabela("pacientes", { id: "nova-ana" });
    const registro = respostaTabela("agendamentos", null);
    expect(await solicitarAgendamento({ data: dados })).toMatchObject({ ok: true });
    expect(novo.insert).toHaveBeenCalledWith(expect.objectContaining({ telefone_e164: "5531999990000", nome: dados.nome }));
    expect(registro.insert).toHaveBeenCalledWith(expect.objectContaining({ paciente_id: "nova-ana" }));
  });

  it("considera os pedidos do telefone antes de cadastrar outra pessoa com esse número", async () => {
    prepararDisponibilidade();
    const cadastros = respostaTabela("pacientes", [cadastroAntigo]);
    const pedidos = respostaTabela("agendamentos", null, 3);
    expect(await solicitarAgendamento({ data: dados })).toMatchObject({ ok: false, error: expect.stringContaining("pedidos aguardando") });
    expect(pedidos.eq).toHaveBeenCalledWith("pacientes.telefone_e164", "5531999990000");
    expect(cadastros.insert).not.toHaveBeenCalled();
  });
});
