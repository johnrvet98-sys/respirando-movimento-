import { describe, expect, it } from "vitest";
import { addDaysISO, formatPhone, localToISO, normalizePhoneBR, renderTemplate, startOfWeekISO } from "@/lib/format";
import { camposFaltando, parseEstrutura, sanitizarRespostas } from "@/lib/avaliacao";

describe("telefone", () => {
  it("normaliza números brasileiros", () => {
    expect(normalizePhoneBR("(31) 98822-9875")).toBe("5531988229875");
    expect(normalizePhoneBR("+55 31 98822-9875")).toBe("5531988229875");
    expect(normalizePhoneBR("123")).toBeNull();
    expect(formatPhone("5531988229875")).toBe("(31) 98822-9875");
  });
});

describe("datas", () => {
  it("converte horário de São Paulo para UTC", () => {
    expect(localToISO("2026-12-07", "09:30")).toBe("2026-12-07T12:30:00.000Z");
  });
  it("calcula semana e dias", () => {
    expect(startOfWeekISO("2026-12-13")).toBe("2026-12-07");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("modelo de mensagem", () => {
  it("substitui variáveis", () => {
    expect(renderTemplate("Olá {paciente} às {hora}{x}", { paciente: "Ana", hora: "10:00" })).toBe("Olá Ana às 10:00");
  });
});

describe("avaliações", () => {
  const secoes = parseEstrutura([
    {
      id: "s",
      titulo: "T",
      campos: [
        { id: "a", rotulo: "Dor", tipo: "escala_0_10", obrigatorio: true },
        { id: "b", rotulo: "Inválido", tipo: "bogus" },
        { id: "m", rotulo: "M", tipo: "multipla_escolha", opcoes: ["x", "y"] },
      ],
    },
  ]);
  it("descarta campos desconhecidos", () => {
    expect(secoes[0]?.campos.map((c) => c.id)).toEqual(["a", "m"]);
  });
  it("aponta obrigatórios vazios", () => {
    expect(camposFaltando(secoes, {})).toEqual(["Dor"]);
  });
  it("sanitiza respostas do link público", () => {
    expect(sanitizarRespostas(secoes, { a: "14", m: ["x", "z"], extra: 1 })).toEqual({ a: 10, m: ["x"] });
  });
});

import { horariosLivres } from "@/lib/slots";

describe("agendamento online", () => {
  const janelas = [{ profissional_id: "p1", dia_semana: 1, inicio: "08:00", fim: "10:00" }];
  it("gera horários dentro da janela e respeita duração", () => {
    const s = horariosLivres({ data: "2026-12-14", duracaoMin: 50, janelas, ocupados: [], agora: new Date("2026-12-01T00:00:00Z"), antecedenciaMin: 0 });
    expect(s.map((x) => x.inicio)).toEqual(["2026-12-14T11:00:00.000Z", "2026-12-14T11:30:00.000Z", "2026-12-14T12:00:00.000Z"]);
  });
  it("remove horários ocupados e os que já passaram", () => {
    const s = horariosLivres({
      data: "2026-12-14",
      duracaoMin: 50,
      janelas,
      ocupados: [{ profissional_id: "p1", inicio: "2026-12-14T11:30:00.000Z", fim: "2026-12-14T12:20:00.000Z" }],
      agora: new Date("2026-12-14T10:50:00Z"),
      antecedenciaMin: 30,
    });
    expect(s).toEqual([]);
  });

  it("remove horários repetidos das janelas sobrepostas do mesmo profissional", () => {
    const s = horariosLivres({
      data: "2026-12-14", duracaoMin: 30,
      janelas: [
        ...janelas,
        { profissional_id: "p1", dia_semana: 1, inicio: "09:00", fim: "10:30" },
        { profissional_id: "p2", dia_semana: 1, inicio: "09:00", fim: "09:30" },
      ],
      ocupados: [], agora: new Date("2026-12-01T00:00:00Z"), antecedenciaMin: 0,
    });
    expect(s).toHaveLength(6);
    expect(s.filter(({ inicio }) => inicio === "2026-12-14T12:00:00.000Z")).toEqual([
      { inicio: "2026-12-14T12:00:00.000Z", profissional_id: "p1" },
      { inicio: "2026-12-14T12:00:00.000Z", profissional_id: "p2" },
    ]);
  });
});

import { calcularIndicadores, parado, situacaoAcao } from "@/lib/crm";
import type { CrmEtapaRow, LeadRow } from "@/integrations/supabase/types";

describe("funil CRM", () => {
  const etapa = (o: number, chave: string, tipo = "aberta", dias: number | null = 2): CrmEtapaRow => ({
    id: chave, chave, nome: chave, ordem: o, tipo, cor: "#000", created_at: "", descricao: null, acao_padrao: null, acao_prazo_horas: 24, dias_alerta: dias,
  });
  const etapas = [etapa(1, "novo"), etapa(3, "avaliacao_agendada"), etapa(4, "avaliacao_realizada"), etapa(6, "ganho", "ganho", null), etapa(7, "perdido", "perdido", null)];
  const lead = (p: Partial<LeadRow>): LeadRow => ({
    id: Math.random().toString(), nome: "x", telefone: null, telefone_e164: null, email: null, origem: "whatsapp", interesse: null, etapa_id: "novo",
    responsavel_id: null, valor_estimado: null, observacoes: null, motivo_perda: null, paciente_id: null, ultima_interacao_at: "", nao_lidas: 0,
    created_at: "", updated_at: "", etapa_desde: new Date().toISOString(), etapa_max_ordem: 1, proxima_acao: null, proxima_acao_em: null,
    aguardando_desde: null, primeira_mensagem_em: null, primeira_resposta_em: null, tentativas_sem_resposta: 0, fechado_em: null, ...p,
  });

  it("calcula conversão, comparecimento e resposta em 5 min", () => {
    const leads = [
      lead({ etapa_id: "ganho", etapa_max_ordem: 6, primeira_mensagem_em: "2026-12-01T10:00:00Z", primeira_resposta_em: "2026-12-01T10:03:00Z" }),
      lead({ etapa_id: "perdido", etapa_max_ordem: 3, motivo_perda: "Preço", primeira_mensagem_em: "2026-12-01T10:00:00Z", primeira_resposta_em: "2026-12-01T10:20:00Z" }),
      lead({ etapa_id: "novo" }),
      lead({ etapa_id: "avaliacao_realizada", etapa_max_ordem: 4 }),
    ];
    const r = calcularIndicadores(leads, etapas);
    expect(r.conversao).toBe(25);
    expect(r.comparecimento).toBe(67);
    expect(r.respostaMediaMin).toBe(12);
    expect(r.respondidosEm5).toBe(50);
    expect(r.motivos).toEqual([["Preço", 1]]);
  });

  it("marca lead parado e ação vencida", () => {
    const antigo = new Date(Date.now() - 3 * 86400000).toISOString();
    expect(parado({ etapa_desde: antigo }, etapas[0])).toBe(true);
    expect(parado({ etapa_desde: new Date().toISOString() }, etapas[0])).toBe(false);
    expect(situacaoAcao({ proxima_acao_em: new Date(Date.now() - 60000).toISOString() })).toBe("vencida");
    expect(situacaoAcao({ proxima_acao_em: null })).toBe("sem_acao");
  });
});

// ---------------------------------------------------------------------------
import { __teste as arq } from "@/lib/importar-arquivo";
import { converterValor, encontrarModelo, encontrarPaciente, montarAvaliacao, montarNovoModelo, paraDataISO, type AvaliacaoImportada } from "@/lib/importacao";

describe("importação de fichas", () => {
  it("lê CSV com ; e aspas", () => {
    expect(arq.csv('Nome;Obs\n"Ana; Maria";"diz ""oi"""\nJoão;x')).toEqual([["Nome", "Obs"], ["Ana; Maria", 'diz "oi"'], ["João", "x"]]);
  });
  it("converte colunas e datas do Excel", () => {
    expect(arq.colunaIndice("AB12")).toBe(27);
    expect(arq.serialParaData(45658)).toBe("2025-01-01");
    expect(paraDataISO("5/3/90")).toBe("1990-03-05");
  });
  it("converte valores pelo tipo do campo", () => {
    expect(converterValor("sim_nao", "Não")).toBe(false);
    expect(converterValor("escala_0_10", "EVA 7/10")).toBe(7);
    expect(converterValor("numero", "1.250,5")).toBe(1250.5);
    expect(converterValor("multipla_escolha", "lombar, cervical", ["Cervical", "Lombar"])).toEqual(["Lombar", "Cervical"]);
  });
  it("acha paciente por CPF, telefone+nome ou nome+nascimento", () => {
    const base = [
      { id: "1", nome: "Ana Souza", cpf: "123.456.789-00", telefone_e164: "5511999990000", data_nascimento: null },
      { id: "2", nome: "Bruno Lima", cpf: null, telefone_e164: null, data_nascimento: "1990-01-01" },
    ];
    const p = { nome: "X", cpf: "12345678900", data_nascimento: null, sexo: null, telefone: null, email: null, endereco: null, profissao: null, contato_emergencia: null, observacoes: null, avaliacoes: [] };
    expect(encontrarPaciente(p, null, base)?.id).toBe("1");
    expect(encontrarPaciente({ ...p, cpf: null, nome: "ana s." }, "5511999990000", base)?.id).toBe("1");
    expect(encontrarPaciente({ ...p, cpf: null, nome: "BRUNO LIMA", data_nascimento: "1990-01-01" }, null, base)?.id).toBe("2");
    expect(encontrarPaciente({ ...p, cpf: null, nome: "Bruno Lima", data_nascimento: "1991-01-01" }, null, base)).toBeNull();
  });
  it("usa modelo existente e guarda o que sobra em 'Outros dados importados'", () => {
    const av: AvaliacaoImportada = {
      titulo: "anamnese", categoria: "anamnese", data: null,
      secoes: [{ titulo: "Dor", campos: [{ rotulo: "Intensidade da dor", tipo: "texto", valor: "8" }, { rotulo: "Usa palmilha?", tipo: "sim_nao", valor: "sim" }] }],
    };
    const modelo = { id: "m", nome: "Anamnese", estrutura: [] };
    expect(encontrarModelo(av.titulo, [modelo])?.id).toBe("m");
    const est = [{ id: "s1", titulo: "Dor", campos: [{ id: "c1", rotulo: "Intensidade da dor", tipo: "escala_0_10" as const }] }];
    const r = montarAvaliacao(av, est);
    expect(r.respostas["c1"]).toBe(8);
    expect(r.snapshot).toHaveLength(2);
    expect(r.snapshot[1]?.campos[0]?.rotulo).toBe("Dor — Usa palmilha?");
    const n = montarNovoModelo(av);
    expect(n.estrutura[0]?.campos.map((c) => c.tipo)).toEqual(["texto", "sim_nao"]);
    expect(Object.values(n.respostas)).toEqual(["8", true]);
  });
});
