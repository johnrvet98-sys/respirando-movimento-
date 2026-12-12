import { describe, expect, it, vi } from "vitest";
import { completarComandoRespira, entenderComando, type Intencao } from "@/lib/respira-comandos";
import { abaDisponivel, lerBuscaPaciente } from "@/lib/navegacao-paciente";
import { executarExtra, responderExtra } from "@/server/respira-extra.server";
import type { AcaoRespira } from "@/server/respira.server";

const hoje = "2026-12-12";
const interpretar = (texto: string) => entenderComando(texto, hoje, { servicos: [], profissionais: [] });

describe("novos comandos da Respira", () => {
  it.each([
    ["Quais são os seus comandos?", { tipo: "catalogo" }],
    ["Respira, você pode abrir o Assistente Clínico?", { tipo: "navegar", pagina: "assistente clinico" }],
    ["Me leve para o CRM", { tipo: "navegar", pagina: "crm" }],
    ["Abra a agenda", { tipo: "navegar", pagina: "agenda" }],
    ["Procure protocolos de ombro", { tipo: "buscar_biblioteca", busca: "ombro", modulo: "Protocolos" }],
    ["Buscar teste de Phalen", { tipo: "buscar_biblioteca", busca: "phalen", modulo: "Testes especiais" }],
    ["Pesquise hérnia de disco na biblioteca", { tipo: "buscar_biblioteca", busca: "hernia de disco", modulo: null }],
    ["Abra as evoluções da paciente Ana Silva", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana silva" }],
    ["Abra o acompanhamento de Ana Silva", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "acompanhamento", nome: "ana silva" }],
    ["Mostre os relatos do portal da paciente Ana", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "acompanhamento", nome: "ana" }],
    ["Abra a prescrição de Ana", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "ana" }],
    ["Mostre exercícios de ombro", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "ombro" }],
    ["Mostre a avaliação de Ana", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" }],
    ["Mude o número de celular de Ana para +55 (31) 99999-0000", { tipo: "atualizar_telefone", nome: "ana", telefone: "+55 (31) 99999-0000" }],
    ["Quero trocar o telefone de Ana Parana", { tipo: "atualizar_telefone", nome: "ana parana", telefone: null }],
    ["Agenda de amanhã", { tipo: "agenda", data: "2026-12-13" }],
    ["Qual o telefone da Ana?", { tipo: "telefone", nome: "ana" }],
    ["Última evolução da Ana", { tipo: "ultima_evolucao", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("entende o telefone enviado em uma resposta separada", () => {
    const ultima = "(31) 99999-0000";
    const pedido = "Atualizar telefone de Ana Silva";
    expect(interpretar(completarComandoRespira(ultima, pedido))).toMatchObject({
      tipo: "atualizar_telefone", nome: "ana silva", telefone: ultima,
    });
    expect(completarComandoRespira(ultima, "Agenda de hoje")).toBe(ultima);
  });
});

function contexto(clinico: boolean) {
  return { userId: "usuario-teste", supabase: { rpc: vi.fn().mockResolvedValue({ data: clinico }), from: vi.fn() } };
}

const paciente = { id: "paciente-teste", nome: "Ana Silva" };
const versao = "2026-12-12T13:20:07.324218+00:00";

function args(frase: string, ctx = contexto(true)) {
  return {
    ctx, texto: frase, i: interpretar(frase), acoes: [] as AcaoRespira[], hoje,
    servicos: [], profissionais: [], meuProf: null,
  };
}

describe("execução no aplicativo", () => {
  it("consulta apenas o catálogo e monta um link com os filtros da ficha", async () => {
    const x = args("Busque teste de Phalen");
    const r = await responderExtra(x);
    const link = new URL(r?.links?.[0]?.url ?? "", "https://app.example");
    expect(link.pathname).toBe("/assistente-clinico");
    expect(Object.fromEntries(link.searchParams)).toEqual({
      modulo: "Testes especiais", regiao: "Punho e mão", topico: "Phalen",
    });
    expect(x.ctx.supabase.from).not.toHaveBeenCalled();
  });

  it.each([
    { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" },
    { tipo: "abrir_aba_paciente", aba: "assistente", painel: "acompanhamento", nome: "ana" },
    { tipo: "buscar_biblioteca", busca: "ombro", modulo: "Protocolos" },
    { tipo: "navegar", pagina: "assistente clinico" },
  ] satisfies Intencao[])("respeita as permissões para $tipo", async (i) => {
    const x = args("", contexto(false));
    const r = await responderExtra({ ...x, i });
    expect(r?.texto).toMatch(/equipe clínica/);
    expect(r?.links).toBeUndefined();
    expect(x.ctx.supabase.from).not.toHaveBeenCalled();
  });

  it("abre o painel de acompanhamento pelo mesmo endereço aceito no prontuário", async () => {
    const x = args("Abra os relatos do portal de Ana Silva");
    x.ctx.supabase.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [paciente] }),
    });
    const r = await responderExtra(x);
    const link = new URL(r?.links?.[0]?.url ?? "", "https://app.example");
    expect(link.pathname).toBe("/pacientes/paciente-teste");
    const busca = lerBuscaPaciente(Object.fromEntries(link.searchParams));
    expect(busca).toEqual({ aba: "assistente", painel: "acompanhamento" });
    expect(abaDisponivel(busca, true)).toBe("assistente");
    expect(abaDisponivel(busca, false)).toBe("agenda");
  });

  it("ignora valores de URL inválidos e mantém as abas existentes", () => {
    expect(lerBuscaPaciente({ aba: "assistente", painel: "__proto__" })).toEqual({ aba: "assistente" });
    expect(lerBuscaPaciente({ aba: "evolucoes", painel: "mapa" })).toEqual({ aba: "evolucoes" });
    expect(abaDisponivel(lerBuscaPaciente({ aba: "avaliacoes" }), false)).toBe("avaliacoes");
  });

  it("prepara a troca sem gravar e recusa o cartão se o cadastro mudou", async () => {
    const x = args("Atualizar telefone de Ana Silva para (31) 99999-0000");
    const update = vi.fn().mockReturnThis();
    const eq = vi.fn().mockReturnThis();
    x.ctx.supabase.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [paciente] }),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: { telefone: null, telefone_e164: null, updated_at: versao } })
        .mockResolvedValueOnce({ data: { id: paciente.id } })
        .mockResolvedValueOnce({ data: null }),
      eq,
      update,
    });
    await responderExtra(x);
    expect(update).not.toHaveBeenCalled();
    const acao = x.acoes[0]!;
    expect(acao).toMatchObject({ tipo: "atualizar_telefone", paciente_id: paciente.id, telefone: "5531999990000", versao });
    await expect(executarExtra(x.ctx, acao)).resolves.toMatch(/atualizado/);
    expect(update).toHaveBeenCalledWith({ telefone: "(31) 99999-0000", telefone_e164: "5531999990000" });
    expect(eq).toHaveBeenCalledWith("updated_at", versao);
    await expect(executarExtra(x.ctx, acao)).rejects.toThrow(/cadastro mudou/);
  });

  it("pede para escolher o paciente quando o nome é ambíguo", async () => {
    const x = args("Atualizar telefone de Ana para (31) 99999-0000");
    x.ctx.supabase.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [paciente, { id: "outro", nome: "Ana Costa" }] }),
    });
    const r = await responderExtra(x);
    expect(r?.sugestoes).toEqual(["Atualizar telefone de Ana Silva para (31) 99999-0000", "Atualizar telefone de Ana Costa para (31) 99999-0000"]);
    expect(x.acoes).toHaveLength(0);
  });
});
