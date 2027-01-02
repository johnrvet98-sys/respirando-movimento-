import { describe, expect, it, vi } from "vitest";
import { acharEtapaCrm, completarComandoRespira, entenderComando, exemplosParecidos, feriadoNacional, feriadosEntre, pascoa, tipoDocumentoPedido, type Intencao } from "@/lib/respira-comandos";
import { abaDisponivel, lerBuscaPaciente } from "@/lib/navegacao-paciente";
import { haQuantoTempo, lerValorBR } from "@/lib/format";
import { executarExtra, responderExtra } from "@/server/respira-extra.server";
import { destaqueAgora, resumoPico, type AcaoRespira } from "@/server/respira.server";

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
    // atalho "Escrever evolução" do agendamento: só aceita id de agendamento válido e só na aba Evoluções
    const idAgendamento = "0b7c1a2e-1111-4222-8333-123456789abc";
    expect(lerBuscaPaciente({ aba: "evolucoes", nova: idAgendamento })).toEqual({ aba: "evolucoes", nova: idAgendamento });
    expect(lerBuscaPaciente({ aba: "evolucoes", nova: "qualquer coisa" })).toEqual({ aba: "evolucoes" });
    expect(lerBuscaPaciente({ aba: "agenda", nova: idAgendamento })).toEqual({ aba: "agenda" });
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

describe("Respira: aulas em grupo, encaixe e próxima semana (vistoria 23/12)", () => {
  const ctx = { servicos: ["Pilates", "Fisioterapia"], profissionais: ["Gabriel Souza", "Ana Paula"] };
  const ler = (texto: string) => entenderComando(texto, "2026-12-23", ctx);
  it.each([
    ["Quem está agendado às 17h hoje", { tipo: "agenda", data: "2026-12-23", ate: "2026-12-23", profissional: null, hora: "17:00" }],
    ["Turma das 8h amanhã", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: null, hora: "08:00" }],
    ["Quem tem horário às 17h com o Gabriel", { tipo: "agenda", data: "2026-12-23", ate: "2026-12-23", profissional: "Gabriel Souza", hora: "17:00" }],
    ["Agenda do Gabriel amanhã", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: "Gabriel Souza" }],
    ["Agenda da semana que vem", { tipo: "agenda", data: "2026-12-28", ate: "2027-01-02", profissional: null }],
    ["Quantos pacientes tem amanhã", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: null }],
    ["Horários livres do Gabriel amanhã", { tipo: "livres", data: "2026-12-24", profissional: "Gabriel Souza", servico: null }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toEqual(esperado));

  it("encaixar funciona como agendar e 'agendar Maria às 17h' continua sendo agendamento", () => {
    expect(ler("Encaixar Pedro sexta 10h pilates")).toMatchObject({ tipo: "agendar", nome: "pedro", data: "2026-12-25", hora: "10:00", servico: "Pilates" });
    expect(ler("Agendar Maria às 17h")).toMatchObject({ tipo: "agendar", nome: "maria", hora: "17:00" });
  });
});

describe("Respira: ontem, anteontem e pagamentos com centavos", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-23", { servicos: [], profissionais: [] });
  it.each([
    ["Quem faltou ontem?", { tipo: "faltas", data: "2026-12-22", ate: "2026-12-22" }],
    ["Faltas de anteontem", { tipo: "faltas", data: "2026-12-21", ate: "2026-12-21" }],
    ["Quanto entrou ontem", { tipo: "fin_recebido", data: "2026-12-22", ate: "2026-12-22", rotulo: "ontem" }],
    ["Agenda de ontem", { tipo: "agenda", data: "2026-12-22", ate: "2026-12-22", profissional: null }],
    ["Recebi 150 da Alice no pix", { tipo: "pagamento", nome: "alice", valor: 150, forma: "pix" }],
    ["Recebi R$ 80,50 do Joaquim em dinheiro", { tipo: "pagamento", nome: "joaquim", valor: 80.5, forma: "dinheiro" }],
    ["Registrar pagamento Alice 120 dia 20/12 cartão", { tipo: "pagamento", nome: "alice", valor: 120, forma: "credito" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toEqual(esperado));

  it("'hoje' e 'amanhã' continuam iguais", () => {
    expect(ler("Agenda de hoje")).toMatchObject({ data: "2026-12-23" });
    expect(ler("Agendar Joaquim amanhã às 15h")).toMatchObject({ tipo: "agendar", data: "2026-12-24", hora: "15:00" });
  });
});

describe("Respira: presença, whats, sumidos e 'o que tem'", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-23", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Marca presença da Alice", { tipo: "status", status: "compareceu", nome: "alice", data: null }],
    ["Marcar presença do Joaquim ontem", { tipo: "status", status: "compareceu", nome: "joaquim", data: "2026-12-22" }],
    ["Confirmar presença da Alice amanhã", { tipo: "status", status: "confirmado", nome: "alice", data: "2026-12-24" }],
    ["Qual o whats da Alice?", { tipo: "telefone", nome: "alice" }],
    ["Pacientes que sumiram", { tipo: "inativos", dias: 30 }],
    ["O que tem pra hoje?", { tipo: "agenda", data: "2026-12-23", ate: "2026-12-23", profissional: null }],
    ["O que temos na sexta", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: null }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toEqual(esperado));

  it("'o que tem no financeiro' não vira agenda e agendar continua igual", () => {
    expect(ler("O que tem no financeiro")).toEqual({ tipo: "ajuda" });
    expect(ler("Agendar Joaquim quarta às 15h pilates")).toMatchObject({ tipo: "agendar", hora: "15:00", servico: "Pilates" });
  });
});

describe("Respira: caixa, ligar e 'quantos agendamentos'", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-23", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Quantos agendamentos amanhã?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: null }],
    ["Quantas consultas hoje", { tipo: "agenda", data: "2026-12-23", ate: "2026-12-23", profissional: null }],
    ["Como está o caixa hoje?", { tipo: "fin_recebido", data: "2026-12-23", ate: "2026-12-23", rotulo: "hoje" }],
    ["Caixa do mês", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31", rotulo: "este mês" }],
    ["Fechamento do caixa de ontem", { tipo: "fin_recebido", data: "2026-12-22", ate: "2026-12-22", rotulo: "ontem" }],
    ["Ligar para a Alice", { tipo: "telefone", nome: "alice" }],
    ["Liga pro Joaquim Vilela", { tipo: "telefone", nome: "joaquim vilela" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toEqual(esperado));

  it("agendar e pagamento continuam iguais", () => {
    expect(ler("Agendar Alice amanhã às 15h")).toMatchObject({ tipo: "agendar", nome: "alice", hora: "15:00" });
    expect(ler("Recebi 150 da Alice no pix")).toMatchObject({ tipo: "pagamento", valor: 150, forma: "pix" });
  });
});

describe("vistoria 24/12 01h: profissional e quem pagou", () => {
  const hojeV = "2026-12-23";
  const lerP = (texto: string) => entenderComando(texto, hojeV, { servicos: ["Pilates"], profissionais: ["Ana", "Gabriel"] });

  it("'semana' não vira filtro da profissional Ana", () => {
    expect(lerP("Agenda da semana que vem")).toMatchObject({ tipo: "agenda", profissional: null });
    expect(lerP("Agenda da Ana amanhã")).toMatchObject({ tipo: "agenda", profissional: "Ana" });
  });

  it("'com o Gabriel' não entra no nome do paciente", () => {
    expect(lerP("Agendar Alice sexta 10h com o Gabriel")).toMatchObject({ tipo: "agendar", nome: "alice", profissional: "Gabriel" });
    expect(lerP("Agendar Alice sexta 10h com a Ana")).toMatchObject({ tipo: "agendar", nome: "alice", profissional: "Ana" });
  });

  it.each([
    ["Quem pagou hoje?", { tipo: "fin_recebido", data: "2026-12-23", ate: "2026-12-23", rotulo: "hoje" }],
    ["Quem já pagou ontem", { tipo: "fin_recebido", data: "2026-12-22", ate: "2026-12-22", rotulo: "ontem" }],
    ["Lista de devedores", { tipo: "fin_nao_pagou" }],
    ["Quem não pagou", { tipo: "fin_nao_pagou" }],
    ["Pacientes atendidos ontem", { tipo: "agenda", data: "2026-12-22", ate: "2026-12-22", profissional: null }],
    ["Quem atendi hoje", { tipo: "agenda", data: "2026-12-23", ate: "2026-12-23", profissional: null }],
  ])("%s", (texto, esperado) => expect(lerP(texto)).toEqual(esperado));
});

describe("vistoria 24/12 03h: agendados, a receber e confirmados", () => {
  const hojeV = "2026-12-24";
  const lerV = (texto: string) => entenderComando(texto, hojeV, { servicos: ["Pilates"], profissionais: ["Ana", "Gabriel"] });

  it.each([
    // antes abria cartão de AGENDAR paciente "quem"
    ["Quem está agendado hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: null }],
    ["Agendados de amanhã", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: null }],
    // antes virava "marcar falta" do paciente "quanto receber"
    ["Quanto falta receber?", { tipo: "fin_nao_pagou" }],
    ["Valores a receber", { tipo: "fin_nao_pagou" }],
    // antes virava "confirmar presença" do paciente "quem"
    ["Quem confirmou amanhã?", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: null }],
    ["Confirmados do Gabriel amanhã", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: "Gabriel" }],
    ["Primeiro paciente de amanhã", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: null }],
    ["A Alice vem amanhã?", { tipo: "consultar_paciente", nome: "alice" }],
    ["O Joaquim volta quando?", { tipo: "consultar_paciente", nome: "joaquim" }],
  ])("%s", (texto, esperado) => expect(lerV(texto)).toEqual(esperado));

  it("comandos antigos continuam iguais", () => {
    expect(lerV("Quem não confirmou amanhã?")).toEqual({ tipo: "nao_confirmados", data: "2026-12-25" });
    expect(lerV("Confirmar presença da Alice amanhã")).toMatchObject({ tipo: "status", status: "confirmado", nome: "alice" });
    expect(lerV("Marcar falta do Joaquim hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(lerV("Agendar Alice amanhã às 15h")).toMatchObject({ tipo: "agendar", nome: "alice", hora: "15:00" });
  });
});

describe("Respira: cancelados, faltas com 'quem não veio' e mês passado", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Quem desmarcou hoje?", { tipo: "cancelados", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quem cancelou ontem", { tipo: "cancelados", data: "2026-12-23", ate: "2026-12-23" }],
    ["Cancelamentos da semana", { tipo: "cancelados", data: "2026-12-18", ate: "2026-12-24" }],
    ["Desmarcações de amanhã", { tipo: "cancelados", data: "2026-12-25", ate: "2026-12-25" }],
    ["Cancelados da semana que vem", { tipo: "cancelados", data: "2026-12-28", ate: "2027-01-03" }],
    ["Quem não veio ontem?", { tipo: "faltas", data: "2026-12-23", ate: "2026-12-23" }],
    ["Quantos faltaram essa semana", { tipo: "faltas", data: "2026-12-18", ate: "2026-12-24" }],
    ["Faltas do mês passado", { tipo: "faltas", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quanto recebemos no mês passado?", { tipo: "fin_recebido", data: "2026-11-01", ate: "2026-11-30", rotulo: "no mês passado" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toEqual(esperado));

  it("mês passado em janeiro volta para dezembro do ano anterior", () => {
    expect(entenderComando("caixa do mês passado", "2027-01-10", { servicos: [], profissionais: [] })).toMatchObject({ data: "2026-12-01", ate: "2026-12-31" });
  });

  it("cancelar e marcar falta de um paciente continuam iguais", () => {
    expect(ler("Cancelar Joaquim Vilela amanhã")).toMatchObject({ tipo: "cancelar", nome: "joaquim vilela", data: "2026-12-25" });
    expect(ler("Desmarcar Alice sexta")).toMatchObject({ tipo: "cancelar", nome: "alice" });
    expect(ler("Joaquim não veio hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(ler("Caixa do mês")).toMatchObject({ tipo: "fin_recebido", rotulo: "este mês" });
  });
});

describe("Respira: última visita, 'o que tenho' e pagamento atrasado", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Quando foi a última vez que a Alice veio?", { tipo: "ultima_visita", nome: "alice" }],
    ["Quando a Alice veio pela última vez?", { tipo: "ultima_visita", nome: "alice" }],
    ["Quando a Alice veio por último?", { tipo: "ultima_visita", nome: "alice" }],
    ["Quando a Alice esteve aqui por último?", { tipo: "ultima_visita", nome: "alice" }],
    ["Quando a Alice veio por último no pilates?", { tipo: "ultima_visita", nome: "alice" }],
    ["Última sessão da Alice Silva", { tipo: "ultima_visita", nome: "alice silva" }],
    ["Último atendimento do Joaquim", { tipo: "ultima_visita", nome: "joaquim" }],
    ["Quem atrasou o pagamento?", { tipo: "fin_vencidas" }],
    ["Quem está atrasado com a mensalidade?", { tipo: "fin_vencidas" }],
    ["O que tenho amanhã?", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25" }],
    ["O que eu tenho hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("comandos antigos continuam iguais", () => {
    expect(ler("Última evolução da Alice")).toMatchObject({ tipo: "ultima_evolucao", nome: "alice" });
    expect(ler("Alice veio hoje")).toMatchObject({ tipo: "status", status: "compareceu", nome: "alice" });
    expect(ler("Último paciente de hoje")).toMatchObject({ tipo: "agenda" });
    expect(ler("Quando é a próxima sessão da Alice?")).toMatchObject({ tipo: "consultar_paciente", nome: "alice" });
    expect(ler("Mensalidades vencidas")).toMatchObject({ tipo: "fin_vencidas" });
  });
});

describe("Respira: desfazer falta, 'cliente' e 'mostrar a Alice'", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Desfazer falta da Alice", { tipo: "abrir", nome: "alice" }],
    ["Tirar a falta do Joaquim de ontem", { tipo: "abrir", nome: "joaquim" }],
    ["Apagar a presença da Alice", { tipo: "abrir", nome: "alice" }],
    ["Próximo cliente", { tipo: "agenda", data: "2026-12-24" }],
    ["Clientes de amanhã", { tipo: "agenda", data: "2026-12-25" }],
    ["Mostrar a Alice", { tipo: "abrir", nome: "alice" }],
    ["Ver o Joaquim Vilela", { tipo: "abrir", nome: "joaquim vilela" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("comandos antigos continuam iguais", () => {
    expect(ler("Marcar falta do Joaquim hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(ler("Quem faltou ontem?")).toMatchObject({ tipo: "faltas" });
    expect(ler("Abra a agenda")).toMatchObject({ tipo: "navegar", pagina: "agenda" });
    expect(ler("Ver lembretes")).toEqual({ tipo: "ajuda" });
    expect(ler("Cancelar Joaquim Vilela amanhã")).toMatchObject({ tipo: "cancelar", nome: "joaquim vilela" });
  });
});

describe("Respira: 'quantas sessões a Alice tem', 'quem chega primeiro', lista de pacientes e mensagens", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Quantas sessões a Alice tem?", { tipo: "consultar_paciente", nome: "alice" }],
    ["Quantas sessões tem a Alice Silva?", { tipo: "consultar_paciente", nome: "alice silva" }],
    ["Quantas consultas o Joaquim tem marcadas?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["Quantas sessões faltam pra Alice?", { tipo: "consultar_paciente", nome: "alice" }],
    ["Quem chega primeiro amanhã?", { tipo: "agenda", data: "2026-12-25" }],
    ["Quem é o primeiro hoje?", { tipo: "agenda", data: "2026-12-24" }],
    ["Lista de pacientes", { tipo: "navegar", pagina: "pacientes" }],
    ["Abrir lista de pacientes", { tipo: "navegar", pagina: "pacientes" }],
    ["Mensagens não lidas", { tipo: "navegar", pagina: "whatsapp" }],
    ["Abrir conversas", { tipo: "navegar", pagina: "whatsapp" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("contagens da agenda e comandos antigos continuam iguais", () => {
    expect(ler("Quantas sessões tem hoje?")).toMatchObject({ tipo: "agenda", data: "2026-12-24" });
    expect(ler("Quantas consultas tem o Gabriel amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-25", profissional: "Gabriel Souza" });
    expect(ler("Quantas aulas tenho amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-25" });
    expect(ler("Quantas sessões a gente tem na semana")).toMatchObject({ tipo: "agenda" });
    expect(ler("Marcar falta do Joaquim hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(ler("Abrir cadastro da Alice")).toMatchObject({ tipo: "abrir", nome: "alice" });
    expect(ler("Mostrar a Alice")).toMatchObject({ tipo: "abrir", nome: "alice" });
    expect(ler("Ver lembretes")).toEqual({ tipo: "ajuda" });
  });
});

describe("vistoria 24/12 08h: quem chegou, próximos pacientes e paciente novo sem verbo", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    // antes abriam cartão de "marcar presença" para o paciente "quem"
    ["Quem chegou hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quem já chegou?", { tipo: "agenda", data: "2026-12-24" }],
    ["Quantos vieram hoje?", { tipo: "agenda", data: "2026-12-24" }],
    ["Quantos pacientes vieram ontem?", { tipo: "agenda", data: "2026-12-23" }],
    ["Quem veio com o Gabriel?", { tipo: "agenda", profissional: "Gabriel Souza" }],
    ["Próximos pacientes", { tipo: "agenda", data: "2026-12-24" }],
    ["Próximos atendimentos de amanhã", { tipo: "agenda", data: "2026-12-25" }],
    ["Paciente novo Pedro amanhã 10h", { tipo: "agendar", nome: "pedro", novo: true, data: "2026-12-25", hora: "10:00" }],
    ["Novo paciente Pedro Lima sexta às 9h pilates", { tipo: "agendar", nome: "pedro lima", novo: true, servico: "Pilates" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("presença de um paciente e faltas continuam iguais", () => {
    expect(ler("Alice veio hoje")).toMatchObject({ tipo: "status", status: "compareceu", nome: "alice" });
    expect(ler("A Alice chegou")).toMatchObject({ tipo: "status", status: "compareceu", nome: "alice" });
    expect(ler("Quem não veio ontem?")).toMatchObject({ tipo: "faltas", data: "2026-12-23" });
    // sem data nem hora não abre cartão: leva ao cadastro (só leitura) e sugere marcar com o nome
    expect(ler("Novo paciente Pedro")).toEqual({ tipo: "cadastrar_paciente", nome: "pedro" });
  });
});

describe("vistoria 24/12 09h: perguntas com “?” não abrem cartão; ficha, agora e fechamento", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza", "Ana Paula"] });
  it.each([
    // antes abriam cartões de confirmar presença / marcar presença / marcar falta
    ["A Alice confirmou?", { tipo: "consultar_paciente", nome: "alice" }],
    ["Alice confirmou amanhã?", { tipo: "consultar_paciente", nome: "alice" }],
    ["A Alice veio hoje?", { tipo: "ultima_visita", nome: "alice" }],
    ["O Joaquim faltou?", { tipo: "ultima_visita", nome: "joaquim" }],
    ["Alice não veio?", { tipo: "ultima_visita", nome: "alice" }],
    ["Quem tenho agora?", { tipo: "agenda", data: "2026-12-24" }],
    ["Quem está agora", { tipo: "agenda", data: "2026-12-24" }],
    ["Dados da Alice", { tipo: "abrir", nome: "alice" }],
    ["Informações do Joaquim Vilela", { tipo: "abrir", nome: "joaquim vilela" }],
    ["Quem é a Alice?", { tipo: "abrir", nome: "alice" }],
    ["Cadê o Joaquim?", { tipo: "abrir", nome: "joaquim" }],
    ["Fechamento do dia", { tipo: "resumo", data: "2026-12-24" }],
    ["Relatório do dia", { tipo: "resumo" }],
    ["Como foi o dia?", { tipo: "resumo" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("ordens (sem “?” ou com verbo) continuam abrindo o cartão de Confirmar", () => {
    expect(ler("Alice veio hoje")).toMatchObject({ tipo: "status", status: "compareceu", nome: "alice" });
    expect(ler("A Alice confirmou")).toMatchObject({ tipo: "status", status: "confirmado", nome: "alice" });
    expect(ler("Joaquim faltou ontem")).toMatchObject({ tipo: "status", status: "faltou", data: "2026-12-23" });
    expect(ler("Confirmar Alice amanhã?")).toMatchObject({ tipo: "status", status: "confirmado" });
    expect(ler("Marcar falta do Joaquim hoje?")).toMatchObject({ tipo: "status", status: "faltou" });
    expect(ler("Quem é o próximo?")).toMatchObject({ tipo: "agenda" });
    expect(ler("Quem é a primeira?")).toMatchObject({ tipo: "agenda" });
    expect(ler("Dados da avaliação")).toEqual({ tipo: "ajuda" });
    expect(ler("Fechamento do caixa")).toMatchObject({ tipo: "fin_recebido" });
    expect(ler("Quem chegou hoje?")).toMatchObject({ tipo: "agenda" });
  });
});

describe("vistoria 24/12 10h: 'agendamentos da Alice' não abre cartão de agendar; quais pacientes; pagamentos de hoje", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel"] });
  it.each([
    // antes abria o cartão de AGENDAR a Alice
    ["Agendamentos da Alice", { tipo: "consultar_paciente", nome: "alice" }],
    ["Horários da Alice", { tipo: "consultar_paciente", nome: "alice" }],
    ["Quais os horários da Alice Silva?", { tipo: "consultar_paciente", nome: "alice silva" }],
    ["Consultas do Joaquim", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["Sessões da paciente Alice", { tipo: "consultar_paciente", nome: "alice" }],
    // antes procurava um paciente chamado "quais"
    ["Quais pacientes vêm amanhã?", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25" }],
    ["Quais pacientes tenho hoje?", { tipo: "agenda", data: "2026-12-24" }],
    ["Quem atendo hoje à tarde?", { tipo: "agenda", data: "2026-12-24" }],
    ["Pagamentos de hoje", { tipo: "fin_recebido", data: "2026-12-24", ate: "2026-12-24", rotulo: "hoje" }],
    ["Recebimentos de ontem", { tipo: "fin_recebido", data: "2026-12-23", rotulo: "ontem" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("continua igual: agenda do dia, agendar e pagamentos vencidos/registrar", () => {
    expect(ler("Atendimentos de hoje")).toMatchObject({ tipo: "agenda", data: "2026-12-24" });
    expect(ler("Agendar Alice amanhã às 10h")).toMatchObject({ tipo: "agendar", nome: "alice", hora: "10:00" });
    expect(ler("Pagamentos vencidos")).toEqual({ tipo: "fin_vencidas" });
    expect(ler("Registrar pagamento da Alice 150")).toMatchObject({ tipo: "pagamento", nome: "alice", valor: 150 });
    expect(ler("Quem atendi ontem?")).toMatchObject({ tipo: "agenda", data: "2026-12-23" });
  });
});

describe("vistoria 24/12 10h: quando não entende, mostra só exemplos parecidos", () => {
  it("prioriza exemplos com palavras do pedido e limita a 6", () => {
    const r = exemplosParecidos("caixa da semana passada");
    expect(r).toHaveLength(6);
    expect(r).toContain("Como está o caixa hoje?");
    expect(r).toContain("Quanto recebemos no mês passado?");
  });
  it("sem nada parecido, devolve exemplos básicos sem repetir", () => {
    const r = exemplosParecidos("xyz");
    expect(r[0]).toBe("Resumo do dia");
    expect(new Set(r).size).toBe(r.length);
  });
});

describe("vistoria 24/12 11h: abas do paciente sem verbo, 'tem horário?' e 'tem alguém às 8h?'", () => {
  const ctx = { servicos: ["Pilates", "Avaliação"], profissionais: ["Gabriel Souza"] };
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", ctx);
  it.each([
    ["Documentos da Alice", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "alice" }],
    ["Avaliação da Alice Silva", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "alice silva" }],
    ["Exercícios do Joaquim", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "joaquim" }],
    ["Mapa corporal da Alice", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "mapa", nome: "alice" }],
    ["Prontuário da Alice", { tipo: "abrir", nome: "alice" }],
    ["Tem horário amanhã de manhã?", { tipo: "livres", data: "2026-12-25" }],
    ["Temos horário na sexta com Gabriel?", { tipo: "livres", data: "2026-12-25", profissional: "Gabriel Souza" }],
    ["Tem alguém às 8h?", { tipo: "agenda", data: "2026-12-24", hora: "08:00" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("não confunde com biblioteca nem com agendar", () => {
    // não abre a aba de um paciente "ombro"; desde a vistoria 25/12 17h busca na biblioteca (só leitura)
    expect(ler("Exercícios de ombro")).toMatchObject({ tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "ombro" });
    expect(ler("Avaliação de hoje").tipo).toBe("ajuda");
    expect(ler("Mostre exercícios de ombro")).toMatchObject({ tipo: "buscar_biblioteca", modulo: "Exercícios" });
    expect(ler("Agendar avaliação da Alice amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "alice", servico: "Avaliação" });
  });
});

describe("vistoria 24/12 09h: mensagens para responder, pagamentos pendentes e histórico", () => {
  it.each([
    ["Mensagens para responder", { tipo: "crm_esperando" }],
    ["Conversas não respondidas", { tipo: "crm_esperando" }],
    ["Quem falta responder?", { tipo: "crm_esperando" }],
    ["Pagamentos pendentes", { tipo: "fin_nao_pagou" }],
    ["Mensalidades pendentes", { tipo: "fin_nao_pagou" }],
    ["Quem está atrasado no pagamento?", { tipo: "fin_vencidas" }],
    ["Histórico da Alice", { tipo: "abrir", nome: "alice" }],
    ["Situação do Joaquim Vilela", { tipo: "abrir", nome: "joaquim vilela" }],
    ["Paciente Alice", { tipo: "abrir", nome: "alice" }],
    ["Paciente novo Pedro amanhã às 10h", { tipo: "agendar", nome: "pedro", novo: true }],
    ["Mandar mensagem para Alice: responder depois", { tipo: "mensagem", nome: "alice" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("'contas a pagar' (despesa da clínica) não vira cobrança de paciente", () => {
    expect(interpretar("Contas a pagar").tipo).not.toBe("fin_nao_pagou");
  });
});

describe("vistoria 24/12 10h: faltosos e novos contatos", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Pacientes faltosos", { tipo: "faltas", data: "2026-11-25", ate: "2026-12-24" }],
    ["Quem mais falta?", { tipo: "faltas", data: "2026-11-25", ate: "2026-12-24" }],
    ["Quem falta muito", { tipo: "faltas", data: "2026-11-25", ate: "2026-12-24" }],
    ["Faltosos do mês", { tipo: "faltas", data: "2026-12-01", ate: "2026-12-24" }],
    ["Quem mais faltou no mês passado?", { tipo: "faltas", data: "2026-11-01", ate: "2026-11-30" }],
    ["Novos contatos", { tipo: "crm_novos", data: "2026-12-24" }],
    ["Quem entrou em contato hoje?", { tipo: "crm_novos", data: "2026-12-24" }],
    ["Quem entrou em contato ontem", { tipo: "crm_novos", data: "2026-12-23" }],
    ["Quem procurou a clínica hoje?", { tipo: "crm_novos", data: "2026-12-24" }],
  ])("entende %s", (frase, esperado) => expect(ler(frase)).toEqual(esperado));

  it("marcar falta de um paciente e o telefone continuam iguais", () => {
    expect(ler("Marcar falta da Alice hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "alice" });
    expect(ler("Quem faltou ontem?")).toMatchObject({ tipo: "faltas", data: "2026-12-23" });
    expect(ler("Contato da Alice")).toEqual({ tipo: "telefone", nome: "alice" });
  });

  it("faltas de vários dias mostram quem mais faltou primeiro", async () => {
    const linhas = [
      { inicio: "2026-12-02T12:00:00Z", pacientes: { nome: "Bruno Lima" }, servicos: { nome: "Pilates" } },
      { inicio: "2026-12-05T12:00:00Z", pacientes: { nome: "Alice Souza" }, servicos: null },
      { inicio: "2026-12-09T12:00:00Z", pacientes: { nome: "Bruno Lima" }, servicos: { nome: "Pilates" } },
      { inicio: "2026-12-12T12:00:00Z", pacientes: { nome: "Carla Dias" }, servicos: null },
      { inicio: "2026-12-16T12:00:00Z", pacientes: { nome: "Bruno Lima" }, servicos: { nome: "Pilates" } },
      { inicio: "2026-12-19T12:00:00Z", pacientes: { nome: "Carla Dias" }, servicos: null },
    ];
    const x = { ...args("Pacientes faltosos"), i: ler("Pacientes faltosos"), hoje: "2026-12-24" };
    x.ctx.supabase.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lt: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: linhas }),
    });
    const r = await responderExtra(x);
    expect(r?.texto).toContain("Quem mais faltou: Bruno Lima (3), Carla Dias (2)");
    expect(r?.sugestoes).toEqual(["Telefone de Bruno Lima", "Telefone de Carla Dias", "Telefone de Alice Souza"]);
    expect(x.acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 11h: remarcar com \"passar\", confirmações, contas atrasadas e aniversariantes do mês", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Passar a Ana para sexta 10h", { tipo: "remarcar", nome: "ana", data: "2026-12-25", hora: "10:00" }],
    ["Passe o Joaquim pra amanhã às 9", { tipo: "remarcar", nome: "joaquim", data: "2026-12-25", hora: "09:00" }],
    ["Confirmações de amanhã", { tipo: "nao_confirmados", data: "2026-12-25" }],
    ["Contas atrasadas", { tipo: "fin_vencidas" }],
    ["Pendências financeiras", { tipo: "fin_vencidas" }],
    ["Boletos vencidos", { tipo: "fin_vencidas" }],
    ["Leads parados", { tipo: "crm_atrasadas" }],
    ["Contatos esquecidos", { tipo: "crm_atrasadas" }],
    ["Aniversariantes de janeiro", { tipo: "aniversariantes", data: "2027-01-01", ate: "2027-01-31" }],
    ["Quem faz aniversário em dezembro?", { tipo: "aniversariantes", data: "2026-12-01", ate: "2026-12-31" }],
    ["Aniversariantes do mês que vem", { tipo: "aniversariantes", data: "2027-01-01", ate: "2027-01-31" }],
    ["Aniversariantes 10 de janeiro", { tipo: "aniversariantes", data: "2027-01-10", ate: "2027-01-10" }],
  ])("entende %s", (frase, esperado) => expect(ler(frase)).toEqual(esperado));

  it("mover lead de etapa, confirmar paciente e aniversariantes da semana continuam iguais", () => {
    expect(ler("Passar a Ana para agendado")).toEqual({ tipo: "mover_lead", nome: "ana", etapa: "agendado" });
    expect(ler("Confirmar a Ana amanhã")).toEqual({ tipo: "status", status: "confirmado", nome: "ana", data: "2026-12-25" });
    expect(ler("Aniversariantes da semana")).toEqual({ tipo: "aniversariantes", data: "2026-12-24", ate: "2026-12-30" });
  });
});

describe("vistoria 24/12 12h: portal, horário marcado e horários do profissional", () => {
  const ctx = { servicos: ["Pilates"], profissionais: ["Carla Souza", "Gabriel"] };
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", ctx);
  it.each<[string, Intencao]>([
    ["Manda o link do portal pra Ana", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "ana" }],
    ["Gerar acesso ao portal do Joaquim", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "joaquim" }],
    ["A Ana tem horário marcado?", { tipo: "consultar_paciente", nome: "ana" }],
    ["O Joaquim já tem consulta agendada amanhã?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["A Carla tem horário marcado amanhã?", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25", profissional: "Carla Souza" }],
    ["Horários da Carla", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: "Carla Souza" }],
    ["Consultas do Gabriel", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24", profissional: "Gabriel" }],
  ])("entende %s", (frase, esperado) => expect(ler(frase)).toEqual(esperado));

  it("link de agendamento, horários do paciente e quem tem horário continuam iguais", () => {
    expect(ler("Mandar link de agendamento para Ana")).toEqual({ tipo: "link", nome: "ana" });
    expect(ler("Horários da Ana")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
    expect(ler("Mostre os relatos do portal da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", painel: "acompanhamento", nome: "ana" });
    expect(ler("Quem tem horário marcado amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-25" });
  });
});

describe("vistoria 24/12 13h: serviços reais da clínica, evolução nova e dados de cadastro", () => {
  const servicos = ["Acupuntura", "Avaliação fisioterapêutica", "Consulta Reabilitação Vestibular", "Pilates", "Reabilitação Vestibular", "Reavaliação", "Sessão de fisioterapia"];
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos, profissionais: ["Gabriel Souza"] });

  it.each([
    ["Marcar avaliação para Pedro amanhã 9h", { tipo: "agendar", nome: "pedro", servico: "Avaliação fisioterapêutica", hora: "09:00" }],
    ["Marcar consulta da Alice amanhã 10h", { tipo: "agendar", nome: "alice", servico: null }],
    ["Agendar Alice sexta 15h fisioterapia", { tipo: "agendar", nome: "alice", servico: "Sessão de fisioterapia" }],
    ["Agendar reabilitação vestibular para Alice sexta 15h", { tipo: "agendar", nome: "alice", servico: "Reabilitação Vestibular" }],
    ["Agendar reavaliação da Alice amanhã 8h", { tipo: "agendar", nome: "alice", servico: "Reavaliação" }],
    ["Escrever evolução da Alice", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "alice" }],
    ["Nova evolução para o Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["Registrar evolução do paciente Joaquim Vilela", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim vilela" }],
    ["Última evolução da Ana", { tipo: "ultima_evolucao", nome: "ana" }],
    ["Endereço da Alice", { tipo: "abrir", nome: "alice" }],
    ["E-mail do Joaquim", { tipo: "abrir", nome: "joaquim" }],
    ["CPF da Alice Silva", { tipo: "abrir", nome: "alice silva" }],
    ["Endereço da clínica", { tipo: "ajuda" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 24/12 14h: bloquear agenda, lembretes, páginas e agradecimento", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Bloquear agenda sexta à tarde", { tipo: "bloquear_agenda" }],
    ["Fechar a agenda sexta", { tipo: "bloquear_agenda" }],
    ["Folga na sexta", { tipo: "bloquear_agenda" }],
    ["Bloquear horário da Carla amanhã", { tipo: "bloquear_agenda" }],
    ["Lembretes de amanhã", { tipo: "lembretes", data: "2026-12-25" }],
    ["Quem recebe lembrete amanhã?", { tipo: "lembretes", data: "2026-12-25" }],
    ["Lembretes de hoje", { tipo: "lembretes", data: "2026-12-24" }],
    ["Enviar lembretes de amanhã", { tipo: "lembretes", data: "2026-12-25" }],
    ["Abrir meu perfil", { tipo: "navegar", pagina: "meu perfil" }],
    ["Abrir configurações", { tipo: "navegar", pagina: "configuracoes" }],
    ["Ver equipe", { tipo: "navegar", pagina: "fisioterapeutas" }],
    ["Abrir comprovante", { tipo: "navegar", pagina: "comprovante" }],
    ["Muito obrigada, Respira!", { tipo: "agradecimento" }],
    ["Valeu", { tipo: "agradecimento" }],
    ["Abra a Ana", { tipo: "abrir", nome: "ana" }],
    ["Marcar pilates para Ana amanhã 8h", { tipo: "agendar", nome: "ana", servico: "Pilates" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("bloquear agenda explica o limite e leva à Agenda, sem cartão de confirmar", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "bloquear_agenda" }, texto: "bloquear agenda", acoes, hoje: "2026-12-24", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.links?.[0]?.para).toBe("/agenda");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 15h: período no nome, quem marcou e conversa com paciente", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Marcar Alice hoje à tarde", { tipo: "agendar", nome: "alice", data: "2026-12-24", hora: null }],
    ["Agendar Pedro amanhã de manhã", { tipo: "agendar", nome: "pedro", data: "2026-12-25" }],
    ["Encaixar a Alice hoje à noite", { tipo: "agendar", nome: "alice" }],
    ["Encaixe hoje à tarde", { tipo: "agendar", nome: "", data: "2026-12-24" }],
    ["Quantas sessões a Alice ainda tem no pacote?", { tipo: "consultar_paciente", nome: "alice" }],
    ["Quem marcou hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quem agendou essa semana?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-26" }],
    ["Quem marcou pelo site?", { tipo: "pedidos" }],
    ["Abrir conversa com a Alice", { tipo: "telefone", nome: "alice" }],
    ["Conversa da Alice Silva", { tipo: "telefone", nome: "alice silva" }],
    ["Chamar o Joaquim no zap", { tipo: "telefone", nome: "joaquim" }],
    ["Abrir conversas", { tipo: "navegar", pagina: "whatsapp" }],
    ["Agendar Alice amanhã às 15h", { tipo: "agendar", nome: "alice", hora: "15:00" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 24/12 16h: evoluções pendentes, confirmar o dia, voltar ao início e cadastrar paciente", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Evoluções pendentes", { tipo: "evolucoes_pendentes", data: "2026-12-18", ate: "2026-12-24" }],
    ["Quem está sem evolução?", { tipo: "evolucoes_pendentes" }],
    ["Evoluções pendentes do mês", { tipo: "evolucoes_pendentes", data: "2026-12-01", ate: "2026-12-24" }],
    ["Escrever evolução da Alice", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "alice" }],
    ["Última evolução da Alice", { tipo: "ultima_evolucao", nome: "alice" }],
    ["Confirmar amanhã", { tipo: "nao_confirmados", data: "2026-12-25" }],
    ["Confirmar todos de amanhã", { tipo: "nao_confirmados", data: "2026-12-25" }],
    ["Confirmar a Alice amanhã", { tipo: "status", status: "confirmado", nome: "alice", data: "2026-12-25" }],
    ["Voltar ao início", { tipo: "navegar", pagina: "inicio" }],
    ["Página inicial", { tipo: "navegar", pagina: "inicio" }],
    ["Ir pro CRM", { tipo: "navegar", pagina: "crm" }],
    ["Voltar para a agenda", { tipo: "navegar", pagina: "agenda" }],
    ["Cadastrar paciente Maria", { tipo: "cadastrar_paciente", nome: "maria" }],
    ["Novo cadastro", { tipo: "cadastrar_paciente" }],
    ["Paciente novo Pedro amanhã às 10h", { tipo: "agendar", nome: "pedro", novo: true }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("cadastrar paciente não cria nada: só leva à lista de Pacientes", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "cadastrar_paciente" }, texto: "Cadastrar paciente", acoes, hoje: "2026-12-24", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.links?.[0]?.para).toBe("/pacientes");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 17h: quem ainda não chegou, trocar horário e pacientes novos", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Quem ainda não chegou?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quem atendeu hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Alice chegou", { tipo: "status", status: "compareceu", nome: "alice" }],
    ["Trocar horário da Alice", { tipo: "remarcar", nome: "alice", data: null, hora: null }],
    ["Trocar o horário da Alice para sexta 10h", { tipo: "remarcar", nome: "alice", data: "2026-12-25", hora: "10:00" }],
    ["Alterar a data do Joaquim para segunda", { tipo: "remarcar", nome: "joaquim", data: "2026-12-28" }],
    ["Trocar telefone da Alice para 31999990000", { tipo: "atualizar_telefone", nome: "alice" }],
    ["Pacientes novos este mês", { tipo: "pacientes_novos", data: "2026-12-01", ate: "2026-12-24" }],
    ["Quem começou essa semana?", { tipo: "pacientes_novos", data: "2026-12-18", ate: "2026-12-24" }],
    ["Quantos pacientes se cadastraram mês passado?", { tipo: "pacientes_novos", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quem entrou em contato hoje?", { tipo: "crm_novos", data: "2026-12-24" }],
    ["Novo paciente Pedro amanhã às 10h", { tipo: "agendar", nome: "pedro", novo: true }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("pacientes novos só lê e lista com link para a ficha", async () => {
    const linhas = [{ id: "p1", nome: "Alice Souza", created_at: "2026-12-20T13:00:00Z" }];
    const consulta: Record<string, unknown> = {};
    for (const m of ["select", "gte", "lt", "order"]) consulta[m] = () => consulta;
    consulta.limit = async () => ({ data: linhas, error: null });
    const acoes: AcaoRespira[] = [];
    const ctx = { supabase: { from: () => consulta }, userId: "u1" };
    const r = await responderExtra({ ctx, i: { tipo: "pacientes_novos", data: "2026-12-01", ate: "2026-12-24" }, texto: "Pacientes novos", acoes, hoje: "2026-12-24", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("Alice Souza");
    expect(r?.links?.[0]?.para).toBe("/pacientes/p1");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 18h: pacientes ativos e próximo atendimento", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Quantos pacientes ativos?", { tipo: "pacientes_ativos" }],
    ["Pacientes ativos", { tipo: "pacientes_ativos" }],
    ["Total de pacientes ativos", { tipo: "pacientes_ativos" }],
    ["Quantos pacientes estão ativos?", { tipo: "pacientes_ativos" }],
    ["Quantos alunos ativos temos?", { tipo: "pacientes_ativos" }],
    ["Quantos pacientes tenho hoje?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quantos pacientes amanhã?", { tipo: "agenda", data: "2026-12-25" }],
    ["Qual o próximo atendimento?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Quando é a próxima sessão?", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Próxima sessão da Ana", { tipo: "consultar_paciente", nome: "ana" }],
    ["Próximo horário livre", { tipo: "proximo_livre" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("pacientes ativos só conta (sem ações)", async () => {
    let chamada = 0;
    const contagens = [42, 7];
    const ctx = { supabase: { from: () => ({ select: () => ({ eq: async () => ({ count: contagens[chamada++], error: null, data: null }) }) }) }, userId: "u1" };
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx, i: { tipo: "pacientes_ativos" }, texto: "Quantos pacientes ativos?", acoes, hoje: "2026-12-24", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("42 pacientes ativos");
    expect(r?.texto).toContain("Cadastros inativos: 7");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 19h: financeiro com outras palavras", () => {
  const ler = (frase: string) => entenderComando(frase, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Pacientes em atraso", { tipo: "fin_vencidas" }],
    ["Quem está em atraso?", { tipo: "fin_vencidas" }],
    ["Mensalidades em atraso", { tipo: "fin_vencidas" }],
    ["Receita da semana", { tipo: "fin_recebido", data: "2026-12-18", ate: "2026-12-24" }],
    ["Qual foi a receita do mês?", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
    ["Receita do mês passado", { tipo: "fin_recebido", data: "2026-11-01", ate: "2026-11-30" }],
    ["Ana chegou em atraso", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["Ana chegou atrasada", { tipo: "status", status: "compareceu", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("'receita' de exercícios não vira financeiro", () => {
    expect(ler("Receita de exercícios da Ana").tipo).not.toBe("fin_recebido");
  });
});

describe("vistoria 24/12 20h: leads do período, link de exercícios e lembretes", () => {
  const ler = (frase: string) => entenderComando(frase, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Leads da semana", { tipo: "crm_novos", data: "2026-12-18", ate: "2026-12-24" }],
    ["Leads do mês", { tipo: "crm_novos", data: "2026-12-01", ate: "2026-12-24" }],
    ["Leads novos do mês passado", { tipo: "crm_novos", data: "2026-11-01", ate: "2026-11-30" }],
    ["Contatos da semana", { tipo: "crm_novos", data: "2026-12-18", ate: "2026-12-24" }],
    ["Leads novos", { tipo: "crm_novos", data: "2026-12-24" }],
    ["Mostrar leads", { tipo: "navegar", pagina: "crm" }],
    ["Abrir o funil", { tipo: "navegar", pagina: "crm" }],
    ["Mandar link de exercícios para Alice", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "alice" }],
    ["Enviar o link dos exercícios pra Ana Silva", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "ana silva" }],
    ["Mandar link de agendamento para Alice", { tipo: "link", nome: "alice" }],
    ["Quais lembretes saem amanhã?", { tipo: "lembretes", data: "2026-12-25" }],
    ["Lembretes que vão sair sexta", { tipo: "lembretes", data: "2026-12-25" }],
    ["Mover Alice para Avaliação", { tipo: "mover_lead", nome: "alice", etapa: "avaliacao" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("leads do período vão até o início do dia seguinte e mostram a data", async () => {
    const filtros: Record<string, string> = {};
    const consulta = {
      select: () => consulta,
      gte: (_c: string, v: string) => { filtros["gte"] = v; return consulta; },
      lt: (_c: string, v: string) => { filtros["lt"] = v; return consulta; },
      order: () => consulta,
      limit: async () => ({ data: [{ nome: "Bia", origem: "site", interesse: null, created_at: "2026-12-20T13:00:00Z" }], error: null }),
    };
    const ctx = { supabase: { from: () => consulta }, userId: "u1" };
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx, i: { tipo: "crm_novos", data: "2026-12-18", ate: "2026-12-24" }, texto: "Leads da semana", acoes, hoje: "2026-12-24", servicos: [], profissionais: [], meuProf: null } as never);
    expect(filtros["lt"]).toContain("2026-12-25");
    expect(r?.texto).toContain("de 18/12 a 24/12 (1)");
    expect(r?.texto).toContain("20/12");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 24/12 21h", () => {
  it.each([
    ["Quanto ganhei essa semana?", { tipo: "fin_recebido", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quanto a clínica faturou ontem?", { tipo: "fin_recebido", data: "2026-12-11", ate: "2026-12-11", rotulo: "ontem" }],
    ["Quanto arrecadamos hoje", { tipo: "fin_recebido", data: "2026-12-12", rotulo: "hoje" }],
    ["Quem pediu horário?", { tipo: "pedidos" }],
    ["Quem solicitou agendamento?", { tipo: "pedidos" }],
    ["Quem marcou hoje?", { tipo: "agenda" }],
    ["Pacientes sem retorno", { tipo: "inativos", dias: 30 }],
    ["Alunos que não voltaram", { tipo: "inativos", dias: 30 }],
    ["Pacientes sem retorno há 60 dias", { tipo: "inativos", dias: 60 }],
    ["Leads sem retorno", { tipo: "crm_atrasadas" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 24/12 22h", () => {
  it.each([
    ["Falta evoluir", { tipo: "evolucoes_pendentes" }],
    ["Quem falta evoluir hoje?", { tipo: "evolucoes_pendentes" }],
    ["A Alice faltou", { tipo: "status", status: "faltou", nome: "alice" }],
    ["Tem buraco na agenda amanhã?", { tipo: "livres" }],
    ["Brechas na agenda de sexta", { tipo: "livres" }],
    ["A agenda tem algum espaço hoje?", { tipo: "livres" }],
    ["Pendências", { tipo: "resumo" }],
    ["Quais são as pendências de hoje?", { tipo: "resumo" }],
    ["O que tenho pendente?", { tipo: "resumo" }],
    ["O que falta resolver?", { tipo: "resumo" }],
    ["Evoluções pendentes", { tipo: "evolucoes_pendentes" }],
    ["Pagamentos pendentes", { tipo: "fin_nao_pagou" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 24/12 23h", () => {
  it.each([
    ["O que tem na agenda hoje?", { tipo: "agenda", data: "2026-12-12" }],
    ["O que tem na minha agenda amanhã?", { tipo: "agenda", data: "2026-12-13" }],
    ["Agenda a Alice amanhã às 10h", { tipo: "agendar", nome: "alice", hora: "10:00" }],
    ["Quantas faltas a Alice tem?", { tipo: "faltas", nome: "alice", data: "2026-09-14", ate: "2026-12-12" }],
    ["Faltas do Joaquim Vilela no mês", { tipo: "faltas", nome: "joaquim vilela", data: "2026-12-01" }],
    ["Quantas vezes a Alice faltou?", { tipo: "faltas", nome: "alice" }],
    ["Faltas de ontem", { tipo: "faltas", data: "2026-12-11", ate: "2026-12-11" }],
    ["Faltas da semana", { tipo: "faltas", data: "2026-12-06", ate: "2026-12-12" }],
    ["A Alice faltou?", { tipo: "ultima_visita", nome: "alice" }],
    ["Marcar falta da Alice", { tipo: "status", status: "faltou", nome: "alice" }],
    ["Quantos leads esse mês?", { tipo: "crm_novos", data: "2026-12-01", ate: "2026-12-12" }],
    ["Quantos contatos novos essa semana?", { tipo: "crm_novos" }],
    ["Tem mensagem nova?", { tipo: "crm_esperando" }],
    ["Chegou mensagem no zap?", { tipo: "crm_esperando" }],
    ["Quantas mensagens não lidas?", { tipo: "navegar", pagina: "whatsapp" }],
    ["Mandar mensagem para Alice: oi", { tipo: "mensagem", nome: "alice", texto: "oi" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("faltas da clínica no dia não levam nome de paciente", () => {
    expect(interpretar("Faltas de ontem")).not.toHaveProperty("nome");
  });
});

describe("vistoria 25/12 00h: 'pacientes que…' e pacientes parados", () => {
  it.each([
    ["Pacientes que faltaram ontem", { tipo: "faltas", data: "2026-12-11", ate: "2026-12-11" }],
    ["Pacientes que faltaram essa semana", { tipo: "faltas", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quais pacientes faltaram hoje?", { tipo: "faltas", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quantos alunos faltaram ontem?", { tipo: "faltas", data: "2026-12-11" }],
    ["Pacientes que cancelaram essa semana", { tipo: "cancelados", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quais os pacientes que desmarcaram hoje?", { tipo: "cancelados", data: "2026-12-12" }],
    ["Pacientes que não confirmaram amanhã", { tipo: "nao_confirmados", data: "2026-12-13" }],
    ["Pacientes que vieram hoje", { tipo: "agenda", data: "2026-12-12" }],
    ["Pacientes parados", { tipo: "inativos", dias: 30 }],
    ["Quem está parado?", { tipo: "inativos", dias: 30 }],
    ["Quais alunos estão parados há 60 dias?", { tipo: "inativos", dias: 60 }],
    ["Marcar falta da Alice", { tipo: "status", status: "faltou", nome: "alice" }],
    ["Cancelar a Alice amanhã", { tipo: "cancelar", nome: "alice" }],
    ["Quantos pacientes temos?", { tipo: "pacientes_ativos" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("'pacientes que faltaram' não abre cartão de marcar falta nem de cancelar", () => {
    for (const f of ["Pacientes que faltaram ontem", "Alunos que cancelaram essa semana", "Pacientes que confirmaram amanhã"]) {
      expect(["status", "cancelar"]).not.toContain(interpretar(f).tipo);
    }
  });
});

describe("Respira — vistoria 25/12 01h", () => {
  it.each([
    ["Agenda dia 2 de janeiro", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-02" }],
    ["Agenda 20/12", { tipo: "agenda", data: "2026-12-20", ate: "2026-12-20" }],
    ["Faltou alguém hoje?", { tipo: "faltas", data: "2026-12-12", ate: "2026-12-12" }],
    ["Alguém faltou ontem?", { tipo: "faltas", data: "2026-12-11", ate: "2026-12-11" }],
    ["Teve falta hoje?", { tipo: "faltas", data: "2026-12-12" }],
    ["Alguém desmarcou hoje?", { tipo: "cancelados", data: "2026-12-12" }],
    ["Algum aluno cancelou essa semana?", { tipo: "cancelados", data: "2026-12-06", ate: "2026-12-12" }],
    ["Veio alguém hoje?", { tipo: "agenda", data: "2026-12-12" }],
    ["Aniversariantes da semana que vem", { tipo: "aniversariantes", data: "2026-12-14", ate: "2026-12-20" }],
    // comandos antigos continuam iguais
    ["Agenda dia 2 pra Alice às 10", { tipo: "agendar", nome: "alice", hora: "10:00" }],
    ["Alice faltou", { tipo: "status", status: "faltou", nome: "alice" }],
    ["Cancelar Alice amanhã", { tipo: "cancelar", nome: "alice" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 25/12 02h: turno da agenda, quem pagou no período e sessões que o paciente fez", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Agenda de amanhã à tarde", { tipo: "agenda", data: "2026-12-25", turno: "tarde" }],
    ["Quem tem horário amanhã de manhã?", { tipo: "agenda", data: "2026-12-25", turno: "manha" }],
    ["Quem vem hoje à noite?", { tipo: "agenda", data: "2026-12-24", turno: "noite" }],
    ["Pacientes de amanhã pela manhã", { tipo: "agenda", data: "2026-12-25", turno: "manha" }],
    ["Agenda da Carla de manhã", { tipo: "agenda", profissional: "Carla", turno: "manha" }],
    ["Quem pagou essa semana?", { tipo: "fin_recebido", data: "2026-12-18", ate: "2026-12-24", rotulo: "nos últimos 7 dias" }],
    ["Quem pagou este mês?", { tipo: "fin_recebido", data: "2026-12-01", rotulo: "este mês" }],
    ["Quem pagou mês passado?", { tipo: "fin_recebido", data: "2026-11-01", ate: "2026-11-30", rotulo: "no mês passado" }],
    ["Quantas sessões a Ana fez?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Quantas aulas a Ana já fez até agora?", { tipo: "consultar_paciente", nome: "ana" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("sem turno ou com hora exata continua igual", () => {
    expect(ler("Agenda de amanhã")).not.toHaveProperty("turno");
    expect(ler("Quem vem amanhã às 3 da tarde?")).toMatchObject({ tipo: "agenda", hora: "15:00" });
    expect(ler("Quem vem amanhã às 3 da tarde?")).not.toHaveProperty("turno");
    expect(ler("Agendar Ana amanhã de manhã")).toMatchObject({ tipo: "agendar", nome: "ana", hora: null });
    expect(ler("Quem pagou hoje?")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-24", rotulo: "hoje" });
  });
});

describe("vistoria 25/12 03h: turno nos horários livres, saudações de festas e pagamentos atrasados", () => {
  it.each([
    ["Tem vaga sexta de manhã?", { tipo: "livres", data: "2026-12-18", turno: "manha" }],
    ["Horários livres amanhã à tarde", { tipo: "livres", data: "2026-12-13", turno: "tarde" }],
    ["Tem horário livre hoje à noite?", { tipo: "livres", data: "2026-12-12", turno: "noite" }],
    ["Feliz Natal, Respira!", { tipo: "resumo", data: "2026-12-12" }],
    ["Boas festas", { tipo: "resumo" }],
    ["Feliz ano novo!", { tipo: "resumo" }],
    ["Quais pagamentos estão atrasados?", { tipo: "fin_vencidas" }],
    ["Quais mensalidades estão vencidas?", { tipo: "fin_vencidas" }],
    ["Contas que ficaram atrasadas", { tipo: "fin_vencidas" }],
  ])("%s", (frase, esperado) => expect(interpretar(frase)).toMatchObject(esperado));

  it("horários livres sem turno continuam sem filtro", () => {
    expect(interpretar("Horários livres amanhã")).not.toHaveProperty("turno");
    expect(interpretar("Agendar Ana amanhã de manhã").tipo).toBe("agendar");
  });
});

describe("vistoria 25/12 04h: resumo do mês, mensagens sem resposta e confirmações", () => {
  it.each([
    ["Quantos atendimentos fizemos esse mês?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Total de atendimentos do mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Agenda deste mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quantas sessões tivemos no mês passado?", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quem mandou mensagem e não respondemos?", { tipo: "crm_esperando" }],
    ["Quem mandou mensagem hoje?", { tipo: "crm_esperando" }],
    ["Falta confirmar quem amanhã?", { tipo: "nao_confirmados", data: "2026-12-13" }],
    ["Prontuários pendentes", { tipo: "evolucoes_pendentes" }],
    ["Lista de pacientes ativos", { tipo: "pacientes_ativos" }],
  ])("%s", (frase, esperado) => expect(interpretar(frase)).toMatchObject(esperado));

  it("comandos antigos parecidos continuam iguais", () => {
    expect(interpretar("Mande mensagem para Ana dizendo oi")).toMatchObject({ tipo: "mensagem", nome: "ana", texto: "oi" });
    expect(interpretar("Confirmar Ana amanhã")).toMatchObject({ tipo: "status", status: "confirmado", nome: "ana" });
    expect(interpretar("Agenda de amanhã")).toMatchObject({ tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" });
    expect(interpretar("Prontuário da Ana")).toMatchObject({ tipo: "abrir", nome: "ana" });
  });
});

describe("vistoria 25/12 05h: faturamento por mês, WhatsApp e quem está agora", () => {
  it.each([
    ["Quanto faturamos em novembro?", { tipo: "fin_recebido", data: "2026-11-01", ate: "2026-11-30", rotulo: "em novembro" }],
    ["Quem pagou em dezembro?", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
    ["Faturamento de março", { tipo: "fin_recebido", data: "2026-03-01", ate: "2026-03-31" }],
    ["Quanto recebemos dia 5 de dezembro?", { tipo: "fin_recebido", data: "2026-12-05", ate: "2026-12-05" }],
    ["Abrir configurações do WhatsApp", { tipo: "navegar", pagina: "whatsapp" }],
    ["Conectar o WhatsApp", { tipo: "navegar", pagina: "conexao do whatsapp" }],
    ["O WhatsApp está conectado?", { tipo: "navegar", pagina: "conexao do whatsapp" }],
    ["Tem alguém agora?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quem está na sala agora?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quantas sessões restam no pacote da Alice?", { tipo: "consultar_paciente", nome: "alice" }],
  ])("%s", (frase, esperado) => expect(interpretar(frase)).toMatchObject(esperado));

  it("comandos antigos parecidos continuam iguais", () => {
    expect(interpretar("Telefone da Alice")).toMatchObject({ tipo: "telefone", nome: "alice" });
    expect(interpretar("Abrir configurações")).toMatchObject({ tipo: "navegar", pagina: "configuracoes" });
    expect(interpretar("Faturamento do mês")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-01", rotulo: "este mês" });
    expect(interpretar("Quantas sessões faltam pra Alice?")).toMatchObject({ tipo: "consultar_paciente", nome: "alice" });
  });
});

describe("vistoria 25/12 06h: ficha com verbo, remarcar falado e novo paciente", () => {
  it.each([
    ["Ver histórico da Ana", { tipo: "abrir", nome: "ana" }],
    ["Mostrar os dados da Alice", { tipo: "abrir", nome: "alice" }],
    ["Me mostra o CPF da Alice", { tipo: "abrir", nome: "alice" }],
    ["Mostre o histórico do Joaquim", { tipo: "abrir", nome: "joaquim" }],
    ["Passa a Ana para quinta às 10h", { tipo: "remarcar", nome: "ana", data: "2026-12-17", hora: "10:00" }],
    ["Joga o Joaquim pra sexta", { tipo: "remarcar", nome: "joaquim", data: "2026-12-18", hora: null }],
    ["Empurra a Alice pra segunda às 9", { tipo: "remarcar", nome: "alice", data: "2026-12-14", hora: "09:00" }],
    ["Novo paciente", { tipo: "cadastrar_paciente" }],
    ["Nova aluna", { tipo: "cadastrar_paciente" }],
    ["Mostrar os dados da clínica", { tipo: "ajuda" }],
  ])("%s", (frase, esperado) => expect(interpretar(frase)).toMatchObject(esperado));

  it("comandos antigos parecidos continuam iguais", () => {
    expect(interpretar("Me passa o telefone da Ana")).toMatchObject({ tipo: "telefone", nome: "ana" });
    expect(interpretar("Novo paciente Pedro amanhã às 10h")).toMatchObject({ tipo: "agendar", nome: "pedro", novo: true });
    expect(interpretar("Remarcar Ana para sexta 9h")).toMatchObject({ tipo: "remarcar", nome: "ana", hora: "09:00" });
    expect(interpretar("Ver a Alice")).toMatchObject({ tipo: "abrir", nome: "alice" });
    expect(interpretar("Histórico da Ana")).toMatchObject({ tipo: "abrir", nome: "ana" });
  });
});

describe("vistoria 25/12 07h: pedidos online, encaixe, agendamentos do dia e despedida", () => {
  it.each([
    ["Agendamentos online pendentes", { tipo: "pedidos" }],
    ["Agendamentos pendentes", { tipo: "pedidos" }],
    ["Marcações pelo site", { tipo: "pedidos" }],
    ["Tem agendamento online?", { tipo: "pedidos" }],
    ["Aprovar agendamento online da Ana", { tipo: "aprovar", nome: "ana" }],
    ["Tem encaixe hoje?", { tipo: "livres", data: "2026-12-12" }],
    ["Dá pra encaixar alguém amanhã de manhã?", { tipo: "livres", data: "2026-12-13", turno: "manha" }],
    ["Encaixe hoje à tarde", { tipo: "agendar", nome: "" }],
    ["Encaixar a Ana amanhã às 10h", { tipo: "agendar", nome: "ana", data: "2026-12-13", hora: "10:00" }],
    ["Agendamentos de amanhã", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["Consultas de segunda", { tipo: "agenda", data: "2026-12-14", ate: "2026-12-14" }],
    ["Tchau", { tipo: "despedida" }],
    ["Até amanhã, Respira", { tipo: "despedida" }],
    ["Bom trabalho", { tipo: "despedida" }],
    ["Obrigado", { tipo: "agradecimento" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 08h: 'não vem' desmarca, 'me leva pro' navega, nomes sem 'já'/'como'", () => {
  it.each([
    ["A Ana não vem amanhã", { tipo: "cancelar", nome: "ana", data: "2026-12-13" }],
    ["O Joaquim não pode vir amanhã", { tipo: "cancelar", nome: "joaquim", data: "2026-12-13" }],
    ["A Alice avisou que não vem", { tipo: "cancelar", nome: "alice", data: null }],
    ["Quem não vem há 30 dias?", { tipo: "inativos", dias: 30 }],
    ["Pacientes que não vem", { tipo: "inativos", dias: 30 }],
    ["Me leva pro CRM", { tipo: "navegar", pagina: "crm" }],
    ["Me leve ao financeiro", { tipo: "navegar", pagina: "financeiro" }],
    ["Quero ir para os pacientes", { tipo: "navegar", pagina: "pacientes" }],
    ["Marcar a Ana como presente", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["A Alice já chegou", { tipo: "status", status: "compareceu", nome: "alice" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 09h: leads esperando, confirmações pendentes e bloquear dia", () => {
  it.each([
    ["Tem lead esperando?", { tipo: "crm_esperando" }],
    ["Algum contato aguardando?", { tipo: "crm_esperando" }],
    ["Leads esperando", { tipo: "crm_esperando" }],
    ["Confirmações pendentes de amanhã", { tipo: "nao_confirmados", data: "2026-12-13" }],
    ["Pendentes de confirmação", { tipo: "nao_confirmados", data: "2026-12-13" }],
    ["Bloquear sexta à tarde", { tipo: "bloquear_agenda" }],
    ["Bloquear amanhã", { tipo: "bloquear_agenda" }],
    ["Preciso bloquear um horário", { tipo: "bloquear_agenda" }],
    ["Leads novos", { tipo: "crm_novos" }],
    ["A Ana confirmou", { tipo: "status", status: "confirmado", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 10h: 'como está a agenda amanhã', semana e débitos", () => {
  it.each([
    ["Como está a agenda amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["Ver agenda amanhã", { tipo: "agenda", data: "2026-12-13" }],
    ["Agenda amanhã à tarde", { tipo: "agenda", data: "2026-12-13", turno: "tarde" }],
    ["Como está a semana?", { tipo: "agenda", data: "2026-12-12" }],
    ["Como fica a semana que vem?", { tipo: "agenda", data: "2026-12-14", ate: "2026-12-19" }],
    // desde 01/01 6h abre o Financeiro da paciente, como "quanto a Ana deve?"
    ["Débitos da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Dívidas", { tipo: "fin_nao_pagou" }],
    ["Agendar Ana amanhã", { tipo: "agendar", nome: "ana", data: "2026-12-13" }],
    ["Agende amanhã às 9", { tipo: "agendar", nome: "", hora: "09:00" }],
    ["Ana pagou 100 no débito", { tipo: "pagamento", nome: "ana", valor: 100, forma: "debito" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 11h: 'quem remarcou?', 'quem não voltou', 'como foi hoje', 'conversas não lidas'", () => {
  it.each([
    ["Quem remarcou?", { tipo: "ajuda" }],
    ["Quantos reagendaram essa semana?", { tipo: "ajuda" }],
    ["Remarca a Ana pra segunda às 10", { tipo: "remarcar", nome: "ana", hora: "10:00" }],
    ["Passa a Ana para quinta às 10h", { tipo: "remarcar", nome: "ana", hora: "10:00" }],
    ["Quem não volta há 2 meses?", { tipo: "inativos", dias: 60 }],
    ["Quem não retornou?", { tipo: "inativos", dias: 30 }],
    ["A Ana não vem amanhã", { tipo: "cancelar", nome: "ana" }],
    ["Como foi hoje?", { tipo: "resumo" }],
    ["Como estamos hoje?", { tipo: "resumo" }],
    ["Como está a agenda hoje?", { tipo: "agenda" }],
    ["Conversas não lidas", { tipo: "crm_esperando" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 12h: evolução que ninguém fez, agenda vazia, anotar na ficha, total de pacientes", () => {
  it.each([
    ["Quem ainda não fez evolução hoje?", { tipo: "evolucoes_pendentes", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quem não evoluiu essa semana?", { tipo: "evolucoes_pendentes" }],
    ["Evolução da Ana", { tipo: "ultima_evolucao", nome: "ana" }],
    ["Escrever evolução da Alice", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "alice" }],
    ["Agenda vazia amanhã?", { tipo: "livres", data: "2026-12-13" }],
    ["Tem buraco na agenda?", { tipo: "livres", data: "2026-12-12" }],
    ["Horários vazios amanhã", { tipo: "livres", data: "2026-12-13" }],
    ["Agendar Ana amanhã às 9", { tipo: "agendar", nome: "ana", data: "2026-12-13", hora: "09:00" }],
    ["Anotar na ficha da Ana: dor melhorou", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Escrever no prontuário do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["Ficha da Ana", { tipo: "abrir", nome: "ana" }],
    ["Total de pacientes", { tipo: "pacientes_ativos" }],
    ["Quantos pacientes cadastrados?", { tipo: "pacientes_ativos" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 13h: lembrete de um paciente só, como foi ontem/semana/mês", () => {
  it.each([
    ["Mandar lembrete pra Ana", { tipo: "lembretes", nome: "ana" }],
    ["Enviar lembrete para o Joaquim", { tipo: "lembretes", nome: "joaquim" }],
    ["Lembrar a Ana do horário de amanhã", { tipo: "lembretes", nome: "ana", data: "2026-12-13" }],
    ["Lembrete pra Alice", { tipo: "lembretes", nome: "alice" }],
    ["Mandar lembretes de amanhã", { tipo: "lembretes", data: "2026-12-13" }],
    ["Mandar lembrete pra todos de amanhã", { tipo: "lembretes", data: "2026-12-13" }],
    ["Enviar lembretes para os pacientes de amanhã", { tipo: "lembretes", data: "2026-12-13" }],
    ["Como foi ontem?", { tipo: "resumo", data: "2026-12-11" }],
    ["Como foi a semana?", { tipo: "agenda", data: "2026-12-06", ate: "2026-12-12" }],
    ["Balanço da semana", { tipo: "agenda", data: "2026-12-06", ate: "2026-12-12" }],
    ["Como foi o mês?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-12" }],
    ["Fechamento do mês passado", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" }],
    ["Como está a semana?", { tipo: "agenda", data: "2026-12-12" }],
    ["Como foi hoje?", { tipo: "resumo", data: "2026-12-12" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
  it("lembrete geral não leva nome", () => {
    expect(interpretar("Lembretes de amanhã")).not.toHaveProperty("nome");
  });
});

describe("vistoria 25/12 14h: período nos leads novos, agenda do profissional num dia", () => {
  it.each([
    ["Novos contatos da semana", { tipo: "crm_novos", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quem entrou em contato essa semana?", { tipo: "crm_novos", data: "2026-12-06", ate: "2026-12-12" }],
    ["Contatos novos do mês passado", { tipo: "crm_novos", data: "2026-11-01", ate: "2026-11-30" }],
    ["Leads novos essa semana", { tipo: "crm_novos", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quem nos procurou esse mês?", { tipo: "crm_novos", data: "2026-12-01", ate: "2026-12-12" }],
    ["Quem me procurou hoje?", { tipo: "crm_novos", data: "2026-12-12" }],
    ["Quem procurou a clínica ontem?", { tipo: "crm_novos", data: "2026-12-11" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
  it("leads de um dia não levam 'ate'", () => {
    expect(interpretar("Leads novos de hoje")).not.toHaveProperty("ate");
  });
  const comProf = (texto: string) => entenderComando(texto, hoje, { servicos: ["Pilates"], profissionais: ["Carla", "Bruno"] });
  it.each([
    ["Horários da Carla amanhã", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13", profissional: "Carla" }],
    ["Consultas do Bruno segunda", { tipo: "agenda", data: "2026-12-14", ate: "2026-12-14", profissional: "Bruno" }],
    ["Atendimentos da Carla semana que vem", { tipo: "agenda", data: "2026-12-14", ate: "2026-12-19", profissional: "Carla" }],
    ["Horários da Carla", { tipo: "agenda", data: "2026-12-12", profissional: "Carla" }],
    ["Horários da Ana", { tipo: "consultar_paciente", nome: "ana" }],
  ])("entende %s com profissionais", (frase, esperado) => {
    expect(comProf(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 15h: ano no financeiro, mensagem com 'que', 'quem atende agora'", () => {
  it.each([
    ["Faturamento do ano", { tipo: "fin_recebido", data: "2026-01-01", ate: "2026-12-12", rotulo: "este ano" }],
    ["Quanto entrou esse ano?", { tipo: "fin_recebido", data: "2026-01-01", ate: "2026-12-12" }],
    ["Quem pagou esse ano?", { tipo: "fin_recebido", data: "2026-01-01", ate: "2026-12-12" }],
    ["Receita do ano passado", { tipo: "fin_recebido", data: "2025-01-01", ate: "2025-12-31", rotulo: "no ano passado" }],
    ["Quanto entrou em 2025?", { tipo: "fin_recebido", data: "2025-01-01", ate: "2025-12-31", rotulo: "em 2025" }],
    ["Quanto entrou hoje?", { tipo: "fin_recebido", data: "2026-12-12", ate: "2026-12-12", rotulo: "hoje" }],
    ["Faturamento do mês", { tipo: "fin_recebido", data: "2026-12-01", rotulo: "este mês" }],
    ["Mandar mensagem pra Ana que amanhã não tem aula", { tipo: "mensagem", nome: "ana", texto: "amanhã não tem aula" }],
    ["Mandar mensagem para a Ana: oi", { tipo: "mensagem", nome: "ana", texto: "oi" }],
    ["Mensagem pra Ana: chego em 10 min", { tipo: "mensagem", nome: "ana", texto: "chego em 10 min" }],
    ["Mandar mensagem pra Ana dizendo que atraso", { tipo: "mensagem", nome: "ana", texto: "atraso" }],
    ["Quem atende agora?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quem está atendendo agora?", { tipo: "agenda", data: "2026-12-12" }],
    ["O que tenho agora?", { tipo: "agenda", data: "2026-12-12" }],
    ["Quem tenho agora?", { tipo: "agenda", data: "2026-12-12" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 25/12 16h: cobranças em atraso e link de agendamento", () => {
  it.each([
    ["Cobranças em atraso", { tipo: "fin_vencidas" }],
    ["Quem tem conta em atraso?", { tipo: "fin_vencidas" }],
    ["Boletos em atraso", { tipo: "fin_vencidas" }],
    ["Pacientes em atraso", { tipo: "fin_vencidas" }],
    ["Link da Ana", { tipo: "link", nome: "ana" }],
    ["O link da Ana Paula", { tipo: "link", nome: "ana paula" }],
    ["Link pra Ana", { tipo: "link", nome: "ana" }],
    ["Passa o link pra Ana", { tipo: "link", nome: "ana" }],
    ["Link de agendamento do João", { tipo: "link", nome: "joao" }],
    ["Mandar link de agendamento pra Ana", { tipo: "link", nome: "ana" }],
    ["Mandar link dos exercícios pra Ana", { tipo: "abrir_aba_paciente", painel: "exercicios", nome: "ana" }],
    ["Passa a Ana pra segunda às 9", { tipo: "remarcar", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });

  it("'link do site' não vira paciente", () => {
    expect(interpretar("Link do site").tipo).not.toBe("link");
  });
});

describe("Respira: telefone sem 'para', mensagem sem texto e biblioteca sem verbo (vistoria 25/12 17h)", () => {
  it.each([
    ["Atualizar telefone da Ana 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["Atualizar telefone da Ana (31) 99999-8888", { tipo: "atualizar_telefone", nome: "ana", telefone: "(31) 99999-8888" }],
    ["Trocar celular do Joaquim 31 98888 7777", { tipo: "atualizar_telefone", nome: "joaquim", telefone: "31 98888 7777" }],
    ["Atualizar telefone da Ana para 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["Mandar mensagem pra Ana", { tipo: "mensagem", nome: "ana", texto: "" }],
    ["Mensagem pra Ana Silva", { tipo: "mensagem", nome: "ana silva", texto: "" }],
    ["Mandar mensagem pra Ana: chego 10 min atrasada", { tipo: "mensagem", nome: "ana", texto: "chego 10 min atrasada" }],
    ["Manda um zap pro Joaquim: chego já", { tipo: "mensagem", nome: "joaquim", texto: "chego já" }],
    ["Exercícios de ombro", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "ombro" }],
    ["Protocolos de joelho", { tipo: "buscar_biblioteca", modulo: "Protocolos", busca: "joelho" }],
    ["Testes para lombar", { tipo: "buscar_biblioteca", modulo: "Testes especiais", busca: "lombar" }],
    ["Escalas de dor", { tipo: "buscar_biblioteca", modulo: "Escalas clínicas", busca: "dor" }],
    ["Biblioteca de exercícios", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "" }],
    ["Exercícios da Ana", { tipo: "abrir_aba_paciente", painel: "exercicios", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado as Partial<Intencao>);
  });

  it("a resposta depois de 'mandar mensagem pra Ana' vira o texto (passa pelo cartão de Confirmar)", () => {
    const comando = completarComandoRespira("Amanhã não vai ter aula", "Mandar mensagem pra Ana");
    expect(interpretar(comando)).toMatchObject({ tipo: "mensagem", nome: "ana", texto: "Amanhã não vai ter aula" });
    expect(completarComandoRespira("deixa", "Mandar mensagem pra Ana")).toBe("deixa");
    expect(completarComandoRespira("Agenda de amanhã", "Mandar mensagem pra Ana")).toBe("Agenda de amanhã");
    expect(completarComandoRespira("Oi", "Mandar link pra Ana")).toBe("Oi");
    expect(completarComandoRespira("Oi", "Mandar mensagem pra Ana: tudo bem?")).toBe("Oi");
  });
});

describe("Respira: abas do Financeiro e pacientes que pararam (vistoria 25/12 18h)", () => {
  it.each([
    ["Despesas do mês", "despesas"],
    ["Contas a pagar", "despesas"],
    ["Quanto gastei esse mês?", "despesas"],
    ["Lançar despesa", "despesas"],
    ["Lucro do mês", "relatorio financeiro"],
    ["Relatório financeiro", "relatorio financeiro"],
    ["Ticket médio", "relatorio financeiro"],
    ["Mensalidades", "mensalidades"],
  ])("%s abre o Financeiro na aba certa", (frase, pagina) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina });
  });

  it.each(["Pacientes que pararam de vir", "Quem parou de vir?", "Alunos que pararam"])("%s lista os pacientes parados", (frase) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "inativos", dias: 30 });
  });

  it("continua entendendo os comandos parecidos de antes", () => {
    expect(interpretar("Mensalidades atrasadas").tipo).toBe("fin_vencidas");
    expect(interpretar("Faturamento do mês").tipo).toBe("fin_recebido");
    expect(interpretar("Quem não pagou?").tipo).toBe("fin_nao_pagou");
    expect(interpretar("Abrir financeiro")).toEqual({ tipo: "navegar", pagina: "financeiro" });
  });

  it("o link da aba vai com o endereço completo", async () => {
    const x = args("Despesas do mês");
    const r = await responderExtra(x);
    expect(r?.links?.[0]).toEqual({ rotulo: "Abrir Despesas (Financeiro)", url: "/financeiro?aba=despesas" });
    expect(x.ctx.supabase.from).not.toHaveBeenCalled();
  });
});

describe("Respira: fisioterapeutas, recibos, receber e próximo vago (vistoria 25/12 19h)", () => {
  it.each(["Cadastrar fisioterapeuta", "Novo profissional", "Adicionar colaboradora"])("%s abre Fisioterapeutas (antes ia para cadastro de paciente)", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "fisioterapeutas" });
  });

  it("cadastro de paciente continua igual", () => {
    expect(interpretar("Cadastrar paciente").tipo).toBe("cadastrar_paciente");
    expect(interpretar("Cadastrar a Maria").tipo).toBe("cadastrar_paciente");
    expect(interpretar("Novo paciente").tipo).toBe("cadastrar_paciente");
  });

  it.each([
    ["Gerar comprovante", undefined],
    ["Recibos", undefined],
    ["Recibo da Ana Júlia", "Ana Júlia"],
    ["Emitir recibo de pagamento para José Silva.", "José Silva"],
  ])("%s abre o Comprovante", (frase, busca) => {
    const r = interpretar(frase);
    expect(r).toMatchObject({ tipo: "navegar", pagina: "comprovante" });
    expect((r as { busca?: string }).busca).toBe(busca);
  });

  it("o link do recibo já leva a busca pelo nome", async () => {
    const x = args("Recibo da Ana Júlia");
    const r = await responderExtra(x);
    expect(r?.links?.[0]).toEqual({ rotulo: "Abrir Comprovante", url: "/comprovante?busca=Ana%20J%C3%BAlia" });
    expect(x.ctx.supabase.from).not.toHaveBeenCalled();
  });

  it.each([
    ["Receber da Ana 200 em dinheiro", { tipo: "pagamento", nome: "ana", valor: 200, forma: "dinheiro" }],
    ["Receba 150 da Ana no pix", { tipo: "pagamento", nome: "ana", valor: 150, forma: "pix" }],
  ])("%s prepara o cartão de pagamento", (frase, esperado) => {
    expect(interpretar(frase)).toEqual(esperado);
  });

  it("'próximo horário vago' procura a próxima vaga", () => {
    expect(interpretar("Próximo horário vago")).toMatchObject({ tipo: "proximo_livre" });
    expect(entenderComando("Qual o próximo horário vago da Dra Carla?", hoje, { servicos: [], profissionais: ["Dra Carla"] })).toMatchObject({ tipo: "proximo_livre", profissional: "Dra Carla" });
  });
});

describe("Respira — vistoria 25/12 20h", () => {
  it.each([
    ["Evoluções de hoje", { tipo: "evolucoes_pendentes", data: hoje, ate: hoje }],
    ["Evoluções da semana", { tipo: "evolucoes_pendentes" }],
    ["Evoluções", { tipo: "evolucoes_pendentes" }],
  ])("%s sem paciente mostra as evoluções pendentes", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("'Evolução da Ana' continua mostrando a última evolução", () => {
    expect(interpretar("Evolução da Ana")).toEqual({ tipo: "ultima_evolucao", nome: "ana" });
  });

  it.each([
    ["Ana pagou?", "ana"],
    ["A Ana já pagou?", "ana"],
    ["O Joaquim acertou tudo?", "joaquim"],
    ["Pagamentos da Ana", "ana"],
    ["Abrir financeiro da Ana Júlia", "ana julia"],
    ["Situação financeira da Maria", "maria"],
  ])("%s abre o Financeiro do paciente", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome });
  });

  it.each([
    ["Quem pagou hoje?", "fin_recebido"],
    ["Ana não pagou", "fin_nao_pagou"],
    ["Débitos da Ana", "abrir_aba_paciente"], // desde 01/01 6h: Financeiro da paciente
    ["Ana pagou 100 no débito", "pagamento"],
  ])("%s continua como antes", (frase, tipo) => {
    expect(interpretar(frase).tipo).toBe(tipo);
  });

  it.each([
    ["Pacientes com sessão hoje", hoje],
    ["Alunos de amanhã", "2026-12-13"],
  ])("%s mostra a agenda do dia", (frase, data) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "agenda", data, ate: data });
  });

  it.each([
    ["Anamnese da Ana", "ana"],
    ["Abrir anamnese da Ana", "ana"],
    ["Ver a anamnese do Joaquim", "joaquim"],
    ["Ficha de anamnese da paciente Maria Silva", "maria silva"],
  ])("%s abre as Avaliações do paciente", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome });
  });

  it.each([
    ["Check-in da Ana", "ana"],
    ["Fazer check-in do Joaquim", "joaquim"],
    ["checkin Maria", "maria"],
  ])("%s marca presença (com cartão de Confirmar)", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "status", status: "compareceu", nome, data: null });
  });

  it.each(["Mensalidades vencendo", "Pacotes vencendo", "Planos vencendo", "Quem tem pacote acabando?", "Tem mensalidade pra vencer?", "Quem renova esse mês?", "Quem precisa renovar o plano?"])(
    "%s abre a aba Mensalidades",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "mensalidades" });
    },
  );

  it("Mensalidades vencidas continua listando as vencidas", () => {
    expect(interpretar("Mensalidades vencidas")).toEqual({ tipo: "fin_vencidas" });
  });

  it.each(["Feriado dia 1", "Vai ter feriado sexta", "Recesso de fim de ano", "A clínica vai estar fechada dia 31"])(
    "%s explica como organizar a agenda (não bloqueia sozinha)",
    (frase) => {
      // desde a vistoria 30/12 01h o dia citado vem junto (para a sugestão "Agenda de dd/mm")
      expect(interpretar(frase)).toMatchObject({ tipo: "bloquear_agenda" });
    },
  );

  it.each(["Lançar despesa de 200 aluguel", "Registrar gasto com material de pilates", "Pagar conta de luz", "Paguei o aluguel", "Nova despesa 80 reais limpeza"])(
    "%s abre a aba Despesas (sem lançar nada)",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "despesas" });
    },
  );

  it.each([
    ["Plano de tratamento da Ana", "ana"],
    ["Abrir plano terapêutico do Joaquim", "joaquim"],
    ["Objetivos do tratamento da Maria Clara", "maria clara"],
  ])("%s abre o Plano terapêutico do paciente", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "plano", nome });
  });

  it.each([
    ["Plano de exercícios da Ana", "abrir_aba_paciente"],
    ["Ana pagou 100 no pix", "pagamento"],
    ["Despesas do mês", "navegar"],
  ])("%s continua como antes", (frase, tipo) => {
    expect(interpretar(frase).tipo).toBe(tipo);
  });

  it.each([
    ["Atestado da Ana", "ana", "Atestado"],
    ["Gerar declaração de comparecimento pro Joaquim", "joaquim", "Declaração de comparecimento"],
    ["Emitir declaração de presença do Joaquim", "joaquim", "Declaração de comparecimento"],
    ["Fazer um encaminhamento para a Maria", "maria", "Encaminhamento"],
    ["Solicitação de exames da Ana Júlia", "ana julia", "Solicitação de exames"],
  ])("%s abre Documentos do paciente e indica o tipo", (frase, nome, tipoDoc) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "documentos", nome });
    expect(tipoDocumentoPedido(frase)).toBe(tipoDoc);
  });

  it.each([
    ["Frequência da Ana", "ana"],
    ["Presenças do Joaquim", "joaquim"],
    ["Como está a assiduidade da Maria?", "maria"],
  ])("%s mostra a última vinda do paciente", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "ultima_visita", nome });
  });

  it.each([
    ["Documentos da Alice", "abrir_aba_paciente"],
    ["Recibo da Ana", "navegar"],
    ["Ana faltou", "status"],
    ["Agendamentos online", "pedidos"],
  ])("%s continua como antes (vistoria 26/12 00h)", (frase, tipo) => {
    expect(interpretar(frase).tipo).toBe(tipo);
  });
  it("Documentos da Alice não indica tipo", () => {
    expect(tipoDocumentoPedido("Documentos da Alice")).toBeNull();
  });
});

describe("vistoria 26/12 01h: falta avisada, primeiro horário e biblioteca", () => {
  it.each([
    ["Ana vai faltar amanhã", "ana", "2026-12-13"],
    ["O Joaquim precisa faltar sexta", "joaquim", "2026-12-18"],
    ["A Alice vai ter que faltar hoje", "alice", hoje],
  ])("%s desmarca pelo cartão de Confirmar", (frase, nome, data) => {
    expect(interpretar(frase)).toEqual({ tipo: "cancelar", nome, data });
  });

  it.each([
    ["Quem vai faltar amanhã?", "2026-12-13"],
    ["Quem não vem amanhã", "2026-12-13"],
    ["Quem não pode vir sexta", "2026-12-18"],
  ])("%s lista os desmarcados do dia", (frase, data) => {
    expect(interpretar(frase)).toEqual({ tipo: "cancelados", data, ate: data });
  });

  it("Primeiro horário disponível vira próximo livre", () => {
    expect(interpretar("Primeiro horário disponível").tipo).toBe("proximo_livre");
    expect(interpretar("Primeiro horário livre amanhã").tipo).toBe("livres");
  });

  it("Biblioteca ombro busca na biblioteca inteira", () => {
    expect(interpretar("Biblioteca ombro")).toEqual({ tipo: "buscar_biblioteca", modulo: null, busca: "ombro" });
  });

  it.each([
    ["Quem não vem mais", "inativos"],
    ["Ana faltou", "status"],
    ["Ana não vem amanhã", "cancelar"],
    ["Biblioteca de exercícios", "buscar_biblioteca"],
  ])("%s continua como antes", (frase, tipo) => {
    expect(interpretar(frase).tipo).toBe(tipo);
  });
});

describe("vistoria 26/12 01h: 'quando a Ana veio', 'mudar a Ana pra quinta', 'mudar o lead Ana para agendado'", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-23", { servicos: [], profissionais: [] });
  it("'quando a Ana veio' é só leitura (antes abria o cartão de MARCAR PRESENÇA)", () => {
    expect(ler("Quando a Ana veio?")).toEqual({ tipo: "ultima_visita", nome: "ana" });
    expect(ler("quando foi que a Ana veio")).toEqual({ tipo: "ultima_visita", nome: "ana" });
    expect(ler("quando o Joaquim compareceu")).toEqual({ tipo: "ultima_visita", nome: "joaquim" });
    expect(ler("a Ana veio hoje")).toEqual({ tipo: "status", status: "compareceu", nome: "ana", data: "2026-12-23" });
  });
  it("mudar/adiantar/antecipar/atrasar com data ou hora remarcam", () => {
    expect(ler("mudar a Ana pra quinta")).toEqual({ tipo: "remarcar", nome: "ana", data: "2026-12-24", hora: null });
    expect(ler("adiantar o Joaquim para 9h")).toEqual({ tipo: "remarcar", nome: "joaquim", data: null, hora: "09:00" });
    expect(ler("antecipar a Alice pra amanhã")).toEqual({ tipo: "remarcar", nome: "alice", data: "2026-12-24", hora: null });
    expect(ler("atrasar a Ana pra 11h")).toEqual({ tipo: "remarcar", nome: "ana", data: null, hora: "11:00" });
  });
  it("'mudar o lead Ana para agendado' move de etapa (antes abria o cartão de AGENDAR)", () => {
    expect(ler("mudar o lead Ana para agendado")).toEqual({ tipo: "mover_lead", nome: "ana", etapa: "agendado" });
    expect(ler("leva o lead Joaquim pra perdido")).toEqual({ tipo: "mover_lead", nome: "joaquim", etapa: "perdido" });
  });
  it("'o lead Maria fechou' e 'a Maria virou paciente' movem no CRM; 'o lead Pedro desistiu' não desmarca horário", () => {
    expect(ler("o lead Maria fechou")).toEqual({ tipo: "mover_lead", nome: "maria", etapa: "fechou" });
    expect(ler("lead Joaquim fechou o pacote de pilates")).toEqual({ tipo: "mover_lead", nome: "joaquim", etapa: "fechou" });
    expect(ler("a Maria virou paciente")).toEqual({ tipo: "mover_lead", nome: "maria", etapa: "fechou" });
    expect(ler("o lead Pedro desistiu")).toEqual({ tipo: "mover_lead", nome: "pedro", etapa: "perdido" });
    expect(ler("a Ana desistiu")).toMatchObject({ tipo: "cancelar", nome: "ana" });
    expect(ler("a Ana fechou")).not.toMatchObject({ tipo: "mover_lead" });
  });
});

describe("haQuantoTempo (resposta de 'quando a Ana veio')", () => {
  it("diz quanto tempo faz em palavras", () => {
    expect([0, 1, 8, 20, 75, 400, 800].map(haQuantoTempo)).toEqual(["hoje", "ontem", "há 8 dias", "há 2 semanas", "há 2 meses", "há mais de 1 ano", "há mais de 2 anos"]);
  });
});

describe("vistoria 26/12 02h: 'falta de ontem' lista faltas, 'relatório de hoje' e 'horários de amanhã'", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: ["Pilates"], profissionais: ["Gabriel Souza"] });
  it.each([
    ["Falta de ontem", { tipo: "faltas", data: "2026-12-23", ate: "2026-12-23" }],
    ["Faltou hoje?", { tipo: "faltas", data: "2026-12-24", ate: "2026-12-24" }],
    ["Falta de hoje", { tipo: "faltas", data: "2026-12-24", ate: "2026-12-24" }],
    ["Relatório de hoje", { tipo: "resumo", data: "2026-12-24" }],
    ["Fechamento de hoje", { tipo: "resumo", data: "2026-12-24" }],
    ["Balanço de ontem", { tipo: "resumo", data: "2026-12-23" }],
    ["Horários de amanhã", { tipo: "agenda", data: "2026-12-25", ate: "2026-12-25" }],
    ["Meus horários de hoje", { tipo: "agenda", data: "2026-12-24", ate: "2026-12-24" }],
    ["Dar falta hoje pra Alice", { tipo: "status", status: "faltou", nome: "alice" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("comandos antigos continuam iguais", () => {
    expect(ler("Marcar falta")).toMatchObject({ tipo: "status", status: "faltou", nome: "" });
    expect(ler("Marcar falta do Joaquim hoje")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(ler("Joaquim faltou ontem")).toMatchObject({ tipo: "status", status: "faltou", nome: "joaquim" });
    expect(ler("Horários livres de amanhã")).toMatchObject({ tipo: "livres", data: "2026-12-25" });
    expect(ler("Horário da Alice")).toMatchObject({ tipo: "consultar_paciente", nome: "alice" });
    expect(ler("Ver lembretes")).toEqual({ tipo: "ajuda" });
  });
});

describe("vistoria 26/12 03h: agenda de um mês, nova aluna e paciente novo só com nome", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-26", { servicos: ["Pilates"], profissionais: ["Carla"] });
  it.each([
    ["Agenda de janeiro", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-31" }],
    ["Agenda do mês que vem", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-31" }],
    ["Agenda do próximo mês", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-31" }],
    ["Agendamentos de fevereiro", { tipo: "agenda", data: "2027-02-01", ate: "2027-02-28" }],
    ["Atendimentos de novembro", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quantas sessões em janeiro?", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-31" }],
    ["Agenda do mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Nova aluna Julia sexta 9h", { tipo: "agendar", nome: "julia", novo: true, data: "2027-01-01", hora: "09:00" }],
    ["Aluno novo Pedro amanhã às 10h", { tipo: "agendar", nome: "pedro", novo: true, data: "2026-12-27", hora: "10:00" }],
    ["Nova paciente Maria", { tipo: "cadastrar_paciente", nome: "maria" }],
    ["Novo paciente Pedro Souza", { tipo: "cadastrar_paciente", nome: "pedro souza" }],
    ["Nova aluna", { tipo: "cadastrar_paciente" }],
    ["Marcar Ana dia 5 de janeiro às 9h", { tipo: "agendar", nome: "ana", data: "2027-01-05", hora: "09:00" }],
    ["Quanto recebi em janeiro?", { tipo: "fin_recebido", data: "2026-01-01", ate: "2026-01-31" }],
    // vistoria 26/12 04h: débito/pacote de UM paciente abre o Financeiro dele; "quantas vezes veio" é só leitura
    ["Quanto a Ana deve?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["A Ana está devendo?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Quanto falta o Joaquim pagar?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Pendências financeiras da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Qual o pacote da Ana?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Mensalidade do Joaquim", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Quem está devendo?", { tipo: "fin_nao_pagou" }],
    ["Quanto a gente deve?", { tipo: "fin_nao_pagou" }],
    ["Mensalidades vencidas", { tipo: "fin_vencidas" }],
    ["Quantas vezes a Ana veio?", { tipo: "ultima_visita", nome: "ana" }],
    ["O Joaquim veio quantas vezes?", { tipo: "ultima_visita", nome: "joaquim" }],
    ["A Ana faltou quantas vezes?", { tipo: "faltas", nome: "ana" }],
    ["Quantas vezes alguém veio?", { tipo: "ajuda" }],
    ["Ana chegou", { tipo: "status", status: "compareceu", nome: "ana" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("paciente novo só com nome não cria nada e sugere marcar com o nome", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "cadastrar_paciente", nome: "maria" }, texto: "Nova paciente Maria", acoes, hoje: "2026-12-26", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("Maria");
    expect(r?.sugestoes).toEqual(["Paciente novo Maria amanhã às 10h"]);
    expect(r?.links?.[0]?.para).toBe("/pacientes");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 26/12 05h: prescrição, avaliação e evoluir pelo nome do paciente", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-26", { servicos: ["Pilates"], profissionais: ["Carla Mendes"] });
  const exercicios = (nome: string) => ({ tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome });
  it.each([
    ["Prescrever exercícios para a Ana", exercicios("ana")],
    ["Passar exercícios pra Ana", exercicios("ana")],
    ["Monta um treino pro Joaquim", exercicios("joaquim")],
    ["Exercícios de casa da Ana", exercicios("ana")],
    ["Nova prescrição para o Joaquim", exercicios("joaquim")],
    ["Mandar exercícios pra Ana", exercicios("ana")],
    ["Prescrever exercícios para lombar", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "lombar" }],
    ["Passar exercícios para gestantes", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "gestantes" }],
    ["Exercícios para lombar", { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: "lombar" }],
    ["Fazer avaliação do Joaquim", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joaquim" }],
    ["Nova avaliação postural da Ana", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" }],
    ["Reavaliar o Joaquim", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joaquim" }],
    ["Evoluir a Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Quem falta evoluir hoje?", { tipo: "evolucoes_pendentes" }],
    ["Passar o lead Ana pra perdido", { tipo: "mover_lead", nome: "ana", etapa: "perdido" }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));

  it("sugestões parecidas ensinam os atalhos clínicos", () => {
    expect(exemplosParecidos("prescrever exercicios")).toContain("Prescrever exercícios para a Alice");
    expect(exemplosParecidos("avaliação")).toContain("Fazer avaliação do Joaquim");
  });
});

describe("vistoria 26/12 06h: vencimentos e cobranças do dia", () => {
  it.each(["O que vence hoje?", "O que vence essa semana?", "Vencimentos da semana", "Mensalidades que vencem amanhã", "Quem paga hoje?", "Cobranças de hoje", "O que tenho pra receber hoje?", "Quem tem que pagar essa semana?"])(
    "%s abre a aba Mensalidades (só navegação)",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "mensalidades" });
    },
  );
  it.each(["Contas que vencem amanhã", "Boletos que vencem essa semana"])("%s abre as Despesas", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "despesas" });
  });
  it.each(["Quem tem que pagar?", "O que tenho pra receber?", "Quanto falta receber?"])("%s lista quem não pagou", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "fin_nao_pagou" });
  });
  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Quem pagou hoje?")).toMatchObject({ tipo: "fin_recebido" });
    expect(interpretar("Mensalidades vencidas")).toEqual({ tipo: "fin_vencidas" });
    expect(interpretar("Contas a pagar")).toEqual({ tipo: "navegar", pagina: "despesas" });
  });
  it("sugestões parecidas mostram o atalho de vencimentos", () => {
    expect(exemplosParecidos("vencimento vence")).toContain("O que vence hoje?");
  });
});

describe("vistoria 26/12 07h: vencimento do pacote e sessões restantes", () => {
  it.each([
    ["Quando acaba o pacote da Ana?", "ana"],
    ["Quando vence a mensalidade do Joaquim?", "joaquim"],
    ["Mensalidade da Ana vence quando?", "ana"],
    ["Pacote da Ana acaba quando?", "ana"],
    ["O plano do Joaquim termina em que dia?", "joaquim"],
  ])("%s abre o Financeiro da paciente (antes o nome vinha com 'acaba'/'vence')", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome });
  });
  it.each(["Quando vence a mensalidade do pilates?", "Quando vence a mensalidade dos alunos?"])("%s abre as Mensalidades", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "mensalidades" });
  });
  it.each([
    ["Sessões restantes da Ana", "ana"],
    ["Saldo de sessões do Joaquim", "joaquim"],
    ["Aulas que faltam da Ana", "ana"],
  ])("%s mostra os próximos atendimentos (só leitura)", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "consultar_paciente", nome });
  });
  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Pacote da Ana")).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" });
    expect(interpretar("Quantas sessões a Ana ainda tem?")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
    expect(interpretar("O que vence hoje?")).toEqual({ tipo: "navegar", pagina: "mensalidades" });
  });
});

describe("vistoria 26/12 08h: aniversário/idade da paciente e laudo", () => {
  it.each([
    ["Aniversário da Ana", "ana"],
    ["Quando é o aniversário do Joaquim?", "joaquim"],
    ["Data de nascimento da Ana", "ana"],
    ["Idade da Ana", "ana"],
    ["Quantos anos a Ana tem?", "ana"],
    ["Quando a Ana faz aniversário?", "ana"],
    ["Quando nasceu o Joaquim?", "joaquim"],
  ])("%s abre a ficha da paciente (antes listava aniversariantes ou dava 'não entendi')", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir", nome });
  });
  it.each([
    ["Laudo da Ana", "ana"],
    ["Emitir laudo pra Ana", "ana"],
    ["Relatório do Joaquim", "joaquim"],
  ])("%s abre os Documentos da paciente (só abre)", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "documentos", nome });
  });
  it("laudo já sugere o modelo Relatório fisioterapêutico", () => {
    expect(tipoDocumentoPedido("Laudo da Ana")).toBe("Relatório fisioterapêutico");
  });
  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Aniversariantes da semana").tipo).toBe("aniversariantes");
    expect(interpretar("Aniversário de hoje")).toEqual({ tipo: "aniversariantes", data: hoje, ate: hoje });
    expect(interpretar("Quem faz aniversário hoje?").tipo).toBe("aniversariantes");
    expect(interpretar("Aniversariantes de janeiro").tipo).toBe("aniversariantes");
    expect(interpretar("Relatório financeiro")).toEqual({ tipo: "navegar", pagina: "relatorio financeiro" });
    expect(interpretar("Relatório do mês").tipo).toBe("agenda");
  });
});

describe("vistoria 26/12 09h: cadastro na ficha, horário com dia e quem respondeu", () => {
  it.each([
    ["A Ana tem horário amanhã?", { tipo: "consultar_paciente", nome: "ana" }],
    ["O Joaquim tem sessão hoje?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["A Ana tem consulta na sexta-feira?", { tipo: "consultar_paciente", nome: "ana" }],
    ["A Ana tem horário marcado?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Qual o email da Ana?", { tipo: "abrir", nome: "ana" }],
    ["Qual é o endereço do Joaquim?", { tipo: "abrir", nome: "joaquim" }],
    ["Origem da Ana", { tipo: "abrir", nome: "ana" }],
    ["Contato de emergência do Joaquim", { tipo: "abrir", nome: "joaquim" }],
    ["Quem indicou a Ana?", { tipo: "abrir", nome: "ana" }],
    ["Como o Joaquim conheceu a clínica?", { tipo: "abrir", nome: "joaquim" }],
    ["Quem respondeu no WhatsApp?", { tipo: "crm_esperando" }],
    ["Quem chamou no zap hoje?", { tipo: "crm_esperando" }],
    ["Qual o telefone da Ana?", { tipo: "telefone", nome: "ana" }],
    ["Contato da Ana", { tipo: "telefone", nome: "ana" }],
  ] as [string, Intencao][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toEqual(esperado);
  });
});

describe("vistoria 26/12 10h: faltas do paciente, reavaliação e sessões do mês", () => {
  it.each([
    ["A Ana falta muito?", { tipo: "faltas", nome: "ana" }],
    ["O Joaquim faltou demais?", { tipo: "faltas", nome: "joaquim" }],
    ["A Ana costuma faltar?", { tipo: "faltas", nome: "ana" }],
    ["O Joaquim tem faltado muito?", { tipo: "faltas", nome: "joaquim" }],
    ["Marcar reavaliação da Ana", { tipo: "agendar", nome: "ana" }],
    ["Agendar retorno do Joaquim sexta 14h", { tipo: "agendar", nome: "joaquim", hora: "14:00" }],
    ["Quantas aulas o Joaquim fez esse mês?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["Quantas aulas tivemos esse mês?", { tipo: "agenda" }],
    ["Quem falta muito?", { tipo: "faltas" }],
    ["Marcar falta da Ana", { tipo: "status", status: "faltou", nome: "ana" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 26/12 11h: pagamento da paciente e próximo horário", () => {
  it.each([
    ["A Ana pagou a mensalidade?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["O Joaquim já pagou o pacote?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["A Ana já pagou esse mês?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["A Ana pagou a sessão de hoje?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["A Ana tá em dia?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["O Joaquim está em dia com a mensalidade?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Qual o próximo horário?", { tipo: "agenda" }],
    // continuam como antes
    ["Quem pagou esse mês?", { tipo: "fin_recebido" }],
    ["Ana pagou 200", { tipo: "pagamento", nome: "ana", valor: 200 }],
    ["Próximo horário livre", { tipo: "proximo_livre" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 26/12 12h: agenda cheia, recibo, saldo e férias", () => {
  it.each([
    ["A agenda tá cheia amanhã?", { tipo: "livres", data: "2026-12-13" }],
    ["A tarde de sexta está lotada?", { tipo: "livres", turno: "tarde" }],
    ["Emitir recibo para o Joaquim", { tipo: "navegar", pagina: "comprovante", busca: "Joaquim" }],
    ["Saldo da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Qual o saldo do Joaquim?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Férias da Carla", { tipo: "bloquear_agenda" }],
    ["Vou tirar férias semana que vem", { tipo: "bloquear_agenda" }],
    // continuam como antes
    ["Agenda vazia amanhã", { tipo: "livres" }],
    ["Recibo da Ana", { tipo: "navegar", pagina: "comprovante", busca: "Ana" }],
    ["Saldo do mês", { tipo: "navegar", pagina: "relatorio financeiro" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 26/12 13h: renovar pacote, mensagens e lembrete do paciente", () => {
  it.each([
    ["Renovar pacote da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Renovação da mensalidade do Joaquim", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Fechar outro pacote de pilates do Joaquim", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Mensagens da Ana", { tipo: "telefone", nome: "ana" }],
    ["A Ana recebeu o lembrete?", { tipo: "telefone", nome: "ana" }],
    ["O Joaquim viu a mensagem?", { tipo: "telefone", nome: "joaquim" }],
    ["Lembrete da Ana", { tipo: "lembretes", nome: "ana" }],
    // continuam como antes
    ["Conversas do WhatsApp", { tipo: "navegar", pagina: "whatsapp" }],
    ["Quem respondeu no WhatsApp?", { tipo: "crm_esperando" }],
    ["Lembretes de amanhã", { tipo: "lembretes" }],
    ["Pacote da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 26/12 14h: tirar da agenda e 'onde fica'", () => {
  it.each([
    ["Tira a Ana da agenda amanhã", { tipo: "cancelar", nome: "ana" }],
    ["Remover o Joaquim da agenda", { tipo: "cancelar", nome: "joaquim", data: null }],
    ["Exclui o horário da Ana", { tipo: "cancelar", nome: "ana" }],
    ["Apaga o agendamento da Ana", { tipo: "cancelar", nome: "ana" }],
    ["Onde fica o CRM?", { tipo: "navegar", pagina: "crm" }],
    ["Cadê o financeiro?", { tipo: "navegar", pagina: "financeiro" }],
    ["Onde vejo as despesas?", { tipo: "navegar", pagina: "despesas" }],
    ["Onde está o WhatsApp?", { tipo: "navegar", pagina: "whatsapp" }],
    // continuam como antes
    ["Cadê a agenda", { tipo: "agenda" }],
    ["Desmarca a Ana de amanhã", { tipo: "cancelar", nome: "ana" }],
    ["Vai pra agenda", { tipo: "navegar", pagina: "agenda" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 26/12 15h: adiar/postergar e cadastrar com nome", () => {
  it.each([
    ["Adia a Ana para segunda", { tipo: "remarcar", nome: "ana", data: "2026-12-14", hora: null }],
    ["Adiar o Joaquim pra amanhã às 9h", { tipo: "remarcar", nome: "joaquim", data: "2026-12-13", hora: "09:00" }],
    ["Posterga a Alice para sexta", { tipo: "remarcar", nome: "alice", data: "2026-12-18", hora: null }],
    ["Prorroga a Ana pra quinta 15h", { tipo: "remarcar", nome: "ana", data: "2026-12-17", hora: "15:00" }],
    ["Cadastra a Ana Souza", { tipo: "cadastrar_paciente", nome: "ana souza" }],
    ["Adicionar paciente João", { tipo: "cadastrar_paciente", nome: "joao" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toEqual(esperado);
  });

  it.each(["Cadastrar paciente", "Novo cadastro", "Cadastrar um novo paciente", "Cadastrar paciente pra mim", "Criar paciente"])(
    "%s continua sem nome",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "cadastrar_paciente" });
    },
  );

  it("'adia a reunião' (sem data) não vira remarcar", () => {
    expect(interpretar("Adia a reunião").tipo).not.toBe("remarcar");
  });
});

describe("vistoria 26/12 16h: bolo/furou/ausente, bota/coloca/põe com hora, gastei", () => {
  it.each(["A Ana deu bolo", "A Ana furou", "Ana ausente hoje", "Bota falta na Ana"])("%s marca falta da Ana (com Confirmar)", (frase) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "status", status: "faltou", nome: "ana" });
  });

  it("'quem está ausente hoje?' lista as faltas do dia", () => {
    expect(interpretar("Quem está ausente hoje?")).toMatchObject({ tipo: "faltas", data: hoje });
  });

  it.each([
    ["Bota a Ana amanhã às 15h", "15:00"],
    ["Coloca a Ana segunda 9h", "09:00"],
    ["Põe a Ana amanhã 10h", "10:00"],
  ])("%s agenda a Ana (com Confirmar)", (frase, hora) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "agendar", nome: "ana", hora });
  });

  it("'coloca presença na Ana' continua marcando presença", () => {
    expect(interpretar("Coloca presença na Ana")).toMatchObject({ tipo: "status", status: "compareceu", nome: "ana" });
  });

  it.each(["Gastei 80 com material", "Gastamos R$ 200 de luz", "Gastei 35,50 no mercado"])("%s abre Despesas", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "despesas" });
  });
});

describe("vistoria 26/12 17h: agenda limpa/folgada, semana tá como?, desistiu", () => {
  it.each(["Agenda limpa amanhã?", "A agenda tá folgada na sexta?", "A tarde de amanhã tá tranquila?", "A agenda está corrida hoje?"])(
    "%s mostra os horários livres (antes 'agenda limpa' abria o cartão de agendar 'limpa')",
    (frase) => {
      expect(interpretar(frase).tipo).toBe("livres");
    },
  );

  it.each(["Próxima semana tá como?", "A semana que vem tá como?", "E a próxima semana?"])("%s mostra a agenda da semana que vem", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "agenda", data: "2026-12-14", ate: "2026-12-19", profissional: null });
  });

  it.each([
    ["A Ana desistiu", null],
    ["O Joaquim desistiu da sessão de amanhã", "2026-12-13"],
    ["Ana desistiu da aula de sexta", "2026-12-18"],
  ])("%s desmarca (com Confirmar)", (frase, data) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "cancelar", data });
  });

  it.each(["A Ana desistiu do tratamento", "Quem desistiu?"])("%s não vira desmarcar", (frase) => {
    expect(interpretar(frase).tipo).not.toBe("cancelar");
  });
});

describe("vistoria 26/12 18h: troca das 10 pras 11, quem atende, atraso, 'a Ana quer trocar'", () => {
  it.each([
    ["Troca a Ana das 10 pras 11", "ana", "11:00"],
    ["Muda o Joaquim das 9h para as 10:30", "joaquim", "10:30"],
    ["Passa a Ana das 14h pra 15h", "ana", "15:00"],
  ])("%s remarca só a hora (com Confirmar)", (frase, nome, hora) => {
    expect(interpretar(frase)).toEqual({ tipo: "remarcar", nome, data: null, hora });
  });

  it.each(["A Ana quer trocar de horário", "A Ana pediu pra remarcar"])("%s remarca a paciente 'ana' (antes nome 'ana quer'/'ana pediu')", (frase) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "remarcar", nome: "ana" });
  });

  it.each(["Quem atende hoje?", "Quem trabalha amanhã?"])("%s mostra a agenda do dia", (frase) => {
    expect(interpretar(frase).tipo).toBe("agenda");
  });

  it.each(["Quais profissionais atendem amanhã?", "Qual fisioterapeuta trabalha sexta?", "Qual fisio atende sexta à tarde?"])("%s mostra a agenda do dia", (frase) => {
    expect(interpretar(frase).tipo).toBe("agenda");
  });

  it("'Qual profissional atende a Ana?' não abre AGENDAR", () => {
    expect(interpretar("Qual profissional atende a Ana?").tipo).not.toBe("agendar");
  });

  it("'Quem atende agora?' continua como antes (agenda)", () => {
    expect(interpretar("Quem atende agora?").tipo).toBe("agenda");
  });

  it.each(["A Ana vai se atrasar", "O Joaquim avisou que vai atrasar 15 minutos", "A Ana tá atrasada"])("%s mostra o próximo horário do paciente", (frase) => {
    expect(interpretar(frase)).toMatchObject({ tipo: "consultar_paciente" });
  });

  it.each(["Pagamentos atrasados", "Mensalidade atrasada"])("%s continua nas cobranças vencidas", (frase) => {
    expect(interpretar(frase).tipo).toBe("fin_vencidas");
  });
});

describe("vistoria 29/12 16h: desmarcar todos, última avaliação, paciente que parou", () => {
  const interpretar = (texto: string) => entenderComando(texto, "2026-12-24", { servicos: [], profissionais: [] });
  it.each([
    ["Desmarca todo mundo de amanhã", "2026-12-25"],
    ["Cancela todos de sexta", "2026-12-25"],
    ["Cancelar a agenda de hoje", "2026-12-24"],
    ["Cancela tudo amanhã", "2026-12-25"],
  ])("%s não abre cartão de desmarcar um paciente (antes 'mundo'/'agenda'/'tudo')", (frase, data) => {
    expect(interpretar(frase)).toEqual({ tipo: "bloquear_agenda", data });
  });

  it.each([
    ["Cancela a Ana", { tipo: "cancelar", nome: "ana" }],
    ["Cancela a sessão da Ana amanhã", { tipo: "cancelar", nome: "ana" }],
    ["A Ana desistiu", { tipo: "cancelar", nome: "ana" }],
    ["A Ana não vem amanhã", { tipo: "cancelar", nome: "ana" }],
    ["Quem não vem mais?", { tipo: "inativos" }],
    ["Quem parou de vir?", { tipo: "inativos" }],
    ["Avaliar a Ana", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" }],
  ])("%s continua como antes", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it.each([
    ["Quando foi a última avaliação da Ana?", "ana"],
    ["Última avaliação do Joaquim", "joaquim"],
    ["A Ana precisa de reavaliação?", "ana"],
    ["O Joaquim já precisa reavaliar?", "joaquim"],
    ["Tá na hora de reavaliar a Ana?", "ana"],
  ])("%s abre as fichas de avaliação", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome });
  });

  it.each([
    ["A Ana não vem mais", "ana"],
    ["O Joaquim parou", "joaquim"],
    ["A Ana desistiu do tratamento", "ana"],
    ["A Alice saiu da clínica", "alice"],
    ["A Ana parou de vir", "ana"],
  ])("%s mostra o resumo do paciente (só leitura)", (frase, nome) => {
    expect(interpretar(frase)).toEqual({ tipo: "consultar_paciente", nome });
  });

  it.each([
    "Alguém mandou mensagem?",
    "Alguém me chamou no zap?",
    "Alguém respondeu?",
    "Chegou mensagem de alguém?",
  ])("%s mostra as conversas esperando resposta (vistoria 29/12 17h)", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "crm_esperando" });
  });

  it.each([
    "Tem alguém pra pagar?",
    "Tem alguém pendente de pagamento?",
    "Algum aluno com mensalidade em aberto?",
  ])("%s mostra quem não pagou", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "fin_nao_pagou" });
  });

  it.each([
    ["Quem vem depois do almoço?", "agenda", "tarde"],
    ["Agenda de amanhã depois do almoço", "agenda", "tarde"],
    ["Tem vaga antes do almoço amanhã?", "livres", "manha"],
  ])("%s filtra o turno", (frase, tipo, turno) => {
    expect(interpretar(frase)).toMatchObject({ tipo, turno });
  });

  it.each([
    ["Manda mensagem pra Ana: oi", { tipo: "mensagem", nome: "ana" }],
    ["Ana chegou", { tipo: "status", status: "compareceu", nome: "ana" }],
  ])("%s continua como antes (vistoria 29/12 17h)", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it.each([
    "Quem vence o plano essa semana?",
    "Quem vence a mensalidade esse mês?",
    "De quem vence o pacote amanhã?",
    "Quem está com o plano vencendo?",
    "Quem tá com pacote acabando?",
    "Plano de quem vence hoje?",
    "Quem termina o pacote essa semana?",
    "Quem tem plano pra renovar?",
  ])("%s abre as Mensalidades (vistoria 29/12 18h)", (frase) => {
    expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "mensalidades" });
  });

  it.each([
    ["Quando vence o plano da Ana?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Quem vem hoje?", { tipo: "agenda" }],
  ])("%s continua como antes (vistoria 29/12 18h)", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 29/12 19h: quem preciso evoluir, evolução pra fazer, quem não respondeu o lembrete", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-29", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Quem eu preciso evoluir hoje?", { tipo: "evolucoes_pendentes", data: "2026-12-29", ate: "2026-12-29" }],
    ["Quem preciso evoluir?", { tipo: "evolucoes_pendentes", data: "2026-12-23", ate: "2026-12-29" }],
    ["Quem tenho que evoluir essa semana?", { tipo: "evolucoes_pendentes" }],
    ["Quem não foi evoluído?", { tipo: "evolucoes_pendentes" }],
    ["Tem evolução pra fazer?", { tipo: "evolucoes_pendentes" }],
    ["Preciso escrever a evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Vou fazer a evolução do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["Quem não respondeu o lembrete?", { tipo: "nao_confirmados", data: "2026-12-30" }],
    ["Quem ainda não respondeu os lembretes de sexta?", { tipo: "nao_confirmados", data: "2027-01-01" }],
    // continuam como antes
    ["Última evolução do Joaquim", { tipo: "ultima_evolucao", nome: "joaquim" }],
    ["Evolução da Ana", { tipo: "ultima_evolucao", nome: "ana" }],
    ["Quem falta evoluir?", { tipo: "evolucoes_pendentes" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 29/12 20h: sem agendamento, presença pendente e quantos atendimentos", () => {
  it.each([
    ["Quem está sem agendamento?", { tipo: "inativos", dias: 30 }],
    ["Quem não tem horário marcado?", { tipo: "inativos", dias: 30 }],
    ["Pacientes sem agendamento", { tipo: "inativos", dias: 30 }],
    ["Quais alunos estão sem nada marcado?", { tipo: "inativos", dias: 30 }],
    ["Quem ainda não remarcou?", { tipo: "inativos", dias: 30 }],
    ["Quem não marcou presença?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quem falta marcar presença ontem?", { tipo: "agenda", data: "2026-12-11", ate: "2026-12-11" }],
    ["Quem não marcou presença sexta?", { tipo: "agenda", data: "2026-12-11", ate: "2026-12-11" }],
    ["Presenças pendentes", { tipo: "agenda", data: "2026-12-12" }],
    ["Quantos atendimentos fiz este mês?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quantas sessões eu tive hoje?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    // continuam como antes
    ["Agendar Ana amanhã às 10", { tipo: "agendar", nome: "ana", hora: "10:00" }],
    ["Marcar presença da Ana", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["Quem sumiu?", { tipo: "inativos" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 29/12 21h: 'quantas pessoas…', atraso no pagamento, despesas, lucro e leads atrasados", () => {
  it.each([
    // antes abria o cartão de MARCAR FALTA / CANCELAR do paciente "quantas pessoas"
    ["Quantas pessoas faltaram este mês?", { tipo: "faltas", data: "2026-12-01", ate: "2026-12-12" }],
    ["Quantas pessoas cancelaram hoje?", { tipo: "cancelados", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quantas pessoas vêm amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["Quantas pessoas eu atendi hoje?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Tem alguém atrasado no pagamento?", { tipo: "fin_vencidas" }],
    ["Algum paciente atrasado na mensalidade?", { tipo: "fin_vencidas" }],
    ["Quais as despesas do mês?", { tipo: "navegar", pagina: "despesas" }],
    ["Quanto paguei de despesa este mês?", { tipo: "navegar", pagina: "despesas" }],
    ["Qual o lucro do mês?", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Como está o saldo?", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Quanto sobrou esse mês?", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Quais leads estão atrasados?", { tipo: "crm_atrasadas" }],
    ["Tem algum lead atrasado?", { tipo: "crm_atrasadas" }],
    // continuam como antes
    ["Quem está devendo?", { tipo: "fin_nao_pagou" }],
    ["Quanto gastei este mês?", { tipo: "navegar", pagina: "despesas" }],
    ["Follow ups atrasados", { tipo: "crm_atrasadas" }],
    ["Quantos pacientes tenho amanhã?", { tipo: "agenda", data: "2026-12-13" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 29/12 22h: 'quantos confirmaram/pagaram', lembrete pra todo mundo, relatório, próxima sessão e ocupação", () => {
  it.each([
    // antes abria o cartão de CONFIRMAR do paciente "quantos"
    ["Quantos confirmaram para amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    // antes abria a agenda do dia
    ["Quantas pessoas pagaram hoje?", { tipo: "fin_recebido", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quantos não pagaram?", { tipo: "fin_nao_pagou" }],
    // antes procurava o paciente "mundo"
    ["Manda lembrete pra todo mundo de amanhã", { tipo: "lembretes", data: "2026-12-13" }],
    // antes abria a ficha do paciente "relatorio" / "não entendi"
    ["Cadê o relatório?", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Mostra o relatório do mês", { tipo: "navegar", pagina: "relatorio financeiro" }],
    // novos
    ["Que horas é a próxima sessão?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Qual o horário do próximo paciente?", { tipo: "agenda", data: "2026-12-12" }],
    ["Taxa de ocupação da semana", { tipo: "agenda", data: "2026-12-12" }],
    ["Como está a ocupação de amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    // continuam como antes
    ["Mandar lembrete pra Ana", { tipo: "lembretes", nome: "ana" }],
    ["Relatório da Ana", { tipo: "abrir_aba_paciente", nome: "ana" }],
    ["Quantos faltaram hoje?", { tipo: "faltas", data: "2026-12-12" }],
    ["Confirmar a Ana amanhã", { tipo: "status", status: "confirmado" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 29/12 23h: evoluções e horários", () => {
  it.each([
    // antes procurava o paciente "copiar ana" / "foi ana" / "lancar ana paula"
    ["Copiar a última evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Quero repetir a última evolução do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["Qual foi a última evolução da Ana?", { tipo: "ultima_evolucao", nome: "ana" }],
    ["Como foi a última evolução do Joaquim?", { tipo: "ultima_evolucao", nome: "joaquim" }],
    ["Registrar evolução Maria", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "maria" }],
    ["Lançar evolução Ana Paula", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana paula" }],
    ["Fazer evolução hoje", { tipo: "evolucoes_pendentes", data: "2026-12-12", ate: "2026-12-12" }],
    // antes "não entendi"
    ["Quais horários tem amanhã de manhã?", { tipo: "livres", data: "2026-12-13", turno: "manha" }],
    ["Quais horários sobram hoje à tarde?", { tipo: "livres", data: "2026-12-12", turno: "tarde" }],
    // continuam como antes
    ["Última evolução da Ana", { tipo: "ultima_evolucao", nome: "ana" }],
    ["Escrever evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Evoluções pendentes", { tipo: "evolucoes_pendentes" }],
    ["Tem horário amanhã de manhã?", { tipo: "livres", data: "2026-12-13", turno: "manha" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("'quais horários tem a Ana?' não vira horários livres", () => {
    expect(interpretar("Quais horários tem a Ana?").tipo).not.toBe("livres");
  });
});

describe("vistoria 30/12 00h: pacotes, mover e pix", () => {
  it.each([
    // antes abria a agenda de hoje / procurava a paciente "ana acabou"
    ["Quais pacientes estão com o pacote acabando?", { tipo: "navegar", pagina: "mensalidades" }],
    ["Quais alunos têm plano vencendo?", { tipo: "navegar", pagina: "mensalidades" }],
    ["Pacote da Ana acabou?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["A mensalidade do Joaquim já venceu?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    // antes abria o cartão de AGENDAR a Carla / "não entendi"
    ["Move o lead Carla para agendado", { tipo: "mover_lead", nome: "carla", etapa: "agendado" }],
    ["Move a Carla para sexta 10h", { tipo: "remarcar", nome: "carla", data: "2026-12-18", hora: "10:00" }],
    ["Mover o Joaquim pra amanhã às 9h", { tipo: "remarcar", nome: "joaquim", data: "2026-12-13", hora: "09:00" }],
    ["Quanto caiu no pix hoje?", { tipo: "fin_recebido", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quanto já pingou na conta essa semana?", { tipo: "fin_recebido", data: "2026-12-06", ate: "2026-12-12" }],
    // continuam como antes
    ["Quem tem pacote acabando?", { tipo: "navegar", pagina: "mensalidades" }],
    ["Quando acaba o pacote da Ana?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Mova o lead Carla para agendado", { tipo: "mover_lead", nome: "carla", etapa: "agendado" }],
    ["Passa a Ana pra sexta 10h", { tipo: "remarcar", nome: "ana", data: "2026-12-18", hora: "10:00" }],
    ["Quanto entrou hoje?", { tipo: "fin_recebido", data: "2026-12-12" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("'quanto caiu a ocupação?' não vira recebido", () => {
    expect(interpretar("Quanto caiu a ocupação?").tipo).not.toBe("fin_recebido");
  });
});

describe("vistoria 30/12 01h: dar baixa na sessão, alguém atrasado, link da anamnese e dia do bloqueio", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Dá baixa na sessão da Ana", { tipo: "status", status: "compareceu", nome: "ana", data: null }],
    ["Dar baixa no atendimento do João Silva", { tipo: "status", status: "compareceu", nome: "joao silva", data: null }],
    ["Baixa na presença da Maria hoje", { tipo: "status", status: "compareceu", nome: "maria", data: null }],
    ["Tem alguém atrasado hoje?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", profissional: null }],
    ["Quem está atrasado?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", profissional: null }],
    ["Alguém está atrasado?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", profissional: null }],
    ["Manda o link da anamnese para a Ana", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" }],
    ["Link da ficha de avaliação do João", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joao" }],
    ["Fecha a agenda sexta", { tipo: "bloquear_agenda", data: "2027-01-01" }],
    ["Bloquear amanhã à tarde", { tipo: "bloquear_agenda", data: "2026-12-31" }],
    ["Fechar a agenda", { tipo: "bloquear_agenda" }],
    // continuam como antes
    ["A Ana tá atrasada", { tipo: "consultar_paciente", nome: "ana" }],
    ["Manda o link pra Ana", { tipo: "link", nome: "ana" }],
    ["Mandar link de exercícios para a Alice", { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: "alice" }],
  ] as [string, Intencao][])("%s", (texto, esperado) => {
    expect(ler(texto)).toEqual(esperado);
  });

  it("dar baixa no pagamento não vira presença", () => {
    expect(ler("Dar baixa no pagamento da Ana")).not.toMatchObject({ tipo: "status" });
  });
});

describe("vistoria 30/12 02h: avisar paciente, quem está na clínica, relatórios e repetir agendamento", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Avisa a Ana que a aula foi cancelada", { tipo: "mensagem", nome: "ana", texto: "a aula foi cancelada" }],
    ["Fala pro João que amanhã não tem aula", { tipo: "mensagem", nome: "joao", texto: "amanhã não tem aula" }],
    ["Diga à Maria Silva que chego 10 min atrasada", { tipo: "mensagem", nome: "maria silva", texto: "chego 10 min atrasada" }],
    ["Avisa a Ana", { tipo: "mensagem", nome: "ana", texto: "" }],
    ["Quem está na clínica agora?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", profissional: null }],
    ["Tem paciente na clínica?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", profissional: null }],
    ["Relatórios", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Repetir agendamento da Ana toda terça 8h", { tipo: "agendar_serie", nome: "ana", data: "2027-01-05", hora: "08:00", semanas: 4 }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(ler(texto)).toMatchObject(esperado);
  });

  it("'avisa todos que…' não vira mensagem para um paciente", () => {
    expect(ler("Avisa todos que amanhã não tem aula").tipo).not.toBe("mensagem");
  });

  it("depois de 'Avisa a Ana', a resposta vira o texto da mensagem", () => {
    expect(completarComandoRespira("Amanhã não tem aula", "Avisa a Ana")).toBe("Mandar mensagem para ana: Amanhã não tem aula");
    expect(completarComandoRespira("não", "Avisa a Ana")).toBe("não");
  });
});

describe("vistoria 30/12 03h: cancelar tudo de um paciente, confirmar presenças, quem mais falta e mostrar leads", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: ["Carla"] });

  it.each([
    ["Cancela todos os horários da Ana", { tipo: "cancelar", nome: "ana" }],
    ["Desmarca todas as sessões do João Pedro", { tipo: "cancelar", nome: "joao pedro" }],
    ["Cancela todos os horários de amanhã", { tipo: "bloquear_agenda", data: "2026-12-31" }],
    ["Desmarca todo mundo de amanhã", { tipo: "bloquear_agenda", data: "2026-12-31" }],
    ["Confirmar presenças de amanhã", { tipo: "nao_confirmados", data: "2026-12-31" }],
    ["Confirmar as sessões de hoje", { tipo: "nao_confirmados", data: "2026-12-30" }],
    ["Confirma a Ana de amanhã", { tipo: "status", status: "confirmado", nome: "ana", data: "2026-12-31" }],
    ["Qual paciente mais faltou?", { tipo: "faltas", data: "2026-12-01", ate: "2026-12-30" }],
    ["Quais alunos faltam muito?", { tipo: "faltas" }],
    ["A Ana falta muito?", { tipo: "faltas", nome: "ana" }],
    ["Mostra os leads", { tipo: "navegar", pagina: "crm" }],
    ["Ver meus leads", { tipo: "navegar", pagina: "crm" }],
    ["Mostra a agenda", { tipo: "agenda" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(ler(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 30/12 04h: trocar número e pacientes atendidos no mês", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", { servicos: [], profissionais: [] });
  it.each([
    ["Mudar o número da Ana para 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["Mudar o número da Ana", { tipo: "atualizar_telefone", nome: "ana", telefone: null }],
    ["Trocar o número do João Pedro pra 31 98888-7777", { tipo: "atualizar_telefone", nome: "joao pedro", telefone: "31 98888-7777" }],
    ["Novo número da Ana 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["Qual o número da Ana?", { tipo: "telefone", nome: "ana" }],
    ["Quantos pacientes atendi esse mês?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quantos pacientes em dezembro?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quantos pacientes no mês passado?", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quantos pacientes amanhã?", { tipo: "agenda", data: "2026-12-31", ate: "2026-12-31" }],
    ["Quantos pacientes novos esse mês?", { tipo: "pacientes_novos" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(ler(texto)).toMatchObject(esperado);
  });
});

describe("vistoria 30/12 05h: idade e plano do paciente", () => {
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: ["Carla"] });
  it.each([
    ["Quantos anos tem a Ana?", { tipo: "abrir", nome: "ana" }],
    ["Quantos anos tem o João Pedro?", { tipo: "abrir", nome: "joao pedro" }],
    ["A Ana tem quantos anos?", { tipo: "abrir", nome: "ana" }],
    ["Quantos anos a Ana tem?", { tipo: "abrir", nome: "ana" }],
    ["Plano da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Qual o plano do Joaquim?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Contrato da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Qual plano a Ana tem?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Plano de tratamento da Ana", { tipo: "abrir_aba_paciente", aba: "plano", nome: "ana" }],
    ["Plano de exercícios da Ana", { tipo: "abrir_aba_paciente", aba: "assistente", nome: "ana" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(ler(texto)).toMatchObject(esperado);
  });
  it.each(["Quantos anos tem a clínica?", "Plano do Pilates", "Planos da clínica"])("%s não vira paciente", (texto) => {
    expect(ler(texto)).not.toMatchObject({ tipo: "abrir" });
    expect(ler(texto)).not.toMatchObject({ tipo: "abrir_aba_paciente" });
  });
});

describe("vistoria 30/12 06h: coloca/põe/inclui com 'às 10' ou só com o dia", () => {
  it.each([
    ["Coloca a Ana às 10 amanhã", { tipo: "agendar", nome: "ana", data: "2026-12-31", hora: "10:00" }],
    ["Põe a Ana amanhã às 10", { tipo: "agendar", nome: "ana", data: "2026-12-31", hora: "10:00" }],
    ["Inclui a Ana sexta às 9", { tipo: "agendar", nome: "ana", hora: "09:00" }],
    ["Coloca o João Pedro amanhã às 10", { tipo: "agendar", nome: "joao pedro", hora: "10:00" }],
    ["Coloca a Ana sexta", { tipo: "agendar", nome: "ana", hora: null }],
    ["Põe o Joaquim amanhã de manhã", { tipo: "agendar", nome: "joaquim", data: "2026-12-31" }],
    ["Coloca falta na Ana hoje", { tipo: "status", status: "faltou", nome: "ana" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  it.each(["Coloca na ficha da Ana: dor lombar hoje", "Coloca a Ana na lista de espera amanhã"])("%s não vira agendar", (texto) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: [], profissionais: [] })).not.toMatchObject({ tipo: "agendar" });
  });
});

describe("vistoria 30/12 07h: lembrar de ligar, dias que o paciente vem, cadastro com telefone", () => {
  it.each([
    ["Me lembra de ligar pra Ana amanhã", { tipo: "telefone", nome: "ana" }],
    ["Lembrete pra amanhã ligar pra Ana", { tipo: "telefone", nome: "ana" }],
    ["Lembrar de retornar o Joaquim", { tipo: "telefone", nome: "joaquim" }],
    ["Que dias a Ana vem?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Em que dias o Joaquim faz pilates?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["Qual dia da semana a Ana vem?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Cadastrar paciente Maria Silva 31 99999-8888", { tipo: "cadastrar_paciente", nome: "maria silva" }],
    ["Cadastra a Maria Silva telefone 31999998888", { tipo: "cadastrar_paciente", nome: "maria silva" }],
    ["Mandar lembrete pra Ana", { tipo: "lembretes", nome: "ana" }],
    ["Lembretes de amanhã", { tipo: "lembretes", data: "2026-12-31" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
});

describe("vistoria 30/12 08h: lead para etapa, calendário, mensalidades que vencem", () => {
  it.each([
    ["Passa o lead Ana para agendado", { tipo: "mover_lead", nome: "ana", etapa: "agendado" }],
    ["Marca o lead Ana como perdido", { tipo: "mover_lead", nome: "ana", etapa: "perdido" }],
    ["Põe o lead Joaquim em avaliação", { tipo: "mover_lead", nome: "joaquim", etapa: "avaliacao" }],
    ["Passa o lead da Maria Silva pra perdido", { tipo: "mover_lead", nome: "maria silva", etapa: "perdido" }],
    ["Passar a Ana para agendado", { tipo: "mover_lead", nome: "ana", etapa: "agendado" }],
    ["Passa a Ana para sexta 10h", { tipo: "remarcar", nome: "ana", hora: "10:00" }],
    ["Abre o calendário", { tipo: "navegar", pagina: "agenda" }],
    ["Calendário de amanhã", { tipo: "agenda", data: "2026-12-31" }],
    ["O que tem no calendário hoje?", { tipo: "agenda", data: "2026-12-30" }],
    ["Quais mensalidades vencem essa semana?", { tipo: "navegar", pagina: "mensalidades" }],
    ["Quais cobranças vencem amanhã?", { tipo: "navegar", pagina: "mensalidades" }],
    ["Mensalidades vencidas", { tipo: "fin_vencidas" }],
  ] as [string, Partial<Intencao>][])("%s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  const etapas = [
    { nome: "Novo contato", tipo: "aberta", chave: "novo" },
    { nome: "Em conversa", tipo: "aberta", chave: "qualificacao" },
    { nome: "Avaliação agendada", tipo: "aberta", chave: "avaliacao_agendada" },
    { nome: "Avaliação realizada", tipo: "aberta", chave: "avaliacao_realizada" },
    { nome: "Plano apresentado", tipo: "aberta", chave: "proposta" },
    { nome: "Fechou (paciente)", tipo: "ganho", chave: "ganho" },
    { nome: "Perdido", tipo: "perdido", chave: "perdido" },
  ];
  it.each([
    ["agendado", "Avaliação agendada"],
    ["avaliacao", "Avaliação agendada"],
    ["realizada", "Avaliação realizada"],
    ["fechado", "Fechou (paciente)"],
    ["virou paciente", "Fechou (paciente)"],
    ["perdida", "Perdido"],
    ["conversando", "Em conversa"],
    ["proposta", "Plano apresentado"],
  ])("etapa %s → %s", (dito, nome) => {
    expect(acharEtapaCrm(dito, etapas)?.nome).toBe(nome);
  });
  it("etapa desconhecida não acha nada", () => {
    expect(acharEtapaCrm("xyz", etapas)).toBeUndefined();
  });
  // vistoria 30/12 09h: pedido do paciente ("pediu pra", "quer") não entra no nome e não engole a nova data
  it.each([
    ["Ana pediu pra desmarcar", { tipo: "cancelar", nome: "ana", data: null }],
    ["A Ana pediu para cancelar amanhã", { tipo: "cancelar", nome: "ana", data: "2026-12-31" }],
    ["Ana Paula quer cancelar", { tipo: "cancelar", nome: "ana paula" }],
    ["Ana vai desmarcar", { tipo: "cancelar", nome: "ana" }],
    ["Ana pediu pra remarcar pra sexta às 9", { tipo: "remarcar", nome: "ana", data: "2027-01-01", hora: "09:00" }],
    ["Ana pediu para mudar pra segunda", { tipo: "remarcar", nome: "ana", data: "2027-01-04" }],
    ["A Ana quer mudar pra amanhã às 10", { tipo: "remarcar", nome: "ana", data: "2026-12-31", hora: "10:00" }],
    ["Remarcar Alice para sexta às 10", { tipo: "remarcar", nome: "alice", data: "2027-01-01", hora: "10:00" }],
  ] as [string, Partial<Intencao>][])("pedido do paciente: %s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  // vistoria 30/12 10h: "anota/faz/escreve a evolução da Ana" abre a aba Evoluções (antes paciente "anota ana");
  // "anota um pagamento da Ana de 100" registra pagamento (com Confirmar; antes "não entendi")
  it.each([
    ["anota a evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["faz a evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["escreve a evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["lança a evolução da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["registra evolução do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["vou anotar a evolução do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["faz evolução hoje", { tipo: "evolucoes_pendentes", data: "2026-12-30" }],
    ["anota evolução", { tipo: "evolucoes_pendentes" }],
    ["qual foi a última evolução da Ana?", { tipo: "ultima_evolucao", nome: "ana" }],
    ["anota um pagamento da Ana de 100", { tipo: "pagamento", nome: "ana", valor: 100 }],
    ["anota pagamento do Joaquim 150 no pix", { tipo: "pagamento", nome: "joaquim", valor: 150, forma: "pix" }],
  ] as [string, Partial<Intencao>][])("anotar: %s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  // vistoria 30/12 11h: "quem falta hoje?", "falta alguém chegar?", "quantos faltam hoje?", "quem falta agendar?"
  // são perguntas (antes abriam o cartão de MARCAR FALTA do paciente "quem"/"alguem chegar"/"quantos"/"quem agendar")
  it.each([
    ["quem falta hoje?", { tipo: "faltas", data: "2026-12-30", ate: "2026-12-30" }],
    ["falta alguém hoje?", { tipo: "faltas", data: "2026-12-30" }],
    ["quem falta ontem", { tipo: "faltas", data: "2026-12-29" }],
    ["quem falta essa semana", { tipo: "faltas", data: "2026-12-24", ate: "2026-12-30" }],
    ["quem falta amanhã?", { tipo: "agenda", data: "2026-12-31" }],
    ["quem falta chegar?", { tipo: "agenda", data: "2026-12-30" }],
    ["quem ainda falta chegar hoje", { tipo: "agenda", data: "2026-12-30" }],
    ["falta alguém chegar?", { tipo: "agenda", data: "2026-12-30" }],
    ["quem falta vir amanhã", { tipo: "agenda", data: "2026-12-31" }],
    ["quantos faltam hoje?", { tipo: "agenda", data: "2026-12-30" }],
    ["quem falta agendar?", { tipo: "inativos", dias: 30 }],
    ["quem ainda falta marcar horário", { tipo: "inativos", dias: 30 }],
    ["quem mais falta?", { tipo: "faltas", data: "2026-12-01" }],
    ["quem falta confirmar amanhã", { tipo: "nao_confirmados", data: "2026-12-31" }],
    ["quem falta pagar", { tipo: "fin_nao_pagou" }],
    ["marca falta da Ana", { tipo: "status", status: "faltou", nome: "ana" }],
    ["Ana falta hoje", { tipo: "status", status: "faltou", nome: "ana" }],
  ] as [string, Partial<Intencao>][])("quem falta: %s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  // vistoria 30/12 12h: "tira a Ana de sexta" desmarca (cartão de Confirmar); "o que tenho à tarde?" mostra a agenda do
  // turno; "quem está acabando o pacote?" abre as Mensalidades (antes "não entendi" nos três)
  it.each([
    ["tira a Ana de sexta", { tipo: "cancelar", nome: "ana", data: "2027-01-01" }],
    ["retira o Joaquim de amanhã", { tipo: "cancelar", nome: "joaquim", data: "2026-12-31" }],
    ["remove a Ana na segunda às 9", { tipo: "cancelar", nome: "ana", data: "2027-01-04" }],
    ["tira a Ana Paula de quinta", { tipo: "cancelar", nome: "ana paula", data: "2026-12-31" }],
    ["tira o horário da Ana de sexta", { tipo: "cancelar", nome: "ana", data: "2027-01-01" }],
    ["tira a Ana da agenda amanhã", { tipo: "cancelar", nome: "ana", data: "2026-12-31" }],
    ["tira a presença do Joaquim hoje", { tipo: "abrir", nome: "joaquim" }],
    ["o que tenho à tarde?", { tipo: "agenda", data: "2026-12-30", ate: "2026-12-30", turno: "tarde" }],
    ["o que tem depois do almoço?", { tipo: "agenda", data: "2026-12-30", turno: "tarde" }],
    ["tenho algo de manhã?", { tipo: "agenda", data: "2026-12-30", turno: "manha" }],
    ["tem paciente à noite amanhã?", { tipo: "agenda", data: "2026-12-31", turno: "noite" }],
    ["tem vaga à tarde?", { tipo: "livres", turno: "tarde" }],
    ["quem está acabando o pacote?", { tipo: "navegar", pagina: "mensalidades" }],
    ["quem tá terminando o plano?", { tipo: "navegar", pagina: "mensalidades" }],
    ["quem vai terminar o pacote essa semana?", { tipo: "navegar", pagina: "mensalidades" }],
  ] as [string, Partial<Intencao>][])("vistoria 12h: %s", (texto, esperado) => {
    expect(entenderComando(texto, "2026-12-30", { servicos: ["Pilates"], profissionais: [] })).toMatchObject(esperado);
  });
  it("não desmarca quando é troca de dia", () => {
    expect(entenderComando("tira a Ana de sexta e coloca na segunda", "2026-12-30", { servicos: [], profissionais: [] }).tipo).not.toBe("cancelar");
    expect(entenderComando("tira a Ana de sexta pra segunda", "2026-12-30", { servicos: [], profissionais: [] }).tipo).not.toBe("cancelar");
  });
});

describe("vistoria 30/12 13h: presença e falta em frases naturais", () => {
  it.each([
    ["Ana tá aqui", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["a Ana chegou agora", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["Ana Silva acabou de chegar", { tipo: "status", status: "compareceu", nome: "ana silva" }],
    ["Ana está na recepção", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["a Ana tá esperando", { tipo: "status", status: "compareceu", nome: "ana" }],
    ["a Ana tá aqui?", { tipo: "ultima_visita", nome: "ana" }],
    ["a Ana não apareceu", { tipo: "status", status: "faltou", nome: "ana", data: null }],
    ["o Joaquim não apareceu ontem", { tipo: "status", status: "faltou", nome: "joaquim", data: "2026-12-11" }],
    ["a Ana não apareceu?", { tipo: "ultima_visita", nome: "ana" }],
    ["a Ana não apareceu mais", { tipo: "inativos" }],
    ["quem não apareceu hoje?", { tipo: "faltas", data: "2026-12-12", ate: "2026-12-12" }],
    ["quem não apareceu?", { tipo: "inativos" }],
    ["a Ana tá esperando resposta", { tipo: "crm_esperando" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 30/12 14h: parabéns, desde quando é paciente e despesas faladas", () => {
  const parabens = (n: string) => `Feliz aniversário, ${n}! 🎉 Toda a equipe da Respirando Movimento deseja um dia lindo, com muita saúde e movimento pra você! 💙💚`;
  it.each([
    ["Manda parabéns pra Ana", { tipo: "mensagem", nome: "ana", texto: parabens("Ana") }],
    ["Mandar parabéns para Ana Silva", { tipo: "mensagem", nome: "ana silva", texto: parabens("Ana") }],
    ["Deseja feliz aniversário pra Ana", { tipo: "mensagem", nome: "ana", texto: parabens("Ana") }],
    ["Dá os parabéns pro Joaquim", { tipo: "mensagem", nome: "joaquim", texto: parabens("Joaquim") }],
    ["Manda parabéns pros aniversariantes de hoje", { tipo: "aniversariantes" }],
    ["Desde quando a Ana é paciente?", { tipo: "abrir", nome: "ana" }],
    ["Há quanto tempo a Ana é paciente?", { tipo: "abrir", nome: "ana" }],
    ["Quanto tempo a Ana faz pilates?", { tipo: "abrir", nome: "ana" }],
    ["Faz quanto tempo que a Ana vem?", { tipo: "abrir", nome: "ana" }],
    ["Quando o Joaquim começou o pilates?", { tipo: "abrir", nome: "joaquim" }],
    ["Desde quando a Ana não vem?", { tipo: "ultima_visita", nome: "ana" }],
    ["Quem começou essa semana?", { tipo: "pacientes_novos" }],
    ["Lança uma despesa de 50 de luz", { tipo: "navegar", pagina: "despesas" }],
    ["Anota um gasto de 40", { tipo: "navegar", pagina: "despesas" }],
    ["Bota um gasto de 30 com café", { tipo: "navegar", pagina: "despesas" }],
    ["Anota a evolução do Joaquim", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "joaquim" }],
    ["Coloca a Ana amanhã às 10", { tipo: "agendar", nome: "ana", hora: "10:00" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
  it("parabéns para todos não vira mensagem", () => {
    expect(interpretar("Manda parabéns pra todos").tipo).not.toBe("mensagem");
  });
});

describe("vistoria 30/12 15h: etapa do CRM sem a palavra lead e início/fim do dia", () => {
  it.each([
    ["Passa a Maria para a etapa agendado", { tipo: "mover_lead", nome: "maria", etapa: "agendado" }],
    ["Muda a Maria para convertido no funil", { tipo: "mover_lead", nome: "maria", etapa: "convertido" }],
    ["Coloca a Maria em agendado no CRM", { tipo: "mover_lead", nome: "maria", etapa: "agendado" }],
    ["Joga a Maria pra coluna perdido", { tipo: "mover_lead", nome: "maria", etapa: "perdido" }],
    ["Mova a Maria para agendado no CRM", { tipo: "mover_lead", nome: "maria", etapa: "agendado" }],
    ["Passa a Ana para sexta", { tipo: "remarcar", nome: "ana", data: "2026-12-18" }],
    ["Que horas acaba meu dia?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["A que horas termina meu dia?", { tipo: "agenda", data: "2026-12-12" }],
    ["Que horas começa amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["Quem é o último de hoje?", { tipo: "agenda", data: "2026-12-12" }],
    ["Quem vai ser o primeiro amanhã?", { tipo: "agenda", data: "2026-12-13" }],
    ["Que horas a Ana vem?", { tipo: "consultar_paciente", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 30/12 16h: folga sem a palavra folga e manhã cedo", () => {
  it.each([
    ["Vou folgar sexta", { tipo: "bloquear_agenda", data: "2026-12-18" }],
    ["A Carla vai folgar amanhã", { tipo: "bloquear_agenda", data: "2026-12-13" }],
    ["Não vou atender sexta", { tipo: "bloquear_agenda", data: "2026-12-18" }],
    ["Não vou trabalhar amanhã", { tipo: "bloquear_agenda", data: "2026-12-13" }],
    ["Amanhã não tem atendimento", { tipo: "bloquear_agenda", data: "2026-12-13" }],
    ["A Ana vai faltar sexta", { tipo: "cancelar", nome: "ana" }],
    ["Quem vem amanhã cedo?", { tipo: "agenda", data: "2026-12-13", turno: "manha" }],
    ["Tem vaga sexta cedinho?", { tipo: "livres", data: "2026-12-18", turno: "manha" }],
    ["O que tenho amanhã cedo?", { tipo: "agenda", data: "2026-12-13", turno: "manha" }],
    ["Agenda de hoje à noitinha", { tipo: "agenda", data: "2026-12-12", turno: "noite" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
  it("não atender o telefone não vira folga", () => {
    expect(interpretar("A Ana não vai atender o telefone").tipo).not.toBe("bloquear_agenda");
  });
  it("marcar amanhã cedo continua sendo agendar", () => {
    expect(interpretar("Marca a Ana amanhã cedo")).toMatchObject({ tipo: "agendar", nome: "ana", data: "2026-12-13" });
  });
  it("folga com dia cita o dia na resposta", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "bloquear_agenda", data: "2026-12-18" }, texto: "vou folgar sexta", acoes, hoje, servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("em 18/12");
    expect(r?.sugestoes?.[0]).toBe("Agenda de 18/12");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 30/12 17h: \"mostra\" coloquial navega", () => {
  it.each([
    ["Mostra as despesas", { tipo: "navegar", pagina: "despesas" }],
    ["Me mostra as despesas do mês", { tipo: "navegar", pagina: "despesas" }],
    ["Mostra o financeiro", { tipo: "navegar", pagina: "financeiro" }],
    ["Me mostra o CRM", { tipo: "navegar", pagina: "crm" }],
    ["Mostra os pacientes", { tipo: "navegar", pagina: "pacientes" }],
    ["Mostra as mensalidades", { tipo: "navegar", pagina: "mensalidades" }],
    ["Mostra as configurações", { tipo: "navegar", pagina: "configuracoes" }],
    ["Mostra o WhatsApp", { tipo: "navegar", pagina: "whatsapp" }],
    ["Mostra os pacientes ativos", { tipo: "pacientes_ativos" }],
  ] as const)("%s", (texto, esperado) => {
    expect(interpretar(texto)).toEqual(esperado);
  });
  it("mostra a agenda e mostra a Ana continuam como antes", () => {
    expect(interpretar("Mostra a agenda")).toMatchObject({ tipo: "agenda", data: hoje });
    expect(interpretar("Mostra a Ana")).toEqual({ tipo: "abrir", nome: "ana" });
  });
});

describe("vistoria 30/12 17h: WhatsApp sozinho", () => {
  it.each(["WhatsApp", "zap", "o whats"])("%s abre a página do WhatsApp", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "whatsapp" });
  });
  it("telefone de paciente continua", () => {
    expect(interpretar("WhatsApp da Ana")).toEqual({ tipo: "telefone", nome: "ana" });
  });
});

describe("vistoria 30/12 18h: mudar telefone com muda/whats/zap e frases de mudança", () => {
  it.each([
    ["Muda o telefone da Ana para 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["muda o whats da Ana pra 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["Muda o zap da Ana", { tipo: "atualizar_telefone", nome: "ana", telefone: null }],
    ["O telefone da Ana mudou para 31999998888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31999998888" }],
    ["O número novo da Ana é 31 99999-8888", { tipo: "atualizar_telefone", nome: "ana", telefone: "31 99999-8888" }],
    ["O zap da Maria Souza agora é (31) 99999-8888", { tipo: "atualizar_telefone", nome: "maria souza", telefone: "(31) 99999-8888" }],
    ["Respira, o celular do João passou a ser 31988887777", { tipo: "atualizar_telefone", nome: "joao", telefone: "31988887777" }],
  ] as const)("%s", (texto, esperado) => {
    expect(interpretar(texto)).toEqual(esperado);
  });
  it("consultas e remarcação continuam como antes", () => {
    expect(interpretar("Qual o telefone da Ana")).toEqual({ tipo: "telefone", nome: "ana" });
    expect(interpretar("Zap da Ana")).toEqual({ tipo: "telefone", nome: "ana" });
    expect(interpretar("Muda o horário da Ana para 15h")).toMatchObject({ tipo: "remarcar", nome: "ana", hora: "15:00" });
  });
  it("responder só com o número completa a troca", () => {
    expect(completarComandoRespira("31999998888", "Muda o zap da Ana")).toBe("Atualizar telefone de ana para 31999998888");
  });
});

describe("vistoria 30/12 19h: perguntas de volta/retorno e 'tá agendada?'", () => {
  it.each([
    ["Que dia a Ana volta?", "ana"],
    ["Qual dia o João volta", "joao"],
    ["Que dia a Ana vem de novo?", "ana"],
    ["A Ana tá agendada?", "ana"],
    ["A Ana está marcada essa semana?", "ana"],
    ["O João tá marcado amanhã?", "joao"],
    ["A Ana retorna quando?", "ana"],
  ] as const)("%s consulta o paciente (antes abria AGENDAR ou 'não entendi')", (texto, nome) => {
    expect(interpretar(texto)).toEqual({ tipo: "consultar_paciente", nome });
  });
  it("quem volta/retorna num dia mostra a agenda do dia", () => {
    expect(interpretar("Quem volta amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
    expect(interpretar("quem retorna amanhã")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
  });
  it("profissional 'está agendada amanhã?' mostra a agenda dela", () => {
    const ctx = { servicos: [], profissionais: ["Carla"] };
    expect(entenderComando("A Carla está agendada amanhã?", hoje, ctx)).toMatchObject({ tipo: "agenda", profissional: "Carla", data: "2026-12-13" });
  });
  it("marcar e inativos continuam como antes", () => {
    expect(interpretar("Marca a Ana amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "ana", hora: "10:00" });
    expect(interpretar("Quem não volta mais")).toMatchObject({ tipo: "inativos" });
    expect(interpretar("Quando a Ana volta?")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
  });
});

describe("vistoria 30/12 20h: recibo e relatório com verbo do dia a dia, 'me mostra a Ana'", () => {
  it.each(["Gera recibo da Ana", "gera um recibo pra Ana", "emite recibo da Ana", "faz um recibo pra Ana", "me dá o recibo da Ana", "preciso de um recibo da Ana", "imprime o recibo da Ana"])("%s abre o Comprovante buscando Ana", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "comprovante", busca: "Ana" });
  });
  it("gera comprovante sem nome abre a página", () => {
    expect(interpretar("gera comprovante")).toEqual({ tipo: "navegar", pagina: "comprovante" });
    expect(interpretar("gera o recibo da Ana Júlia")).toEqual({ tipo: "navegar", pagina: "comprovante", busca: "Ana Júlia" });
  });
  it.each(["gera o relatório financeiro", "me mostra o relatório", "puxa o relatório do mês", "gera o relatório"])("%s abre o relatório financeiro", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "relatorio financeiro" });
  });
  it("relatório/laudo de paciente com 'gera'/'faz' abre os documentos", () => {
    expect(interpretar("gera o relatório da Ana")).toEqual({ tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" });
    expect(interpretar("faz o laudo do João")).toEqual({ tipo: "abrir_aba_paciente", aba: "documentos", nome: "joao" });
  });
  it("'me mostra a Ana' abre a ficha; páginas continuam iguais", () => {
    expect(interpretar("me mostra a Ana")).toEqual({ tipo: "abrir", nome: "ana" });
    expect(interpretar("me abre o João")).toEqual({ tipo: "abrir", nome: "joao" });
    expect(interpretar("me mostra os leads")).toEqual({ tipo: "navegar", pagina: "crm" });
    expect(interpretar("me mostra meus dados")).toEqual({ tipo: "ajuda" });
    expect(interpretar("manda o recibo pra Ana")).toEqual({ tipo: "ajuda" });
  });
});

describe("vistoria 30/12 21h: encaixe com hora, 'quem preciso ligar?', 'quanto vou receber?'", () => {
  it.each([
    ["consigo encaixar alguém às 15h?", "tarde", "15:00"],
    ["tem como encaixar alguém às 10h?", "manha", "10:00"],
    ["posso encaixar alguém 19h?", "noite", "19:00"],
  ])("%s pergunta pelos livres do turno da hora", (texto, turno, hora) => {
    expect(interpretar(texto)).toEqual({ tipo: "livres", data: hoje, profissional: null, servico: null, turno, hora });
  });
  it("encaixe sem hora continua mostrando o dia; 'posso encaixar alguém hoje?' também", () => {
    expect(interpretar("tem encaixe hoje?")).toEqual({ tipo: "livres", data: hoje, profissional: null, servico: null });
    expect(interpretar("posso encaixar alguém hoje?")).toEqual({ tipo: "livres", data: hoje, profissional: null, servico: null });
  });
  it("'consigo/posso encaixar a Ana' abre AGENDAR da Ana (sem 'consigo' no nome)", () => {
    expect(interpretar("consigo encaixar a Ana hoje?")).toMatchObject({ tipo: "agendar", nome: "ana", data: hoje });
    expect(interpretar("posso encaixar a Ana às 10h?")).toMatchObject({ tipo: "agendar", nome: "ana", hora: "10:00" });
    expect(interpretar("encaixa a Ana às 15h")).toMatchObject({ tipo: "agendar", nome: "ana", hora: "15:00" });
  });
  it.each(["quem preciso ligar?", "quem tenho que retornar?", "tem alguém pra retornar?", "tem alguém pra ligar hoje?"])("%s mostra os retornos atrasados do CRM", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "crm_atrasadas" });
  });
  it("'quanto vou receber/vai entrar' sem período mostra quem não pagou; com período abre as mensalidades", () => {
    expect(interpretar("quanto vou receber?")).toEqual({ tipo: "fin_nao_pagou" });
    expect(interpretar("quanto vai entrar?")).toEqual({ tipo: "fin_nao_pagou" });
    expect(interpretar("quanto vou receber esse mês?")).toEqual({ tipo: "navegar", pagina: "mensalidades" });
    expect(interpretar("quanto vai entrar essa semana?")).toEqual({ tipo: "navegar", pagina: "mensalidades" });
    expect(interpretar("liga pra Ana")).toEqual({ tipo: "telefone", nome: "ana" });
  });
});

describe("vistoria 30/12 22h: próximo paciente destacado e 'quem falta atender'", () => {
  const ctx = { servicos: ["Pilates"], profissionais: ["Maria Souza"] };
  const ler = (texto: string) => entenderComando(texto, "2026-12-30", ctx);
  it.each([
    ["Quem é o próximo?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Qual o próximo paciente da Maria?", { tipo: "agenda", profissional: "Maria Souza", proximo: true }],
    ["Quem tenho agora?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quem é o seguinte?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quem vem a seguir?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quem eu atendo depois?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quem falta atender hoje?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quantos faltam atender?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
    ["Quem ainda vem hoje?", { tipo: "agenda", data: "2026-12-30", proximo: true }],
  ])("%s", (texto, esperado) => expect(ler(texto)).toMatchObject(esperado));
  it.each(["Quem é o próximo amanhã?", "Agenda de hoje", "Quem vem depois do almoço?", "Próximo horário livre"])("%s não destaca o próximo", (texto) => {
    expect(ler(texto)).not.toMatchObject({ proximo: true });
  });
  it("'quem falta atender' não abre cartão de marcar falta", () => {
    expect(ler("Quem falta atender hoje?")).not.toMatchObject({ tipo: "status" });
  });
  it("destaqueAgora mostra quem está agora e quem vem a seguir, sem faltas", () => {
    const l = [
      { hora: "14:00–14:50", paciente: "Ana", profissional: "Maria Souza", servico: "Pilates", status: "confirmado" },
      { hora: "15:00–15:50", paciente: "Rui", profissional: "Maria Souza", servico: null, status: "faltou" },
      { hora: "16:00–16:50", paciente: "Zé", profissional: "João", servico: null, status: "agendado" },
    ];
    expect(destaqueAgora(l, "14:20")).toBe("Agora: 14:00 Ana (Pilates) – Maria\nA seguir: 16:00 Zé – João");
    expect(destaqueAgora(l, "17:00")).toBe("Não há mais atendimentos hoje depois das 17h00.");
  });
});

describe("Respira: lançar pagamento com frases do dia a dia (vistoria 30/12 23h)", () => {
  it.each([
    ["Lança 150 da Ana no pix", { tipo: "pagamento", nome: "ana", valor: 150, forma: "pix" }],
    ["Anota 80,50 do João Pedro no cartão", { tipo: "pagamento", nome: "joao pedro", valor: 80.5, forma: "credito" }],
    ["A Ana acertou 200 no cartão", { tipo: "pagamento", nome: "ana", valor: 200, forma: "credito" }],
    ["A Ana fez um pix de 150", { tipo: "pagamento", nome: "ana", valor: 150, forma: "pix" }],
    ["Caiu o pix de 150 da Ana Clara", { tipo: "pagamento", nome: "ana clara", valor: 150, forma: "pix" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toEqual(esperado);
  });
  it("hora não vira valor de pagamento", () => {
    expect(interpretar("Acertou o horário da Ana às 10h")).not.toMatchObject({ tipo: "pagamento" });
    expect(interpretar("A Ana acertou às 10h")).not.toMatchObject({ tipo: "pagamento" });
  });
});

describe("vistoria 31/12 00h: sem pagar / sem responder", () => {
  it.each([
    ["Tem alguém sem pagar?", { tipo: "fin_nao_pagou" }],
    ["Tem paciente sem pagar", { tipo: "fin_nao_pagou" }],
    ["Quem saiu sem pagar hoje", { tipo: "fin_nao_pagou" }],
    ["Quem ainda não acertou?", { tipo: "fin_nao_pagou" }],
    ["Tem algo pendente pra receber?", { tipo: "fin_nao_pagou" }],
    ["Tem mensagem sem responder no WhatsApp?", { tipo: "crm_esperando" }],
    ["Conversas sem responder", { tipo: "crm_esperando" }],
    ["Quantas mensagens sem responder?", { tipo: "crm_esperando" }],
    ["Tem whats sem responder?", { tipo: "crm_esperando" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Qual o WhatsApp da Ana?")).toMatchObject({ tipo: "telefone", nome: "ana" });
    expect(interpretar("Quem tá devendo?")).toMatchObject({ tipo: "fin_nao_pagou" });
    expect(interpretar("Mensagens não respondidas no zap")).toMatchObject({ tipo: "crm_esperando" });
  });
});

describe("vistoria 31/12 01h: o que ficou marcado, paciente novo e quando tem vaga", () => {
  const ctxV = { servicos: ["Pilates"], profissionais: ["Carla Souza"] };
  it.each([
    ["O que tem marcado amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["O que ficou marcado pra amanhã?", { tipo: "agenda", data: "2026-12-13" }],
    ["O que ficou pra amanhã?", { tipo: "agenda", data: "2026-12-13" }],
    ["O que tenho agendado pra hoje?", { tipo: "agenda", data: "2026-12-12" }],
    ["Tem paciente novo?", { tipo: "pacientes_novos", data: "2026-12-01", ate: "2026-12-12" }],
    ["Chegou aluno novo essa semana?", { tipo: "pacientes_novos" }],
    ["Entrou paciente nova?", { tipo: "pacientes_novos" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it.each([
    ["Quando a Carla tem horário?", { tipo: "proximo_livre", profissional: "Carla Souza", servico: null }],
    ["Quando tem vaga com a Carla?", { tipo: "proximo_livre", profissional: "Carla Souza" }],
    ["Quando tem horário pra pilates?", { tipo: "proximo_livre", profissional: null, servico: "Pilates" }],
    ["Quando tem vaga?", { tipo: "proximo_livre", profissional: null, servico: null }],
  ])("%s", (texto, esperado) => {
    expect(entenderComando(texto, hoje, ctxV)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(entenderComando("Quando a Ana tem horário?", hoje, ctxV)).toMatchObject({ tipo: "consultar_paciente", nome: "ana" });
    expect(interpretar("Paciente novo Ana Souza amanhã 9h")).toMatchObject({ tipo: "agendar", novo: true, nome: "ana souza" });
    expect(interpretar("A Ana chegou")).toMatchObject({ tipo: "status", status: "compareceu", nome: "ana" });
    expect(interpretar("O que tem pra amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
  });
});

describe("vistoria 31/12 02h: 'quantos hoje?' e 'a Ana vem que dia?'", () => {
  const ctxV = { servicos: ["Pilates"], profissionais: ["Carla Souza"] };
  it.each([
    ["Quantos hoje?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
    ["Tenho quantos amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["São quantos hoje?", { tipo: "agenda", data: "2026-12-12" }],
    ["Quantos tem amanhã?", { tipo: "agenda", data: "2026-12-13" }],
    ["Temos quantos na segunda de manhã?", { tipo: "agenda", data: "2026-12-14", turno: "manha" }],
    ["A Ana vem que dia?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Que dia é a Ana?", { tipo: "consultar_paciente", nome: "ana" }],
    ["Qual dia é a consulta do Joaquim?", { tipo: "consultar_paciente", nome: "joaquim" }],
    ["O Joaquim volta em qual dia?", { tipo: "consultar_paciente", nome: "joaquim" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("não confunde com perguntas que não são de paciente", () => {
    for (const f of ["Que dia é hoje?", "Que dia é amanhã?", "Que dia é o feriado?", "Que dia é o vencimento?"]) {
      expect(interpretar(f).tipo).not.toBe("consultar_paciente");
    }
    expect(entenderComando("Que dia é a Carla?", hoje, ctxV).tipo).not.toBe("consultar_paciente");
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Quantos faltam hoje?")).toMatchObject({ tipo: "agenda", proximo: true });
    expect(interpretar("Quantos anos a Ana tem?")).toMatchObject({ tipo: "abrir", nome: "ana" });
    expect(interpretar("Que dias a Ana vem?")).toMatchObject({ tipo: "consultar_paciente", nome: "ana" });
  });
});

describe("Respira entende evolução pendente, pedidos do site e pacientes que não voltam (vistoria 31/12 03h)", () => {
  it.each<[string, Partial<Intencao>]>([
    ["Quem precisa de evolução?", { tipo: "evolucoes_pendentes" }],
    ["Quais pacientes estão precisando de evolução hoje?", { tipo: "evolucoes_pendentes", data: "2026-12-12", ate: "2026-12-12" }],
    ["Quem tá precisando fazer evolução?", { tipo: "evolucoes_pendentes" }],
    ["Alguém pediu horário pelo site?", { tipo: "pedidos" }],
    ["Alguém marcou online?", { tipo: "pedidos" }],
    ["Pacientes que não voltam", { tipo: "inativos", dias: 30 }],
    ["Alunos que não retornam", { tipo: "inativos", dias: 30 }],
    ["A Ana precisa de evolução", { tipo: "ultima_evolucao", nome: "ana" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Última evolução da Ana")).toMatchObject({ tipo: "ultima_evolucao", nome: "ana" });
    expect(interpretar("Quem pediu horário?")).toMatchObject({ tipo: "pedidos" });
    expect(interpretar("Alguém marcou hoje?")).toMatchObject({ tipo: "agenda", data: "2026-12-12" });
    expect(interpretar("Quem precisa evoluir?")).toMatchObject({ tipo: "evolucoes_pendentes" });
  });
});

describe("Respira entende fechar agenda, quem está chegando e horário que sobrou (vistoria 31/12 04h)", () => {
  it.each<[string, Partial<Intencao>]>([
    ["Vou fechar a agenda sexta", { tipo: "bloquear_agenda" }],
    ["Preciso fechar minha agenda amanhã", { tipo: "bloquear_agenda", data: "2026-12-13" }],
    ["Quem tá chegando?", { tipo: "agenda", data: "2026-12-12", proximo: true }],
    ["Quem está vindo agora?", { tipo: "agenda", data: "2026-12-12", proximo: true }],
    ["Quem tá pra chegar?", { tipo: "agenda", data: "2026-12-12", proximo: true }],
    ["Sobrou horário hoje?", { tipo: "livres", data: "2026-12-12" }],
    ["Sobra algum horário amanhã à tarde?", { tipo: "livres", data: "2026-12-13", turno: "tarde" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Fecha a agenda amanhã")).toMatchObject({ tipo: "bloquear_agenda", data: "2026-12-13" });
    expect(interpretar("Quem é o seguinte?")).toMatchObject({ tipo: "agenda", proximo: true });
    expect(interpretar("Quem tá esperando resposta?")).toMatchObject({ tipo: "crm_esperando" });
    expect(interpretar("Tem horário amanhã?")).toMatchObject({ tipo: "livres", data: "2026-12-13" });
  });
});

describe("Respira entende o que fazer hoje, como vai ser amanhã e o que está vencido (vistoria 31/12 05h)", () => {
  it.each<[string, Partial<Intencao>]>([
    ["O que tenho pra fazer hoje?", { tipo: "resumo", data: "2026-12-12" }],
    ["O que temos pra resolver?", { tipo: "resumo", data: "2026-12-12" }],
    ["O que tenho pra fazer amanhã?", { tipo: "resumo", data: "2026-12-13" }],
    ["Como vai ser amanhã?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" }],
    ["E amanhã, como vai ser?", { tipo: "agenda", data: "2026-12-13" }],
    ["Como fica sexta?", { tipo: "agenda", data: "2026-12-18" }],
    ["O que está vencido?", { tipo: "fin_vencidas" }],
    ["O que venceu?", { tipo: "fin_vencidas" }],
    ["O que está atrasado?", { tipo: "fin_vencidas" }],
    ["Tem algo vencido?", { tipo: "fin_vencidas" }],
    ["Vou fazer a ficha da Ana", { tipo: "abrir", nome: "ana" }],
    ["Preencher a ficha da Ana Paula", { tipo: "abrir", nome: "ana paula" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("O que falta resolver hoje?")).toMatchObject({ tipo: "resumo" });
    expect(interpretar("Quem está atrasado?")).toMatchObject({ tipo: "agenda" });
    expect(interpretar("A Ana tá atrasada")).toMatchObject({ tipo: "consultar_paciente", nome: "ana" });
    expect(interpretar("Contas atrasadas")).toMatchObject({ tipo: "fin_vencidas" });
    expect(interpretar("Ficha da Fernanda")).toMatchObject({ tipo: "abrir", nome: "fernanda" });
  });
});

describe("Respira entende o que entrou e qual horário está vazio (vistoria 31/12 06h)", () => {
  it.each<[string, Partial<Intencao>]>([
    ["O que entrou hoje?", { tipo: "fin_recebido", data: "2026-12-12", ate: "2026-12-12", rotulo: "hoje" }],
    ["O que recebemos ontem?", { tipo: "fin_recebido", data: "2026-12-11", ate: "2026-12-11", rotulo: "ontem" }],
    ["E o que entrou no mês?", { tipo: "fin_recebido", data: "2026-12-01", rotulo: "este mês" }],
    ["O que caiu na conta essa semana?", { tipo: "fin_recebido", rotulo: "nos últimos 7 dias" }],
    ["Qual o horário mais vazio?", { tipo: "livres", data: "2026-12-12" }],
    ["Qual horário tem vaga amanhã?", { tipo: "livres", data: "2026-12-13" }],
    ["Tem horário vago hoje?", { tipo: "livres", data: "2026-12-12" }],
    ["Sobrou horário disponível amanhã?", { tipo: "livres", data: "2026-12-13" }],
  ])("%s", (texto, esperado) => {
    expect(interpretar(texto)).toMatchObject(esperado);
  });

  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Quanto entrou hoje?")).toMatchObject({ tipo: "fin_recebido", rotulo: "hoje" });
    expect(interpretar("Qual o horário da Ana?")).toMatchObject({ tipo: "consultar_paciente", nome: "ana" });
    expect(interpretar("O que está vencido?")).toMatchObject({ tipo: "fin_vencidas" });
  });

  it("recebido sem pagamentos diz isso e sugere o próximo passo", async () => {
    const x = args("O que entrou hoje?");
    const q = { select: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [] }) };
    x.ctx.supabase.from.mockReturnValue(q);
    const r = await responderExtra(x);
    expect(r?.texto).toBe("Nenhum pagamento registrado hoje.");
    expect(r?.sugestoes).toEqual(["Quanto entrou este mês?", "Quem ainda não pagou este mês?"]);
  });
});

describe("vistoria 31/12 07h: novos comandos", () => {
  const em = (texto: string) => entenderComando(texto, "2026-12-31", { servicos: [], profissionais: [] });
  it.each([
    ["Como foi novembro?", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30", profissional: null }],
    ["Balanço de novembro de 2025", { tipo: "agenda", data: "2025-11-01", ate: "2025-11-30", profissional: null }],
    ["Fechamento de dezembro", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31", profissional: null }],
    ["Quem é novo esse mês?", { tipo: "pacientes_novos", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quem são os novos?", { tipo: "pacientes_novos", data: "2026-12-01", ate: "2026-12-31" }],
    ["Quem chegou essa semana?", { tipo: "pacientes_novos", data: "2026-12-25", ate: "2026-12-31" }],
    ["Quem é a próxima paciente?", { tipo: "agenda", data: "2026-12-31", ate: "2026-12-31", profissional: null, proximo: true }],
    ["Qual a próxima?", { tipo: "agenda", data: "2026-12-31", ate: "2026-12-31", profissional: null, proximo: true }],
  ])("%s", (texto, esperado) => {
    expect(em(texto)).toEqual(esperado);
  });
  it("mantém os comandos antigos", () => {
    expect(em("quem chegou?")).toMatchObject({ tipo: "agenda", data: "2026-12-31" });
    expect(em("balanço do mês")).toMatchObject({ tipo: "agenda", data: "2026-12-01" });
    expect(em("mensagem para Ana: como foi novembro?")).toMatchObject({ tipo: "mensagem", nome: "ana" });
  });
});

describe("vistoria 31/12 08h: conversas esperando resposta", () => {
  const em = (texto: string) => entenderComando(texto, "2026-12-31", { servicos: [], profissionais: [] });
  it.each([
    "Tem alguém no WhatsApp esperando?",
    "Tem alguém esperando no WhatsApp?",
    "Alguém esperando no zap?",
    "Tem mensagem pra responder?",
    "Tem lead pra responder?",
    "Quem eu não respondi?",
    "Quem ainda não respondi no whats?",
    "Tem conversa pendente?",
    "Temos conversas pendentes no zap",
  ])("%s", (texto) => {
    expect(em(texto)).toEqual({ tipo: "crm_esperando" });
  });
  it("sem canal nem resposta não chuta (pode ser a sala de espera)", () => {
    expect(em("Quem tá esperando?").tipo).not.toBe("crm_esperando");
    expect(em("Tem paciente esperando na recepção?").tipo).not.toBe("crm_esperando");
    expect(em("Quem não respondeu?").tipo).not.toBe("crm_esperando");
  });
  it("mantém os comandos antigos", () => {
    expect(em("WhatsApp da Ana")).toEqual({ tipo: "telefone", nome: "ana" });
    expect(em("Mensagens para responder")).toEqual({ tipo: "crm_esperando" });
    expect(em("mensagem para Ana: tem alguém esperando no zap?")).toMatchObject({ tipo: "mensagem", nome: "ana" });
  });
  it("lista vazia traz botões do CRM", async () => {
    const x = args("Tem alguém esperando no WhatsApp?");
    const q = { select: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [] }) };
    x.ctx.supabase.from.mockReturnValue(q);
    const r = await responderExtra(x);
    expect(r?.texto).toBe("Ninguém esperando resposta no WhatsApp. 👏");
    expect(r?.sugestoes).toEqual(["Leads novos hoje", "Ações atrasadas no CRM"]);
  });
  it("mostra 'agora há pouco' e explica o 🔴", async () => {
    const x = args("Tem alguém esperando no WhatsApp?");
    const agora = new Date().toISOString();
    const antes = new Date(Date.now() - 20 * 60000).toISOString();
    const q = { select: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [{ nome: "Bia", aguardando_desde: antes }, { nome: "Caio", aguardando_desde: agora }] }) };
    x.ctx.supabase.from.mockReturnValue(q);
    const r = await responderExtra(x);
    expect(r?.texto).toContain("• Bia – há 20 min 🔴");
    expect(r?.texto).toContain("• Caio – agora há pouco");
    expect(r?.texto).toContain("🔴 = esperando há mais de 5 min");
  });
});

describe("vistoria 31/12 09h: balanço do ano e períodos por mês/ano", () => {
  const em = (texto: string) => entenderComando(texto, "2026-12-31", { servicos: [], profissionais: [] });
  const ano = { tipo: "agenda", data: "2026-01-01", ate: "2026-12-31", profissional: null };
  it("entende o balanço do ano", () => {
    expect(em("Como foi o ano?")).toEqual(ano);
    expect(em("Balanço de 2026")).toEqual(ano);
    expect(em("Retrospectiva do ano")).toEqual(ano);
    expect(em("Resumo do ano")).toEqual(ano);
    expect(em("Quantos atendimentos fiz esse ano?")).toEqual(ano);
    expect(em("Atendimentos do ano")).toEqual(ano);
    expect(em("Como foi o ano passado?")).toEqual({ ...ano, data: "2025-01-01", ate: "2025-12-31" });
  });
  it("faltas, cancelamentos e leads respeitam o mês ou o ano citado", () => {
    expect(em("Quem mais faltou esse ano?")).toEqual({ tipo: "faltas", data: "2026-01-01", ate: "2026-12-31" });
    expect(em("Quem faltou em novembro?")).toEqual({ tipo: "faltas", data: "2026-11-01", ate: "2026-11-30" });
    expect(em("Faltas da Ana esse ano")).toEqual({ tipo: "faltas", data: "2026-01-01", ate: "2026-12-31", nome: "ana" });
    expect(em("Cancelamentos de outubro")).toEqual({ tipo: "cancelados", data: "2026-10-01", ate: "2026-10-31" });
    expect(em("Quantos leads chegaram em novembro?")).toEqual({ tipo: "crm_novos", data: "2026-11-01", ate: "2026-11-30" });
  });
  it("mantém os comandos antigos", () => {
    expect(em("Resumo do dia")).toEqual({ tipo: "resumo", data: "2026-12-31" });
    expect(em("Quem faltou ontem?")).toEqual({ tipo: "faltas", data: "2026-12-30", ate: "2026-12-30" });
    expect(em("Como foi novembro?")).toEqual({ tipo: "agenda", data: "2026-11-01", ate: "2026-11-30", profissional: null });
    expect(em("Quanto faturei em 2026?")).toMatchObject({ tipo: "fin_recebido", data: "2026-01-01" });
  });
});

describe("Respira: 'tem alguém amanhã?' e semana do mês (vistoria 31/12 10h)", () => {
  const em = (texto: string) => entenderComando(texto, "2026-12-31", { servicos: [], profissionais: [] });
  const dia = (d: string) => ({ tipo: "agenda", data: d, ate: d, profissional: null });
  it("'tem alguém/paciente/gente + dia' mostra a agenda do dia", () => {
    expect(em("Tem alguém amanhã?")).toEqual(dia("2027-01-01"));
    expect(em("Tem paciente hoje?")).toEqual(dia("2026-12-31"));
    expect(em("Tem gente sábado?")).toEqual(dia("2027-01-02"));
    expect(em("Tem atendimento dia 2?")).toEqual(dia("2027-01-02"));
    // antes abria o cartão de AGENDAR o paciente "alguem"
    expect(em("Tem alguém agendado amanhã?")).toEqual(dia("2027-01-01"));
    expect(em("Tem alguém marcado sábado?")).toEqual(dia("2027-01-02"));
  });
  it("entende a 1ª/2ª/última semana de um mês", () => {
    expect(em("Primeira semana de janeiro")).toEqual({ tipo: "agenda", data: "2027-01-01", ate: "2027-01-07", profissional: null });
    expect(em("Agenda da primeira semana de janeiro")).toEqual({ tipo: "agenda", data: "2027-01-01", ate: "2027-01-07", profissional: null });
    expect(em("Como vai ser a segunda semana de janeiro?")).toEqual({ tipo: "agenda", data: "2027-01-08", ate: "2027-01-14", profissional: null });
    expect(em("Última semana de janeiro")).toEqual({ tipo: "agenda", data: "2027-01-25", ate: "2027-01-31", profissional: null });
  });
  it("mantém os comandos antigos", () => {
    expect(em("Tem alguém")).toEqual({ tipo: "ajuda" });
    expect(em("Tem paciente amanhã de manhã?")).toMatchObject({ tipo: "agenda", data: "2027-01-01", turno: "manha" });
    expect(em("Quem vem na quarta?")).toEqual(dia("2027-01-06"));
    expect(em("Agendar Ana amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "ana", data: "2027-01-01", hora: "10:00" });
  });
});

describe("Respira: próximo dia útil e 'como tá amanhã?' (vistoria 31/12 11h)", () => {
  const em = (texto: string, h = "2026-12-31") => entenderComando(texto, h, { servicos: [], profissionais: [] });
  const dia = (d: string) => ({ tipo: "agenda", data: d, ate: d, profissional: null });
  it("'próximo dia útil'/'volta do feriado' pula fim de semana e feriado", () => {
    // 01/01/2027 é feriado (sexta), 02 e 03 fim de semana: o próximo dia útil é segunda 04/01
    expect(em("Agenda do próximo dia útil")).toEqual(dia("2027-01-04"));
    expect(em("Quem vem depois do feriado?")).toEqual(dia("2027-01-04"));
    expect(em("Agenda da volta do feriado")).toEqual(dia("2027-01-04"));
    expect(em("Quem vem no primeiro dia útil do ano?")).toEqual(dia("2027-01-04"));
    expect(em("Agenda do primeiro dia útil de fevereiro")).toEqual(dia("2027-02-01"));
    expect(em("Tem horário livre no próximo dia útil?")).toMatchObject({ tipo: "livres", data: "2027-01-04" });
    expect(em("Quem não confirmou no próximo dia útil?")).toEqual({ tipo: "nao_confirmados", data: "2027-01-04" });
    expect(em("Próximo dia útil", "2026-06-15")).toEqual(dia("2026-06-16"));
    expect(em("Próximo dia útil", "2026-06-19")).toEqual(dia("2026-06-22"));
  });
  it("só a data (com ou sem 'como tá') mostra a agenda do dia", () => {
    expect(em("Como tá amanhã?")).toEqual(dia("2027-01-01"));
    expect(em("Como vai ser sexta?")).toEqual(dia("2027-01-01"));
    expect(em("Amanhã")).toEqual(dia("2027-01-01"));
    expect(em("Como vai ser a semana que vem?")).toEqual({ tipo: "agenda", data: "2027-01-04", ate: "2027-01-09", profissional: null });
  });
  it("mantém os comandos antigos", () => {
    expect(em("e amanhã?")).toEqual({ tipo: "ajuda" });
    expect(em("Agendar Maria no próximo dia útil às 9h")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2027-01-04", hora: "09:00" });
    expect(em("Agenda de amanhã")).toEqual(dia("2027-01-01"));
    expect(em("Quem vem sexta?")).toEqual(dia("2027-01-01"));
  });
});

describe("Respira: 'agenda dessa semana' e 'semana passada' (vistoria 31/12 12h)", () => {
  const em = (texto: string, h = "2026-12-31") => entenderComando(texto, h, { servicos: [], profissionais: ["Ana"] });
  const agenda = (data: string, ate: string) => ({ tipo: "agenda", data, ate, profissional: null });
  it("'agenda dessa/desta semana' mostra a semana (antes virava AGENDAR o paciente 'dessa')", () => {
    expect(em("Agenda dessa semana")).toEqual(agenda("2026-12-31", "2027-01-02"));
    expect(em("Mostra a agenda desta semana")).toEqual(agenda("2026-12-31", "2027-01-02"));
    expect(em("Como tá a agenda dessa semana?")).toEqual(agenda("2026-12-31", "2027-01-02"));
  });
  it("'semana passada' é a semana anterior de segunda a domingo (antes os últimos 7 dias)", () => {
    expect(em("Quanto entrou semana passada?")).toEqual({ tipo: "fin_recebido", data: "2026-12-21", ate: "2026-12-27", rotulo: "na semana passada (21/12 a 27/12)" });
    expect(em("Quem pagou na semana anterior?")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-21", ate: "2026-12-27" });
    expect(em("Quem faltou semana passada?")).toEqual({ tipo: "faltas", data: "2026-12-21", ate: "2026-12-27" });
    expect(em("Quem cancelou semana passada?")).toEqual({ tipo: "cancelados", data: "2026-12-21", ate: "2026-12-27" });
    expect(em("Agenda da semana passada")).toEqual(agenda("2026-12-21", "2026-12-26"));
    expect(em("Quanto entrou semana passada?", "2026-06-15")).toMatchObject({ data: "2026-06-08", ate: "2026-06-14" });
  });
  it("'quem veio essa semana / semana passada' mostra a semana, não um dia só", () => {
    expect(em("Quem veio essa semana?")).toEqual(agenda("2026-12-28", "2026-12-31"));
    expect(em("Quem veio semana passada?")).toEqual(agenda("2026-12-21", "2026-12-26"));
  });
  it("mantém os comandos antigos", () => {
    expect(em("Quanto recebi essa semana?")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-25", ate: "2026-12-31" });
    expect(em("Agenda da semana que vem")).toEqual(agenda("2027-01-04", "2027-01-09"));
    expect(em("Agenda da Ana dessa semana")).toEqual({ tipo: "agenda", data: "2026-12-31", ate: "2027-01-02", profissional: "Ana" });
    expect(em("Quem veio ontem?")).toEqual(agenda("2026-12-30", "2026-12-30"));
    expect(em("Agenda Maria amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2027-01-01", hora: "10:00" });
  });
});

describe("vistoria 31/12 13h: feriados pelo nome e datas passadas em faltas/recebido", () => {
  const em = (texto: string, h = "2026-12-31") => entenderComando(texto, h, { servicos: [], profissionais: ["Ana"] });
  const agenda = (data: string, ate: string) => ({ tipo: "agenda", data, ate, profissional: null });
  it("feriado dito pelo nome vira a data (antes agenda de HOJE ou 'não entendi')", () => {
    expect(em("Agenda do ano novo")).toEqual(agenda("2027-01-01", "2027-01-01"));
    expect(em("Tem alguém no ano novo?")).toEqual(agenda("2027-01-01", "2027-01-01"));
    expect(em("Tem paciente no réveillon?")).toEqual(agenda("2026-12-31", "2026-12-31"));
    expect(em("Quem vem na véspera de ano novo?")).toEqual(agenda("2026-12-31", "2026-12-31"));
    expect(em("Agenda do primeiro dia do ano")).toEqual(agenda("2027-01-01", "2027-01-01"));
    expect(em("Agenda de Tiradentes")).toEqual(agenda("2027-04-21", "2027-04-21"));
    expect(em("Horários livres no ano novo")).toMatchObject({ tipo: "livres", data: "2027-01-01" });
    expect(em("Bloquear agenda no ano novo")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-01" });
    expect(em("Agendar Maria no ano novo às 10h")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2027-01-01", hora: "10:00" });
  });
  it("faltas, cancelamentos e recebido olham para trás", () => {
    expect(em("Quem faltou no Natal?")).toEqual({ tipo: "faltas", data: "2026-12-25", ate: "2026-12-25" });
    expect(em("Quem faltou no Natal?", "2026-06-10")).toEqual({ tipo: "faltas", data: "2025-12-25", ate: "2025-12-25" });
    expect(em("Quem cancelou dia 25/12?")).toEqual({ tipo: "cancelados", data: "2026-12-25", ate: "2026-12-25" });
    expect(em("Quem faltou dia 2?")).toEqual({ tipo: "faltas", data: "2026-12-02", ate: "2026-12-02" });
    expect(em("Quem faltou sexta?")).toEqual({ tipo: "faltas", data: "2026-12-25", ate: "2026-12-25" });
    expect(em("Quanto recebi segunda?")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-28", ate: "2026-12-28" });
    expect(em("Quanto recebi no Natal?")).toMatchObject({ tipo: "fin_recebido", data: "2026-12-25" });
  });
  it("mantém os comandos antigos", () => {
    expect(em("Feliz ano novo")).toEqual({ tipo: "resumo", data: "2026-12-31" });
    expect(em("Feliz Natal")).toEqual({ tipo: "resumo", data: "2026-12-31" });
    expect(em("Desmarcações de amanhã")).toEqual({ tipo: "cancelados", data: "2027-01-01", ate: "2027-01-01" });
    expect(em("Quem faltou ontem?")).toEqual({ tipo: "faltas", data: "2026-12-30", ate: "2026-12-30" });
    expect(em("Primeiro dia útil do ano novo")).toEqual(agenda("2027-01-04", "2027-01-04"));
  });
});

describe("vistoria 31/12 14h: feriados móveis e 'daqui a N dias/semanas'", () => {
  const em = (texto: string, h = "2026-12-31") => entenderComando(texto, h, { servicos: [], profissionais: ["Ana"] });
  const agenda = (data: string, ate: string, profissional: string | null = null) => ({ tipo: "agenda", data, ate, profissional });
  it("calcula a Páscoa e marca a Sexta-feira Santa como feriado", () => {
    expect([2024, 2025, 2026, 2027, 2028].map(pascoa)).toEqual(["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16"]);
    expect(feriadoNacional("2027-03-26")).toBe("Sexta-feira Santa");
    expect(feriadoNacional("2027-03-27")).toBeNull();
    expect(feriadoNacional("2027-01-01")).toBe("Ano Novo");
  });
  it("feriados móveis pelo nome (antes agenda de HOJE ou a próxima sexta)", () => {
    expect(em("Agenda do carnaval")).toEqual(agenda("2027-02-09", "2027-02-09"));
    expect(em("Agenda de sexta-feira santa")).toEqual(agenda("2027-03-26", "2027-03-26"));
    expect(em("Quem vem na quarta-feira de cinzas?")).toEqual(agenda("2027-02-10", "2027-02-10"));
    expect(em("Agenda do Corpus Christi")).toEqual(agenda("2027-05-27", "2027-05-27"));
    expect(em("Tem alguém na Páscoa?")).toEqual(agenda("2027-03-28", "2027-03-28"));
    expect(em("Quem faltou no carnaval?")).toEqual({ tipo: "faltas", data: "2026-02-17", ate: "2026-02-17" });
    expect(em("Quanto recebi na sexta-feira santa?")).toMatchObject({ tipo: "fin_recebido", data: "2026-04-03" });
  });
  it("'daqui a N dias/semanas' vira data (antes AGENDAR o paciente 'daqui' com o número como hora)", () => {
    expect(em("Agenda daqui a 3 dias")).toEqual(agenda("2027-01-03", "2027-01-03"));
    expect(em("Agenda daqui a 2 semanas")).toEqual(agenda("2027-01-11", "2027-01-16"));
    expect(em("Quem vem daqui a duas semanas?")).toEqual(agenda("2027-01-11", "2027-01-16"));
    expect(em("Agenda da Ana daqui a 2 semanas")).toEqual(agenda("2027-01-11", "2027-01-16", "Ana"));
    expect(em("Horários livres daqui 15 dias")).toMatchObject({ tipo: "livres", data: "2027-01-15" });
    expect(em("Agendar Maria daqui a 3 dias às 10h")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2027-01-03", hora: "10:00" });
  });
  it("mantém os comandos antigos e os cumprimentos", () => {
    expect(em("Feliz Páscoa")).toEqual({ tipo: "resumo", data: "2026-12-31" });
    expect(em("Feliz Natal")).toEqual({ tipo: "resumo", data: "2026-12-31" });
    expect(em("Quem faltou sexta?")).toEqual({ tipo: "faltas", data: "2026-12-25", ate: "2026-12-25" });
    expect(em("Quem vem sexta?")).toEqual(agenda("2027-01-01", "2027-01-01"));
  });
});

describe("vistoria 31/12 15h: nome da página sozinho", () => {
  it.each([
    ["Financeiro", "financeiro"],
    ["CRM", "crm"],
    ["Leads", "crm"],
    ["Configurações", "configuracoes"],
    ["Configurações, por favor", "configuracoes"],
    ["Pacientes", "pacientes"],
    ["Início", "inicio"],
    ["Meu perfil", "meu perfil"],
    ["Minha conta", "meu perfil"],
    ["Equipe", "fisioterapeutas"],
    ["Avaliações", "avaliacoes"],
    ["Biblioteca", "assistente clinico"],
    ["Tela do financeiro", "financeiro"],
    ["Página de configurações", "configuracoes"],
    ["Área financeira", "financeiro"],
    ["Aba de despesas", "despesas"],
    ["O CRM por favor", "crm"],
  ])("'%s' abre a página (antes 'não entendi')", (texto, pagina) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina });
  });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Agenda")).toMatchObject({ tipo: "agenda", data: hoje });
    expect(interpretar("Pacientes ativos")).toEqual({ tipo: "pacientes_ativos" });
    expect(interpretar("Solicitações")).toEqual({ tipo: "pedidos" });
    expect(interpretar("O que tem no financeiro")).toEqual({ tipo: "ajuda" });
    expect(interpretar("Conta")).toEqual({ tipo: "ajuda" });
    expect(interpretar("Ana")).toEqual({ tipo: "ajuda" });
  });
});

describe("aulas, turmas, compromissos e programação viram a agenda (vistoria 31/12 16h)", () => {
  it.each([
    ["Aulas de hoje", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12", profissional: null }],
    ["Quais aulas tem hoje?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12", profissional: null }],
    ["Turmas de amanhã", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13", profissional: null }],
    ["Compromissos de amanhã", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13", profissional: null }],
    ["Programação de amanhã", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13", profissional: null }],
    ["Aulas da tarde", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12", profissional: null, turno: "tarde" }],
    ["Sessões de hoje à noite", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12", profissional: null, turno: "noite" }],
    ["Quais aulas tem amanhã à tarde?", { tipo: "agenda", data: "2026-12-13", ate: "2026-12-13", profissional: null, turno: "tarde" }],
  ])("'%s' mostra a agenda (antes 'não entendi')", (texto, esperado) => {
    expect(interpretar(texto)).toEqual(esperado);
  });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Aulas da Maria")).toEqual({ tipo: "consultar_paciente", nome: "maria" });
    expect(interpretar("Agendamentos de amanhã")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
    expect(interpretar("Aulas")).toEqual({ tipo: "ajuda" });
    expect(interpretar("Sessões")).toEqual({ tipo: "ajuda" });
  });
});

describe("mensagens com falha e 'meu dia' (vistoria 31/12 17h)", () => {
  it.each([
    "Mensagens com falha",
    "Quais mensagens falharam?",
    "Lembretes que não foram enviados",
    "Quantas mensagens deram erro?",
    "Falhas no envio",
    "Deu erro no WhatsApp?",
    "Mensagens não enviadas",
  ])("'%s' abre a Fila do WhatsApp filtrada em Falhou (antes 'telefone de falha'/'não entendi')", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "mensagens com falha" });
  });
  it.each([
    ["Meu dia", "2026-12-12"],
    ["Como vai ser meu dia?", "2026-12-12"],
    ["Como fica meu dia amanhã?", "2026-12-13"],
  ])("'%s' mostra o resumo do dia", (texto, data) => {
    expect(interpretar(texto)).toEqual({ tipo: "resumo", data });
  });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Mensagens da Ana")).toEqual({ tipo: "telefone", nome: "ana" });
    expect(interpretar("Mensagens não lidas")).toEqual({ tipo: "navegar", pagina: "whatsapp" });
    expect(interpretar("WhatsApp")).toEqual({ tipo: "navegar", pagina: "whatsapp" });
    expect(interpretar("Como vai ser amanhã?")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
    expect(interpretar("Que horas acaba meu dia?")).toMatchObject({ tipo: "agenda" });
  });
});

describe("feriados (vistoria 31/12 18h)", () => {
  it.each([
    ["Próximo feriado", { data: "2026-12-12", ate: "2027-12-12", limite: 1 }],
    ["Quando é o próximo feriado?", { data: "2026-12-12", ate: "2027-12-12", limite: 1 }],
    ["Quais os próximos feriados?", { data: "2026-12-12", ate: "2027-12-12", limite: 5 }],
    ["Lista de feriados", { data: "2026-12-12", ate: "2027-12-12" }],
    ["Me mostra os feriados", { data: "2026-12-12", ate: "2027-12-12" }],
    ["Feriados de janeiro", { data: "2027-01-01", ate: "2027-01-31" }],
    ["Tem feriado esse mês?", { data: "2026-12-01", ate: "2026-12-31" }],
    ["Feriados do ano que vem", { data: "2027-01-01", ate: "2027-12-31" }],
    ["Feriados de 2027", { data: "2027-01-01", ate: "2027-12-31" }],
  ])("'%s' lista os feriados", (texto, esperado) => {
    expect(interpretar(texto)).toEqual({ tipo: "feriados", ...esperado });
  });
  it("calcula os feriados nacionais do período, com a Sexta-feira Santa", () => {
    expect(feriadosEntre("2026-12-12", "2027-04-30")).toEqual([
      { data: "2026-12-25", nome: "Natal" },
      { data: "2027-01-01", nome: "Ano Novo" },
      { data: "2027-03-26", nome: "Sexta-feira Santa" },
      { data: "2027-04-21", nome: "Tiradentes" },
    ]);
  });
  it("responde só com leitura, sem cartão nem banco", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "feriados", data: "2026-12-31", ate: "2027-12-31", limite: 1 }, texto: "próximo feriado", acoes, hoje: "2026-12-31", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toMatch(/sexta, 01\/01\/2027 — Ano Novo \(amanhã\)/);
    expect(r?.sugestoes[0]).toBe("Agenda de 01/01");
    expect(acoes).toHaveLength(0);
  });
  it("'pacientes que mais faltam' lista as faltas, sem cartão de marcar falta", () => {
    expect(interpretar("Pacientes que mais faltam")).toEqual({ tipo: "faltas", data: "2026-11-13", ate: "2026-12-12" });
    expect(interpretar("Alunos que mais faltaram")).toMatchObject({ tipo: "faltas" });
  });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Feriado dia 1")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-01" });
    expect(interpretar("Agenda do próximo dia útil")).toMatchObject({ tipo: "agenda" });
    expect(interpretar("Marcar falta da Ana")).toMatchObject({ tipo: "status", status: "faltou", nome: "ana" });
  });
});

describe("Respira: despesas vencendo e quem não tem evolução (vistoria 31/12 19h)", () => {
  it.each(["Despesas vencendo", "Despesas atrasadas", "Contas a vencer", "Boletos a pagar", "Boletos vencendo", "Quais as despesas vencendo essa semana?", "Faturas a vencer"])(
    "'%s' abre a aba Despesas", (texto) => {
      expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "despesas" });
    });
  it.each(["Quem não tem evolução?", "Quais pacientes não têm evolução?", "Quem não teve evolução hoje?"])(
    "'%s' lista as evoluções pendentes (antes buscava o paciente 'quem nao')", (texto) => {
      expect(interpretar(texto)).toMatchObject({ tipo: "evolucoes_pendentes" });
    });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Contas vencidas")).toEqual({ tipo: "fin_vencidas" });
    expect(interpretar("Mensalidades vencidas")).toEqual({ tipo: "fin_vencidas" });
    expect(interpretar("Contas a pagar")).toEqual({ tipo: "navegar", pagina: "despesas" });
    expect(interpretar("Última evolução do Joaquim")).toEqual({ tipo: "ultima_evolucao", nome: "joaquim" });
  });
});

describe("Respira: leads em aberto e resumo do mês/semana (vistoria 31/12 20h)", () => {
  it.each(["Leads em aberto", "Quantos leads em aberto?", "Leads abertos", "Leads ativos", "Negociações em aberto", "Oportunidades abertas", "Quais os leads em andamento?"])(
    "'%s' abre o CRM (antes caía em 'quem não pagou' ou 'não entendi')", (texto) => {
      expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "crm" });
    });
  it("'resumo do mês/da semana' mostra o período inteiro, como 'balanço do mês'", () => {
    expect(interpretar("Resumo do mês")).toEqual(interpretar("Balanço do mês"));
    expect(interpretar("Resumo do mês")).toMatchObject({ tipo: "agenda", data: "2026-12-01", ate: "2026-12-12" });
    expect(interpretar("Resumo da semana")).toMatchObject({ tipo: "agenda", data: "2026-12-06", ate: "2026-12-12" });
    expect(interpretar("Resumo da semana passada")).toEqual(interpretar("Balanço da semana passada"));
    expect(interpretar("Resumo do mês passado")).toMatchObject({ tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" });
  });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Resumo")).toEqual({ tipo: "resumo", data: hoje });
    expect(interpretar("Resumo de ontem")).toEqual({ tipo: "resumo", data: "2026-12-11" });
    expect(interpretar("Mensalidades em aberto")).toEqual({ tipo: "fin_nao_pagou" });
    expect(interpretar("Leads parados")).toEqual({ tipo: "crm_atrasadas" });
  });
});

describe("Respira: lista de presença e total de despesas (vistoria 31/12 21h)", () => {
  it.each(["Lista de presença", "Presenças de hoje", "Chamada de hoje", "Ver a lista de presença"])(
    "'%s' mostra a agenda de hoje (antes cartão de presença do paciente 'lista' ou 'não entendi')", (texto) => {
      expect(interpretar(texto)).toEqual({ tipo: "agenda", data: hoje, ate: hoje, profissional: null });
    });
  it("'presença de ontem' e 'lista de presença de amanhã' usam o dia dito", () => {
    expect(interpretar("Presença de ontem")).toMatchObject({ tipo: "agenda", data: "2026-12-11", ate: "2026-12-11" });
    expect(interpretar("Lista de presença de amanhã")).toMatchObject({ tipo: "agenda", data: "2026-12-13", ate: "2026-12-13" });
  });
  it.each(["Total de despesas", "Qual o total das despesas do mês?", "Valor das despesas", "Total gasto esse mês"])(
    "'%s' abre Despesas (antes 'não entendi')", (texto) => {
      expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "despesas" });
    });
  it("mantém o que já funcionava", () => {
    expect(interpretar("Marcar presença da Ana")).toMatchObject({ tipo: "status", status: "compareceu", nome: "ana" });
    expect(interpretar("Confirmar presenças de amanhã")).toEqual({ tipo: "nao_confirmados", data: "2026-12-13" });
    expect(interpretar("Despesas do mês")).toEqual({ tipo: "navegar", pagina: "despesas" });
  });
});

describe("vistoria 31/12 22h: despesas/receita por mês e horário da clínica", () => {
  const em31 = (frase: string) => entenderComando(frase, "2026-12-31", { servicos: [], profissionais: [] });
  it.each([
    ["despesas de novembro", { tipo: "navegar", pagina: "despesas", mes: "2026-11" }],
    ["Despesas do mês passado", { tipo: "navegar", pagina: "despesas", mes: "2026-11" }],
    ["gastos do mês passado", { tipo: "navegar", pagina: "despesas", mes: "2026-11" }],
    ["quanto gastei em outubro?", { tipo: "navegar", pagina: "despesas", mes: "2026-10" }],
    ["qual o total de despesas de dezembro?", { tipo: "navegar", pagina: "despesas", mes: "2026-12" }],
    ["despesas de novembro de 2025", { tipo: "navegar", pagina: "despesas", mes: "2025-11" }],
    ["receita de dezembro", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
    ["Qual foi a receita de outubro?", { tipo: "fin_recebido", data: "2026-10-01", ate: "2026-10-31" }],
    ["horário de funcionamento", { tipo: "navegar", pagina: "fisioterapeutas" }],
    ["qual o horário da clínica?", { tipo: "navegar", pagina: "fisioterapeutas" }],
    ["horários dos fisioterapeutas", { tipo: "navegar", pagina: "fisioterapeutas" }],
    ["que horas a clínica fecha?", { tipo: "navegar", pagina: "fisioterapeutas" }],
    ["expediente", { tipo: "navegar", pagina: "fisioterapeutas" }],
    // continuam iguais
    ["horário da Ana", { tipo: "consultar_paciente", nome: "ana" }],
    ["horários livres amanhã", { tipo: "livres", data: "2027-01-01" }],
    ["receita do mês", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
  ])("entende %s", (frase, esperado) => {
    expect(em31(frase)).toMatchObject(esperado);
  });

  it("despesas do mês continua abrindo sem mês fixo", () => {
    expect(em31("despesas do mês")).toEqual({ tipo: "navegar", pagina: "despesas" });
  });

  it("abre Despesas já no mês pedido", async () => {
    const x = args("", contexto(true));
    const r = await responderExtra({ ...x, i: { tipo: "navegar", pagina: "despesas", mes: "2026-11" } });
    expect(r?.texto).toBe("Abri a página Despesas (Financeiro) em novembro de 2026.");
    const link = new URL(r?.links?.[0]?.url ?? "", "https://app.example");
    expect(link.pathname).toBe("/financeiro");
    expect(Object.fromEntries(link.searchParams)).toEqual({ aba: "despesas", mes: "2026-11" });
  });
});

describe("relatórios de listas (vistoria 31/12 23h)", () => {
  const em15 = (t: string) => entenderComando(t, "2027-01-15", { servicos: [], profissionais: [] });
  it.each<[string, Partial<Intencao>]>([
    ["relatório de faltas", { tipo: "faltas", data: "2027-01-01", ate: "2027-01-15" }],
    ["relatório de faltas do mês passado", { tipo: "faltas", data: "2026-12-01", ate: "2026-12-31" }],
    ["relatório de faltas da Maria", { tipo: "faltas", nome: "maria" }],
    ["relatório de frequência da semana", { tipo: "faltas", data: "2027-01-09", ate: "2027-01-15" }],
    ["relatório de presença de ontem", { tipo: "agenda", data: "2027-01-14", ate: "2027-01-14" }],
    ["relatório de cancelamentos", { tipo: "cancelados", data: "2027-01-01", ate: "2027-01-15" }],
    ["me mostra o relatório de aniversariantes", { tipo: "aniversariantes", data: "2027-01-01", ate: "2027-01-31" }],
    ["relatório de pacientes inativos", { tipo: "inativos" }],
    ["relatório de pacientes novos", { tipo: "pacientes_novos", data: "2027-01-01", ate: "2027-01-15" }],
    // continuam iguais
    ["relatório da Maria", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "maria" }],
    ["relatório de alta do Joaquim", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "joaquim" }],
    ["relatório financeiro", { tipo: "navegar", pagina: "relatorio financeiro" }],
  ])("entende %s", (frase, esperado) => {
    expect(em15(frase)).toMatchObject(esperado);
  });
});

describe("agenda por serviço e dia (vistoria 01/01 0h)", () => {
  const em1 = (t: string, servicos: string[] = []) => entenderComando(t, "2027-01-01", { servicos, profissionais: [] });
  it.each<[string, Partial<Intencao>]>([
    ["aulas de pilates amanhã", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-02" }],
    ["pilates amanhã", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-02" }],
    ["sessões de fisioterapia hoje", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-01" }],
    ["turma de pilates de segunda", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-04" }],
    ["fisio dia 5", { tipo: "agenda", data: "2027-01-05", ate: "2027-01-05" }],
    // continuam iguais
    ["vagas de pilates amanhã", { tipo: "livres", data: "2027-01-02" }],
    ["agendar pilates amanhã", { tipo: "agendar", data: "2027-01-02" }],
    ["aulas de amanhã", { tipo: "agenda", data: "2027-01-02" }],
  ])("entende %s", (frase, esperado) => {
    expect(em1(frase)).toMatchObject(esperado);
  });
  it("filtra pelo serviço cadastrado na clínica", () => {
    expect(em1("aulas de pilates amanhã", ["Pilates", "Fisioterapia"])).toMatchObject({ tipo: "agenda", servico: "Pilates" });
    expect(em1("fisio hoje", ["Pilates", "Fisioterapia"])).toMatchObject({ tipo: "agenda", servico: "Fisioterapia" });
    expect(em1("pilates amanhã")).not.toHaveProperty("servico");
    expect(em1("avaliação de hoje", ["Avaliação"]).tipo).toBe("ajuda");
    expect(em1("sessões de avaliação amanhã", ["Avaliação"])).toMatchObject({ tipo: "agenda", servico: "Avaliação" });
    expect(em1("sessões de drenagem amanhã", ["Drenagem"])).toMatchObject({ tipo: "agenda", data: "2027-01-02", servico: "Drenagem" });
    expect(em1("sessões de drenagem amanhã")).not.toMatchObject({ tipo: "agenda" });
  });
});

describe("sessões realizadas e previsão de receita (vistoria 01/01 1h)", () => {
  const em1 = (t: string) => entenderComando(t, "2027-01-01", { servicos: [], profissionais: [] });
  it.each<[string, Partial<Intencao>]>([
    ["sessões concluídas hoje", { tipo: "agenda", data: "2027-01-01", ate: "2027-01-01" }],
    ["sessões feitas ontem", { tipo: "agenda", data: "2026-12-31", ate: "2026-12-31" }],
    ["sessões realizadas essa semana", { tipo: "agenda", data: "2027-01-01" }],
    ["atendimentos finalizados de ontem", { tipo: "agenda", data: "2026-12-31" }],
    ["previsão de receita", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["qual a previsão de faturamento do mês", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["minha previsão de caixa", { tipo: "navegar", pagina: "relatorio financeiro" }],
    // continuam iguais
    ["faturamento do mês", { tipo: "fin_recebido", data: "2027-01-01", ate: "2027-01-31" }],
    ["ticket médio", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["sessões da semana", { tipo: "agenda", data: "2027-01-01" }],
  ])("entende %s", (frase, esperado) => {
    expect(em1(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 2h: pacientes sem telefone e status do lead", () => {
  it.each([
    ["Pacientes sem telefone", { tipo: "sem_telefone" }],
    ["quem não tem telefone?", { tipo: "sem_telefone" }],
    ["quem não tem telefone cadastrado", { tipo: "sem_telefone" }],
    ["alunos sem whatsapp", { tipo: "sem_telefone" }],
    ["quais pacientes não tem celular", { tipo: "sem_telefone" }],
    ["mudar status do lead João para agendado", { tipo: "mover_lead", nome: "joao", etapa: "agendado" }],
    ["trocar a etapa da lead Ana pra perdido", { tipo: "mover_lead", nome: "ana", etapa: "perdido" }],
    // continuam iguais
    ["telefone da Maria", { tipo: "telefone", nome: "maria" }],
    ["Atualizar telefone de Maria Silva", { tipo: "atualizar_telefone", nome: "maria silva", telefone: null }],
    ["passa o lead Ana para agendado", { tipo: "mover_lead", nome: "ana", etapa: "agendado" }],
    ["mudar Ana pra sexta", { tipo: "remarcar", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("pacientes sem telefone só lista (sem ações)", async () => {
    const consulta = { eq: () => consulta, or: () => consulta, order: () => consulta, limit: async () => ({ data: [{ id: "p1", nome: "Ana Souza" }], count: 1, error: null }) };
    const ctx = { supabase: { from: () => ({ select: () => consulta }) }, userId: "u1" };
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx, i: { tipo: "sem_telefone" }, texto: "Pacientes sem telefone", acoes, hoje: "2027-01-01", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("sem telefone (1)");
    expect(r?.texto).toContain("Ana Souza");
    expect(r?.sugestoes).toContain("Atualizar telefone de Ana Souza");
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 01/01 3h: renovações e pacotes vencidos", () => {
  it.each<[string, Partial<Intencao>]>([
    ["quem tem pacote vencido?", { tipo: "fin_vencidas" }],
    ["quem está com a mensalidade atrasada?", { tipo: "fin_vencidas" }],
    ["quais pacientes têm plano vencido?", { tipo: "fin_vencidas" }],
    ["renovações do mês", { tipo: "navegar", pagina: "mensalidades" }],
    ["renovações pendentes", { tipo: "navegar", pagina: "mensalidades" }],
    ["quem está com pacote no fim", { tipo: "navegar", pagina: "mensalidades" }],
    ["pacotes no fim", { tipo: "navegar", pagina: "mensalidades" }],
    ["a Ana precisa renovar", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["o Joaquim tem que renovar o pacote", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    // continuam iguais
    ["quem precisa renovar?", { tipo: "navegar", pagina: "mensalidades" }],
    ["pacotes vencidos", { tipo: "fin_vencidas" }],
    ["pacote da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["quem tem sessão hoje?", { tipo: "agenda" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 4h: pix do dia e lotação", () => {
  it.each<[string, Partial<Intencao>]>([
    ["pix de hoje", { tipo: "fin_recebido", data: hoje, ate: hoje }],
    ["pix do mês", { tipo: "fin_recebido", data: "2026-12-01", rotulo: "este mês" }],
    ["pagamentos no pix", { tipo: "fin_recebido", data: hoje }],
    ["recebimentos em dinheiro de ontem", { tipo: "fin_recebido", data: "2026-12-11", rotulo: "ontem" }],
    ["pagamentos no cartão desse mês", { tipo: "fin_recebido", rotulo: "este mês" }],
    ["lotação de hoje", { tipo: "agenda", data: hoje, ate: hoje }],
    ["lotação da semana", { tipo: "agenda", data: hoje, ate: "2026-12-18" }],
    ["lotação de amanhã", { tipo: "agenda", data: "2026-12-13" }],
    // continuam iguais
    ["pix", { tipo: "ajuda" }],
    ["Ana pagou 80 no pix", { tipo: "pagamento", nome: "ana", valor: 80, forma: "pix" }],
    ["pagamentos pendentes", { tipo: "fin_nao_pagou" }],
    ["ocupação de amanhã", { tipo: "agenda", data: "2026-12-13" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 5h: adiar/antecipar sessão e serviço antes do nome no cadastro", () => {
  it.each<[string, Partial<Intencao>]>([
    ["adiar a sessão da Ana", { tipo: "remarcar", nome: "ana", data: null, hora: null }],
    ["adia a Ana pra segunda", { tipo: "remarcar", nome: "ana", data: "2026-12-14", hora: null }],
    ["antecipar a aula do Joaquim para as 8h", { tipo: "remarcar", nome: "joaquim", hora: "08:00" }],
    ["posterga o atendimento da Ana Souza para terça às 9", { tipo: "remarcar", nome: "ana souza", data: "2026-12-15", hora: "09:00" }],
    ["novo aluno de pilates Pedro", { tipo: "cadastrar_paciente", nome: "pedro" }],
    ["nova aluna de fisioterapia Ana Souza", { tipo: "cadastrar_paciente", nome: "ana souza" }],
    // continuam iguais
    ["adia a reunião", { tipo: "ajuda" }],
    ["adiar o pagamento da Ana", { tipo: "ajuda" }],
    ["quem tem aula às 8h", { tipo: "agenda", hora: "08:00" }],
    ["novo paciente Pedro Silva", { tipo: "cadastrar_paciente", nome: "pedro silva" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 6h: débitos da paciente e agenda filtrada pelo serviço", () => {
  const comServicos = (texto: string) => entenderComando(texto, hoje, { servicos: ["Pilates", "Fisioterapia"], profissionais: [] });
  it.each<[string, Partial<Intencao>]>([
    ["débitos da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["dívida do Joaquim", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["a Ana tem débito?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["o Joaquim tem alguma dívida com a clínica?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["quem tem débito?", { tipo: "fin_nao_pagou" }],
    ["quem está em débito?", { tipo: "fin_nao_pagou" }],
    // continuam iguais
    ["débitos", { tipo: "fin_nao_pagou" }],
    ["quem tem dívida?", { tipo: "fin_nao_pagou" }],
    ["cartão de débito", { tipo: "ajuda" }],
    ["Ana pagou 100 no débito", { tipo: "pagamento", nome: "ana", valor: 100, forma: "debito" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
  it.each<[string, Partial<Intencao>]>([
    ["quem tem pilates hoje?", { tipo: "agenda", data: hoje, ate: hoje, servico: "Pilates" }],
    ["quem faz fisioterapia amanhã?", { tipo: "agenda", data: "2026-12-13", servico: "Fisioterapia" }],
    ["quem vem pro pilates amanhã?", { tipo: "agenda", data: "2026-12-13", servico: "Pilates" }],
    ["agenda de pilates da semana", { tipo: "agenda", data: hoje, servico: "Pilates" }],
    // continuam iguais
    ["agenda de amanhã", { tipo: "agenda", data: "2026-12-13" }],
    ["aulas de pilates amanhã", { tipo: "agenda", data: "2026-12-13", servico: "Pilates" }],
  ])("entende %s (com serviços)", (frase, esperado) => {
    expect(comServicos(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 7h: reposição e créditos da paciente", () => {
  it.each<[string, Partial<Intencao>]>([
    ["marcar reposição da Ana amanhã às 10h", { tipo: "agendar", nome: "ana", data: "2026-12-13", hora: "10:00" }],
    ["repor a aula da Ana amanhã 8h", { tipo: "agendar", nome: "ana", data: "2026-12-13", hora: "08:00" }],
    ["quero repor a sessão do Joaquim amanhã 10h", { tipo: "agendar", nome: "joaquim", hora: "10:00" }],
    ["a Ana tem crédito?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["o Joaquim tem saldo de aulas?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["a Ana tem aula sobrando?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    // continuam iguais
    ["Ana pagou 100 no crédito", { tipo: "pagamento", nome: "ana", valor: 100, forma: "credito" }],
    ["a Ana faltou", { tipo: "status", status: "faltou", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });
});

describe("vistoria 01/01 8h: preços dos serviços", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["Carla"] });

  it.each([
    ["Quanto custa o pilates?", { tipo: "precos", servico: "Pilates" }],
    ["Preço da fisioterapia", { tipo: "precos", servico: "Fisioterapia" }],
    ["Quanto custa uma aula de pilates?", { tipo: "precos", servico: "Pilates" }],
    ["Qual o valor da sessão de pilates?", { tipo: "precos", servico: "Pilates" }],
    ["Tabela de preços", { tipo: "precos", servico: null }],
    ["Valores dos serviços", { tipo: "precos", servico: null }],
    ["Quais são os preços?", { tipo: "precos", servico: null }],
    ["Quanto custa a avaliação?", { tipo: "precos", servico: null }],
    ["Valor recebido hoje", { tipo: "fin_recebido" }],
    ["Quanto a Ana deve?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Quanto entrou hoje?", { tipo: "fin_recebido" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("não confunde o valor da sessão de uma paciente com a tabela de preços", () => {
    expect(ler("Qual o valor da sessão da Ana?").tipo).not.toBe("precos");
  });
});

describe("lerValorBR (valor do serviço em Configurações)", () => {
  it.each([
    ["", null], ["150", 150], ["150,50", 150.5], ["1.234,56", 1234.56], ["R$ 80", 80], ["150.5", 150.5], ["1.500", 1500],
  ])("lê %s", (txt, esperado) => {
    expect(lerValorBR(txt)).toBe(esperado);
  });
  it.each(["abc", "12,3,4", "-5"])("recusa %s", (txt) => {
    expect(Number.isNaN(lerValorBR(txt))).toBe(true);
  });
});

describe("vistoria 01/01 9h: presença da Ana, histórico de pagamentos/evoluções e filtros de exclusão", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["João"] });
  it.each([
    ["Presença da Ana", { tipo: "status", status: "compareceu", nome: "ana", data: null }],
    ["Presença pra Ana Souza", { tipo: "status", status: "compareceu", nome: "ana souza", data: null }],
    ["Presença do Joaquim ontem", { tipo: "status", status: "compareceu", nome: "joaquim", data: "2026-12-31" }],
    ["Último pagamento da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Qual o último pagamento da Ana?", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Histórico de pagamentos da Ana", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" }],
    ["Histórico financeiro do Joaquim", { tipo: "abrir_aba_paciente", aba: "financeiro", nome: "joaquim" }],
    ["Histórico de evoluções da Ana", { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: "ana" }],
    ["Histórico de avaliações do Joaquim", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joaquim" }],
    ["Histórico de documentos da Ana", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" }],
    ["Histórico de evoluções da semana", { tipo: "evolucoes_pendentes" }],
  ])("%s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("continua igual: presenças (plural), lista de presença, presença de hoje, histórico da Ana", () => {
    expect(ler("Presenças da Ana")).toMatchObject({ tipo: "ultima_visita", nome: "ana" });
    expect(ler("Lista de presença")).toMatchObject({ tipo: "agenda", data: "2027-01-01" });
    expect(ler("Presença de hoje")).toMatchObject({ tipo: "agenda", data: "2027-01-01" });
    expect(ler("Presença da semana").tipo).toBe("agenda");
    expect(ler("Histórico da Ana")).toMatchObject({ tipo: "abrir", nome: "ana" });
    expect(ler("Marcar presença da Ana")).toMatchObject({ tipo: "status", status: "compareceu", nome: "ana" });
  });

  it("'me lembra de ligar pra quem faltou' não procura o telefone da paciente 'quem'", () => {
    const r = ler("Me lembra de ligar pra quem faltou");
    expect(r).not.toMatchObject({ tipo: "telefone", nome: "quem" });
    expect(ler("Lembrar de ligar pra Ana amanhã")).toMatchObject({ tipo: "telefone", nome: "ana" });
  });

  it("o código da Respira não tem caracteres de controle no lugar de \\b", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/lib/respira-comandos.ts", "utf8");
    expect(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(src)).toBe(false);
  });
});

describe("vistoria 01/01 10h: pagamento da Ana 200 pix, funil do CRM, avaliação nova da Ana", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["João"] });
  it.each([
    ["Pagamento da Ana 200 pix", { tipo: "pagamento", nome: "ana", valor: 200, forma: "pix" }],
    ["Pagamento do Joaquim de 150 no cartão", { tipo: "pagamento", nome: "joaquim", valor: 150 }],
    ["Pagamento da Ana Souza 80,50 dinheiro", { tipo: "pagamento", nome: "ana souza", valor: 80.5, forma: "dinheiro" }],
    ["Funil do CRM", { tipo: "navegar", pagina: "crm" }],
    ["Leads perdidos", { tipo: "navegar", pagina: "crm" }],
    ["Leads convertidos", { tipo: "navegar", pagina: "crm" }],
    ["Quem virou paciente?", { tipo: "navegar", pagina: "crm" }],
    ["Taxa de conversão dos leads", { tipo: "navegar", pagina: "crm" }],
    ["Avaliação nova da Ana", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" }],
    ["Reavaliação do Joaquim", { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joaquim" }],
  ])("%s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("continua igual: pagamento da Ana (sem valor), registrar pagamento, leads em aberto", () => {
    expect(ler("Pagamento da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" });
    expect(ler("Registrar pagamento da Ana 100")).toMatchObject({ tipo: "pagamento", nome: "ana", valor: 100 });
    expect(ler("Leads em aberto")).toMatchObject({ tipo: "navegar", pagina: "crm" });
    expect(ler("Nova avaliação da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" });
  });
});

describe("vistoria 01/01 11h: saldo do caixa, saldo de hoje, alta da Ana", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["João"] });
  it.each([
    ["Saldo do caixa", { tipo: "fin_recebido", data: "2027-01-01", ate: "2027-01-01", rotulo: "hoje" }],
    ["Qual o saldo do caixa?", { tipo: "fin_recebido", data: "2027-01-01", ate: "2027-01-01" }],
    ["Saldo de hoje", { tipo: "fin_recebido", data: "2027-01-01", ate: "2027-01-01" }],
    ["Saldo da semana", { tipo: "fin_recebido", data: "2026-12-26", ate: "2027-01-01" }],
    ["Como ficou o saldo de ontem?", { tipo: "fin_recebido", data: "2026-12-31", ate: "2026-12-31", rotulo: "ontem" }],
    ["Alta da Ana", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" }],
    ["Dar alta pra Ana", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" }],
    ["A Ana vai ter alta", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" }],
    ["O Joaquim recebeu alta", { tipo: "abrir_aba_paciente", aba: "documentos", nome: "joaquim" }],
  ])("%s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("continua igual: saldo da Ana, saldo do mês, relatório de alta", () => {
    expect(ler("Saldo da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" });
    expect(ler("Saldo do mês")).toMatchObject({ tipo: "navegar", pagina: "relatorio financeiro" });
    expect(ler("Relatório de alta da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", aba: "documentos", nome: "ana" });
  });

  it("alta indica o modelo Relatório fisioterapêutico", () => {
    expect(tipoDocumentoPedido("Dar alta pra Ana")).toBe("Relatório fisioterapêutico");
    expect(tipoDocumentoPedido("Relatório de alta do Joaquim")).toBe("Relatório fisioterapêutico");
    expect(tipoDocumentoPedido("Atestado da Ana")).toBe("Atestado");
  });
});

describe("vistoria 01/01 12h: recebimentos de um mês, quem não marcou", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["João"] });
  it.each([
    ["Recebimentos de dezembro", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
    ["Recebimentos de 2026", { tipo: "fin_recebido", data: "2026-01-01", ate: "2026-12-31" }],
    ["Recebimentos em novembro de 2026", { tipo: "fin_recebido", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quem não marcou essa semana?", { tipo: "inativos", dias: 7 }],
    ["Quem não agendou esse mês?", { tipo: "inativos", dias: 30 }],
    ["Quem ainda não remarcou?", { tipo: "inativos", dias: 30 }],
  ])("%s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("continua igual: quem não marcou presença, quem não confirmou, quem não pagou, recebimentos de hoje", () => {
    expect(ler("Quem não marcou presença?")).toMatchObject({ tipo: "agenda", data: "2027-01-01" });
    expect(ler("Quem não confirmou amanhã?")).toMatchObject({ tipo: "nao_confirmados", data: "2027-01-02" });
    expect(ler("Quem não pagou?")).toMatchObject({ tipo: "fin_nao_pagou" });
    expect(ler("Recebimentos de hoje")).toMatchObject({ tipo: "fin_recebido", data: "2027-01-01", ate: "2027-01-01" });
    expect(ler("Quem falta agendar?")).toMatchObject({ tipo: "inativos", dias: 30 });
  });
});

describe("vistoria 01/01 13h: agenda de um intervalo, pendências e tarefas do dia", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-01", { servicos: ["Pilates", "Fisioterapia"], profissionais: ["Carla", "João"] });
  it.each([
    ["Agenda de segunda a quarta", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-06", profissional: null }],
    ["Quem vem de segunda a sexta?", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-08" }],
    ["Agenda da Carla de segunda a quarta", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-06", profissional: "Carla" }],
    ["Agenda de 04/01 a 06/01", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-06" }],
    ["Atendimentos de amanhã até quarta", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-06" }],
    ["Ver pendências", { tipo: "resumo", data: "2027-01-01" }],
    ["Tarefas de hoje", { tipo: "resumo", data: "2027-01-01" }],
    ["Minhas tarefas de amanhã", { tipo: "resumo", data: "2027-01-02" }],
  ])("%s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("continua igual: turnos, agenda de um dia, tarefas atrasadas", () => {
    expect(ler("Agenda de amanhã à tarde")).toMatchObject({ tipo: "agenda", data: "2027-01-02", ate: "2027-01-02", turno: "tarde" });
    expect(ler("Agenda de segunda à tarde")).toMatchObject({ tipo: "agenda", data: "2027-01-04", ate: "2027-01-04", turno: "tarde" });
    expect(ler("Agenda de hoje")).toMatchObject({ tipo: "agenda", data: "2027-01-01", ate: "2027-01-01" });
    expect(ler("Tarefas atrasadas")).toMatchObject({ tipo: "crm_atrasadas" });
    expect(ler("Pendências")).toMatchObject({ tipo: "resumo", data: "2027-01-01" });
  });
});

describe("agenda de avaliações e reavaliações (vistoria 01/01 14h)", () => {
  const servicos = ["Pilates", "Sessão de fisioterapia", "Reavaliação", "Avaliação fisioterapêutica"];
  const em13 = (t: string, s: string[] = servicos) => entenderComando(t, "2027-01-13", { servicos: s, profissionais: [] });
  it.each<[string, Partial<Intencao>]>([
    ["avaliações da semana", { tipo: "agenda", data: "2027-01-13", ate: "2027-01-16", servico: "Avaliação fisioterapêutica" }],
    ["avaliações de amanhã", { tipo: "agenda", data: "2027-01-14", ate: "2027-01-14", servico: "Avaliação fisioterapêutica" }],
    ["reavaliações de amanhã", { tipo: "agenda", data: "2027-01-14", servico: "Reavaliação" }],
    ["quem tem avaliação hoje?", { tipo: "agenda", data: "2027-01-13", servico: "Avaliação fisioterapêutica" }],
    ["tem avaliação amanhã?", { tipo: "agenda", data: "2027-01-14", servico: "Avaliação fisioterapêutica" }],
    ["vai ter reavaliação hoje?", { tipo: "agenda", data: "2027-01-13", servico: "Reavaliação" }],
    ["tem alguma avaliação marcada pra sexta?", { tipo: "agenda", data: "2027-01-15", servico: "Avaliação fisioterapêutica" }],
    ["tem pilates amanhã?", { tipo: "agenda", data: "2027-01-14", servico: "Pilates" }],
    ["pilates pra sexta", { tipo: "agenda", data: "2027-01-15", servico: "Pilates" }],
  ])("entende %s", (frase, esperado) => {
    expect(em13(frase)).toMatchObject(esperado);
  });
  it("mantém o que já existia", () => {
    expect(em13("avaliação de hoje").tipo).toBe("ajuda");
    expect(em13("fazer avaliação da Ana")).toMatchObject({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" });
    expect(em13("tem vaga amanhã?")).toMatchObject({ tipo: "livres", data: "2027-01-14" });
    expect(em13("tem alguém amanhã?")).toMatchObject({ tipo: "agenda", data: "2027-01-14" });
    // sem serviço de avaliação cadastrado, não inventa filtro
    expect(em13("avaliações da semana", ["Pilates"])).not.toHaveProperty("servico");
  });
});

describe("Respira: pacientes com pacote acabando ou vencido (vistoria 01/01 16h)", () => {
  it.each(["Pacientes com pacote acabando", "Alunos com plano vencendo essa semana", "Pacientes que estão com o pacote terminando", "Quais alunas com mensalidade vencendo?"])(
    "%s abre a aba Mensalidades",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "navegar", pagina: "mensalidades" });
    },
  );
  it.each(["Pacientes com pacote vencido", "Alunas que estão com o plano vencido", "Alunos com mensalidade atrasada"])(
    "%s lista as mensalidades vencidas",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "fin_vencidas" });
    },
  );
  it("mantém o que já existia", () => {
    expect(interpretar("Quem tem pacote vencido?")).toEqual({ tipo: "fin_vencidas" });
    expect(interpretar("Pacotes vencendo")).toEqual({ tipo: "navegar", pagina: "mensalidades" });
  });
});

describe("Respira: quem está sem agendar (vistoria 01/01 17h)", () => {
  it.each(["Quem está sem agendar?", "Quem tá sem marcar horário?", "Pacientes que estão sem agendar", "Quem não agendou mais?", "Quais pacientes não voltaram mais?", "Alunos sem aula marcada"])(
    "%s lista os pacientes parados (antes abria AGENDAR)",
    (frase) => {
      expect(interpretar(frase)).toEqual({ tipo: "inativos", dias: 30 });
    },
  );
  it("agendar de verdade continua abrindo o cartão", () => {
    expect(interpretar("Agendar Maria amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "maria", hora: "10:00" });
    expect(interpretar("Quem está sem pagar?")).toEqual({ tipo: "fin_nao_pagou" });
  });
});

describe("vistoria 01/01 18h: horário de pico e quantas avaliações", () => {
  const ctx = { servicos: ["Pilates", "Fisioterapia", "Avaliação"], profissionais: ["Ana", "Bruno"] };
  const h = "2027-01-04";
  it.each([
    ["horário de pico", { tipo: "agenda", data: "2026-12-06", ate: h, profissional: null, pico: true }],
    ["qual o horário mais cheio?", { tipo: "agenda", data: "2026-12-06", ate: h, pico: true }],
    ["qual o dia mais movimentado?", { tipo: "agenda", pico: true }],
    ["qual dia mais cheio da semana?", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-09", pico: true }],
    ["horário de pico do mês", { tipo: "agenda", data: "2027-01-01", ate: h, pico: true }],
    ["horário de pico da Ana", { tipo: "agenda", profissional: "Ana", pico: true }],
    ["quantas avaliações essa semana?", { tipo: "agenda", data: "2027-01-04", ate: "2027-01-09", servico: "Avaliação" }],
    ["quantas avaliações tem hoje?", { tipo: "agenda", data: h, ate: h, servico: "Avaliação" }],
    ["quantas aulas de pilates amanhã?", { tipo: "agenda", data: "2027-01-05", servico: "Pilates" }],
    ["quantos atendimentos hoje?", { tipo: "agenda", data: h, ate: h, profissional: null }],
  ])("%s", (frase, esperado) => {
    expect(entenderComando(frase, h, ctx)).toMatchObject(esperado as Partial<Intencao>);
  });
  it("quantos atendimentos hoje não ganha filtro de serviço nem pico", () => {
    const r = entenderComando("quantos atendimentos hoje?", h, ctx) as Record<string, unknown>;
    expect(r.servico).toBeUndefined();
    expect(r.pico).toBeUndefined();
  });
  it("resumoPico mostra os dias e horários mais cheios, sem cancelados", () => {
    const l = [
      { dia: "segunda-feira", hora: "08:00–09:00", status: "compareceu" },
      { dia: "segunda-feira", hora: "08:00–09:00", status: "agendado" },
      { dia: "terça-feira", hora: "18:00–19:00", status: "confirmado" },
      { dia: "terça-feira", hora: "18:00–19:00", status: "cancelado" },
    ];
    expect(resumoPico(l, "de 01/12 a 30/12")).toBe("Movimento de 01/12 a 30/12: 3 atendimentos.\nDias mais cheios: 🔝 segunda (2) · terça (1)\nHorários mais cheios: 🔝 08h (2) · 18h (1)");
    expect(resumoPico([], "hoje")).toBe("Nenhum atendimento hoje para calcular o horário de pico.");
  });
});

describe("vistoria 01/01 19h: agenda cheia, confirmar todo mundo e horários vagos da semana", () => {
  const h = "2027-01-04";
  const ctx = { servicos: ["Pilates", "Fisioterapia", "Avaliação"], profissionais: ["Ana", "Bruna"] };
  it.each([
    ["amanhã tá cheio?", { tipo: "livres", data: "2027-01-05" }],
    ["semana que vem tá cheia?", { tipo: "livres", data: "2027-01-11" }],
    ["sexta à tarde tá tranquila?", { tipo: "livres", data: "2027-01-08", turno: "tarde" }],
    ["hoje está lotado", { tipo: "livres", data: h }],
    ["a agenda tá cheia amanhã?", { tipo: "livres", data: "2027-01-05" }],
    ["confirma todo mundo de amanhã", { tipo: "nao_confirmados", data: "2027-01-05" }],
    ["confirmar todo mundo", { tipo: "nao_confirmados", data: "2027-01-05" }],
    ["confirma a galera de hoje", { tipo: "nao_confirmados", data: h }],
    ["confirma a Maria amanhã", { tipo: "status", status: "confirmado", nome: "maria", data: "2027-01-05" }],
    ["quantos horários vagos essa semana", { tipo: "livres", data: h }],
    ["quantos horários livres essa semana", { tipo: "livres", data: h }],
    ["quantas sessões faltam pra Maria", { tipo: "consultar_paciente", nome: "maria" }],
    ["último atendimento de hoje", { tipo: "agenda", data: h, ate: h }],
    ["que horas é o último atendimento amanhã", { tipo: "agenda", data: "2027-01-05", ate: "2027-01-05" }],
    ["última sessão da Maria", { tipo: "ultima_visita", nome: "maria" }],
  ])("%s", (frase, esperado) => {
    expect(entenderComando(frase, h, ctx)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 01/01 20h: parabéns do dia, sessões acabando e último cadastro", () => {
  const h = "2027-01-04";
  const ctx = { servicos: ["Pilates", "Fisioterapia", "Avaliação"], profissionais: ["Ana", "Bruna"] };
  it.each([
    ["manda parabéns", { tipo: "aniversariantes", data: h, ate: h }],
    ["pra quem eu mando parabéns hoje?", { tipo: "aniversariantes", data: h, ate: h }],
    ["quem eu tenho que dar parabéns amanhã", { tipo: "aniversariantes", data: "2027-01-05", ate: "2027-01-05" }],
    ["parabéns essa semana", { tipo: "aniversariantes", data: h, ate: "2027-01-10" }],
    ["manda parabéns pra Maria", { tipo: "mensagem", nome: "maria" }],
    ["quem tem sessões acabando", { tipo: "navegar", pagina: "mensalidades" }],
    ["quem está com poucas aulas?", { tipo: "navegar", pagina: "mensalidades" }],
    ["sessões acabando", { tipo: "navegar", pagina: "mensalidades" }],
    ["quem tem sessão amanhã", { tipo: "agenda", data: "2027-01-05" }],
    ["último paciente cadastrado", { tipo: "pacientes_novos" }],
    ["quem foi o último cadastro?", { tipo: "pacientes_novos" }],
    ["último paciente de hoje", { tipo: "agenda", data: h, ate: h }],
  ])("%s", (frase, esperado) => {
    expect(entenderComando(frase, h, ctx)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 01/01 21h: serviços pelo plural/palavra própria e pedidos de orçamento no CRM", () => {
  const h = "2027-01-04";
  const ctx = { servicos: ["Reavaliação", "Acupuntura", "Reabilitação Vestibular", "Consulta Reabilitação Vestibular", "Avaliação fisioterapêutica", "Sessão de fisioterapia", "Pilates"], profissionais: ["Ana", "Bruna"] };
  it.each([
    ["quantas acupunturas essa semana", { tipo: "agenda", data: h, ate: "2027-01-09", servico: "Acupuntura" }],
    ["acupunturas da semana", { tipo: "agenda", data: h, ate: "2027-01-09", servico: "Acupuntura" }],
    ["vestibular amanhã", { tipo: "agenda", data: "2027-01-05", servico: "Reabilitação Vestibular" }],
    ["pilates amanhã", { tipo: "agenda", data: "2027-01-05", servico: "Pilates" }],
    ["sessões amanhã", { tipo: "agenda", data: "2027-01-05", ate: "2027-01-05" }],
    ["quem pediu orçamento?", { tipo: "navegar", pagina: "crm" }],
    ["quem perguntou o valor?", { tipo: "navegar", pagina: "crm" }],
    ["orçamentos pendentes", { tipo: "navegar", pagina: "crm" }],
    ["quem quer começar pilates?", { tipo: "navegar", pagina: "crm" }],
    ["quem pediu orçamento essa semana?", { tipo: "crm_novos" }],
    ["quem pediu horário?", { tipo: "pedidos" }],
    ["quanto custa o pilates?", { tipo: "precos", servico: "Pilates" }],
  ])("%s", (frase, esperado) => {
    expect(entenderComando(frase, h, ctx)).toMatchObject(esperado as Partial<Intencao>);
  });
});

describe("vistoria 01/01 22h: preço de serviço com nome genérico e horários por profissional/serviço", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-04", { servicos: ["Pilates", "Avaliação"], profissionais: ["Ana", "Carla"] });

  it.each([
    ["Quanto custa a avaliação?", { tipo: "precos", servico: "Avaliação" }],
    ["Qual o valor da avaliação", { tipo: "precos", servico: "Avaliação" }],
    ["Quanto custa a sessão?", { tipo: "precos", servico: null }],
    ["quais horários tem a Ana na sexta?", { tipo: "livres", data: "2027-01-08", profissional: "Ana", servico: null }],
    ["que horários a Carla tem amanhã à tarde?", { tipo: "livres", data: "2027-01-05", profissional: "Carla", turno: "tarde" }],
    ["quais horários tem pilates quinta?", { tipo: "livres", data: "2027-01-07", profissional: null, servico: "Pilates" }],
    ["quais horários a Ana tem marcados sexta?", { tipo: "agenda", profissional: "Ana" }],
    ["quais horários tem na sexta?", { tipo: "livres", data: "2027-01-08", profissional: null }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("sem dia nem turno, 'quais horários tem a Ana?' não vira horários livres", () => {
    expect(ler("Quais horários tem a Ana?").tipo).not.toBe("livres");
  });
});

describe("vistoria 01/01 23h: cadastrar lead, lista de serviços, minhas tarefas e adicionar na agenda", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-04", { servicos: ["Pilates", "Avaliação"], profissionais: ["Ana", "Carla"] });

  it.each([
    ["cadastrar lead", { tipo: "navegar", pagina: "novo lead" }],
    ["criar um novo lead", { tipo: "navegar", pagina: "novo lead" }],
    ["adicionar contato no CRM", { tipo: "navegar", pagina: "novo lead" }],
    ["cadastrar lead Maria 31999998888", { tipo: "navegar", pagina: "novo lead" }],
    ["novo lead Maria 31 99999-8888", { tipo: "navegar", pagina: "novo lead" }],
    ["novo lead", { tipo: "crm_novos" }],
    ["novo lead essa semana", { tipo: "crm_novos" }],
    ["cadastrar paciente Maria", { tipo: "cadastrar_paciente", nome: "maria" }],
    ["quais serviços?", { tipo: "precos", servico: null }],
    ["serviços da clínica", { tipo: "precos", servico: null }],
    ["que serviços vocês oferecem?", { tipo: "precos", servico: null }],
    ["minhas tarefas", { tipo: "resumo" }],
    ["adiciona a Maria na agenda amanhã 9h", { tipo: "agendar", nome: "maria", data: "2027-01-05", hora: "09:00" }],
    ["adicione o João Silva na agenda sexta às 10", { tipo: "agendar", nome: "joao silva", data: "2027-01-08", hora: "10:00" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });

  it("'adiciona uma despesa' não vira agendamento", () => {
    expect(ler("adiciona uma despesa de 50 reais").tipo).not.toBe("agendar");
  });

  it("o link de Novo lead abre o CRM com o formulário aberto e não grava nada", async () => {
    const x = args("cadastrar lead");
    const r = await responderExtra({ ...x, i: { tipo: "navegar", pagina: "novo lead" } });
    expect(r?.links?.[0]?.url).toBe("/crm?novo=1");
    expect(r?.texto).toMatch(/Novo lead/);
    expect(x.ctx.supabase.from).not.toHaveBeenCalled();
  });
});

describe("vistoria 02/01 00h: feriados da semana, datas pelo nome e 'vou viajar'", () => {
  const h = "2027-01-02";
  const ctxF = { servicos: ["Pilates"], profissionais: ["Ana", "Carla"] };
  const em = (t: string) => entenderComando(t, h, ctxF);
  it("'tem feriado semana que vem?' lista os feriados da semana (antes o aviso de bloquear a agenda)", () => {
    expect(em("Tem feriado semana que vem?")).toEqual({ tipo: "feriados", data: "2027-01-04", ate: "2027-01-10" });
    expect(em("Tem feriado na próxima semana?")).toEqual({ tipo: "feriados", data: "2027-01-04", ate: "2027-01-10" });
    expect(em("Feriados dessa semana")).toMatchObject({ tipo: "feriados", data: h });
  });
  it.each([
    ["Quando é o carnaval?", "2027-02-09", "Carnaval (terça-feira)"],
    ["Que dia cai a Páscoa?", "2027-03-28", "Páscoa"],
    ["Carnaval é quando?", "2027-02-09", "Carnaval (terça-feira)"],
    ["Quando vai ser o Natal", "2027-12-25", "Natal"],
  ])("'%s' diz a data", (texto, data, nome) => {
    expect(em(texto)).toEqual({ tipo: "feriados", data, ate: data, nome });
  });
  it("'vou viajar dia 15' e 'vou estar fora sexta' dão o aviso de organizar a agenda", () => {
    expect(em("Vou viajar dia 15")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-15" });
    expect(em("Vou estar fora sexta")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-08" });
  });
  it("mantém o que já funcionava", () => {
    expect(em("Vai ter feriado sexta")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-08" });
    expect(em("Agenda do carnaval")).toMatchObject({ tipo: "agenda", data: "2027-02-09" });
    expect(em("Quando a Maria vem")).toMatchObject({ tipo: "consultar_paciente", nome: "maria" });
  });
  it("responde a data pelo nome e, sem feriado no período, já diz o próximo", async () => {
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "feriados", data: "2027-02-09", ate: "2027-02-09", nome: "Carnaval (terça-feira)" }, texto: "", acoes: [], hoje: h, servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toMatch(/terça, 09\/02\/2027/);
    expect(r?.texto).toMatch(/Não é feriado nacional/);
    const v = await responderExtra({ ctx: {} as never, i: { tipo: "feriados", data: "2027-01-04", ate: "2027-01-10" }, texto: "", acoes: [], hoje: h, servicos: [], profissionais: [], meuProf: null } as never);
    expect(v?.texto).toMatch(/O próximo é Sexta-feira Santa/);
  });
});

describe("vistoria 02/01 01h: 'tem alguém agendado agora/às 10h?' e leads de um dia", () => {
  const h = "2027-01-02";
  const ctxF = { servicos: ["Pilates"], profissionais: ["Ana", "Carla"] };
  const em = (t: string) => entenderComando(t, h, ctxF);
  it.each(["Tem alguém agendado agora?", "Alguém marcado agora?"])("'%s' mostra quem está agora (antes agendava 'alguem agora')", (t) => {
    expect(em(t)).toEqual({ tipo: "agenda", data: h, ate: h, profissional: null, proximo: true });
  });
  it("com hora, dia e profissional vira consulta da agenda, não cartão de agendar", () => {
    expect(em("Tem algum paciente marcado amanhã às 10h?")).toEqual({ tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: null, hora: "10:00" });
    expect(em("Tem paciente marcado às 15h")).toEqual({ tipo: "agenda", data: h, ate: h, profissional: null, hora: "15:00" });
    expect(em("Tem alguém agendado com a Ana amanhã")).toEqual({ tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: "Ana" });
    expect(em("Agendado amanhã?")).toEqual({ tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: null });
  });
  it.each([
    ["Leads de ontem", "2027-01-01"],
    ["Contatos de anteontem", "2026-12-31"],
    ["Leads de segunda", "2026-12-28"],
    ["Os leads do dia 30", "2026-12-30"],
  ])("'%s' lista os leads daquele dia", (t, data) => {
    expect(em(t)).toEqual({ tipo: "crm_novos", data });
  });
  it("mantém o que já funcionava", () => {
    expect(em("Agendar Maria amanhã 10h")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2027-01-03", hora: "10:00" });
    expect(em("Agendar alguem amanhã")).toMatchObject({ tipo: "agendar", nome: "alguem" });
    expect(em("Tem alguém amanhã?")).toEqual({ tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: null });
    expect(em("Leads da semana")).toEqual({ tipo: "crm_novos", data: "2026-12-27", ate: "2027-01-02" });
    expect(em("Mover o lead Ana para agendado")).toEqual({ tipo: "mover_lead", nome: "ana", etapa: "agendado" });
  });
});

describe("Respira — vistoria 02/01 02h: 'pix da Ana 150' e 'quanto a Ana já pagou'", () => {
  const ctx = { servicos: ["Pilates", "Fisioterapia"], profissionais: ["Ana", "Carla"] };
  const em = (t: string) => entenderComando(t, "2027-01-02", ctx);
  it.each([
    ["Pix da Ana 150", "ana", 150, "pix"],
    ["Pix de 150 da Ana", "ana", 150, "pix"],
    ["Um pix de 80 reais do João", "joao", 80, "pix"],
    ["Dinheiro do Joaquim 80", "joaquim", 80, "dinheiro"],
    ["O pix da Ana Paula 120,50", "ana paula", 120.5, "pix"],
  ])("'%s' abre o cartão de registrar pagamento", (t, nome, valor, forma) => {
    expect(em(t)).toEqual({ tipo: "pagamento", nome, valor, forma });
  });
  it.each([
    ["Quanto a Ana já pagou?", "ana"],
    ["Quanto o Joaquim pagou até agora?", "joaquim"],
  ])("'%s' abre a aba Financeiro com o nome certo", (t, nome) => {
    expect(em(t)).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome });
  });
  it("mantém o que já funcionava", () => {
    expect(em("Maria pagou 150 no pix")).toEqual({ tipo: "pagamento", nome: "maria", valor: 150, forma: "pix" });
    expect(em("Quanto a Maria deve")).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome: "maria" });
    expect(em("Quanto entrou hoje")).toMatchObject({ tipo: "fin_recebido", data: "2027-01-02" });
    expect(em("Pix da Maria")).not.toMatchObject({ tipo: "pagamento" });
  });
});

describe("vistoria 02/01 03h: sessões com o nome antes, leads parados e quem cobrar", () => {
  const em = (texto: string) => entenderComando(texto, "2027-01-02", { servicos: ["Pilates"], profissionais: ["Carla"] });
  it("nome antes de \"quantas sessões\" consulta o paciente (antes mostrava a agenda de hoje)", () => {
    expect(em("A Ana tem quantas sessões?")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
    expect(em("O Joaquim ainda tem quantas aulas marcadas?")).toEqual({ tipo: "consultar_paciente", nome: "joaquim" });
    expect(em("A paciente Maria Souza tem quantas sessões restantes")).toEqual({ tipo: "consultar_paciente", nome: "maria souza" });
    expect(em("A Carla tem quantas sessões hoje")).toMatchObject({ tipo: "agenda", profissional: "Carla" });
    expect(em("Quantas sessões a Ana tem?")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
  });
  it("leads parados e quem chamar no CRM abrem as ações atrasadas", () => {
    expect(em("Quais leads estão parados?")).toEqual({ tipo: "crm_atrasadas" });
    expect(em("Tem algum lead parado?")).toEqual({ tipo: "crm_atrasadas" });
    expect(em("Quem eu preciso chamar no CRM?")).toEqual({ tipo: "crm_atrasadas" });
    expect(em("Quem preciso chamar de volta")).toEqual({ tipo: "crm_atrasadas" });
    expect(em("Quem preciso ligar?")).toEqual({ tipo: "crm_atrasadas" });
  });
  it("quem cobrar mostra quem está devendo (só leitura)", () => {
    expect(em("Quem tenho que cobrar?")).toEqual({ tipo: "fin_nao_pagou" });
    expect(em("Tem alguém pra cobrar?")).toEqual({ tipo: "fin_nao_pagou" });
    expect(em("Quem está devendo?")).toEqual({ tipo: "fin_nao_pagou" });
  });
});

describe("vistoria 02/01 04h: chegou lead, chegou alguém e quantos pacientes tem", () => {
  const em = (texto: string) => entenderComando(texto, "2027-01-02", { servicos: ["Pilates"], profissionais: ["Carla"] });
  it("\"chegou lead?\" e \"entrou lead?\" listam os leads de hoje (antes cartão de presença sem nome / não entendi)", () => {
    expect(em("Chegou lead?")).toEqual({ tipo: "crm_novos", data: "2027-01-02" });
    expect(em("Entrou lead?")).toEqual({ tipo: "crm_novos", data: "2027-01-02" });
    expect(em("Apareceu algum lead?")).toEqual({ tipo: "crm_novos", data: "2027-01-02" });
    expect(em("Mover lead Ana para perdido")).toMatchObject({ tipo: "mover_lead", nome: "ana" });
  });
  it("\"chegou alguém?\" mostra a agenda de hoje; com nome segue marcando presença", () => {
    for (const f of ["Chegou alguém?", "Já chegou?", "Alguém já chegou?", "Chegou algum paciente?"]) {
      expect(em(f)).toEqual({ tipo: "agenda", data: "2027-01-02", ate: "2027-01-02", profissional: null });
    }
    expect(em("Ana chegou")).toEqual({ tipo: "status", status: "compareceu", nome: "ana", data: null });
  });
  it("\"quantos pacientes tem?\" conta os ativos; com dia segue sendo a agenda", () => {
    expect(em("Quantos pacientes tem?")).toEqual({ tipo: "pacientes_ativos" });
    expect(em("Quantos alunos a gente atende?")).toEqual({ tipo: "pacientes_ativos" });
    expect(em("Quantos pacientes eu atendo?")).toEqual({ tipo: "pacientes_ativos" });
    expect(em("Quantos pacientes tem hoje?")).toMatchObject({ tipo: "agenda", data: "2027-01-02" });
    expect(em("Quantos pacientes atendi hoje?")).toMatchObject({ tipo: "agenda", data: "2027-01-02" });
  });
});

describe("vistoria 02/01 06h: ausência de profissional e \"a Ana fez avaliação?\"", () => {
  const em = (texto: string) => entenderComando(texto, "2027-01-02", { servicos: ["Pilates"], profissionais: ["Juliana", "Carla"] });
  it("\"a Juliana vai faltar amanhã\" com profissional cadastrada vira ausência dela (antes desmarcava a paciente \"juliana\")", () => {
    expect(em("A Juliana vai faltar amanhã")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-03", profissional: "Juliana" });
    expect(em("A Carla não vem sexta")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-08", profissional: "Carla" });
    expect(em("A fisio Juliana está doente hoje")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-02", profissional: "Juliana" });
    expect(em("A Carla pegou atestado")).toEqual({ tipo: "bloquear_agenda", profissional: "Carla" });
    // paciente (nome que não é de profissional) continua no cartão de desmarcar
    expect(em("A Ana vai faltar amanhã")).toEqual({ tipo: "cancelar", nome: "ana", data: "2027-01-03" });
    expect(em("A Ana não vem hoje")).toEqual({ tipo: "cancelar", nome: "ana", data: "2027-01-02" });
  });
  it("resposta da ausência oferece a agenda da profissional no dia e não grava nada", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "bloquear_agenda", data: "2027-01-03", profissional: "Juliana" }, texto: "a Juliana vai faltar amanhã", acoes, hoje: "2027-01-02", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("Juliana não vai atender em 03/01");
    expect(r?.texto).toContain("desmarcar Juliana 03/01");
    expect(r?.sugestoes?.[0]).toBe("Agenda de Juliana de 03/01");
    expect(em("Agenda de Juliana de 03/01")).toEqual({ tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: "Juliana" });
    expect(acoes).toHaveLength(0);
  });
  it("\"a Ana já fez avaliação?\" abre as avaliações da paciente (antes \"não entendi\")", () => {
    expect(em("A Ana já fez avaliação?")).toEqual({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" });
    expect(em("A Ana tem avaliação?")).toEqual({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "ana" });
    expect(em("O Joaquim fez a avaliação?")).toEqual({ tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: "joaquim" });
    expect(em("Quem já fez avaliação?")).not.toMatchObject({ tipo: "abrir_aba_paciente" });
  });
});

describe("vistoria 02/01 07h", () => {
  const em = (texto: string) => entenderComando(texto, "2027-01-02", { servicos: [], profissionais: ["Juliana"] });
  it("\"quem some faz tempo?\" e \"quem abandonou?\" listam os pacientes parados (antes \"não entendi\")", () => {
    expect(em("Quem some faz tempo?")).toEqual({ tipo: "inativos", dias: 30 });
    expect(em("Quem abandonou?")).toEqual({ tipo: "inativos", dias: 30 });
    expect(em("Pacientes que abandonaram o tratamento")).toEqual({ tipo: "inativos", dias: 30 });
    expect(em("Quem some há 2 meses?")).toEqual({ tipo: "inativos", dias: 60 });
    expect(em("Pacientes parados há mais de 15 dias")).toEqual({ tipo: "inativos", dias: 15 });
  });
  it("\"o que está atrasado no financeiro?\" lista as mensalidades vencidas", () => {
    expect(em("O que está atrasado no financeiro?")).toEqual({ tipo: "fin_vencidas" });
    expect(em("O que tem atrasado no financeiro?")).toEqual({ tipo: "fin_vencidas" });
    expect(em("Atrasados do financeiro")).toEqual({ tipo: "fin_vencidas" });
    expect(em("Financeiro")).toEqual({ tipo: "navegar", pagina: "financeiro" });
  });
  it("\"o que você faz?\" e \"o que posso te pedir?\" mostram o catálogo", () => {
    expect(em("O que você faz?")).toEqual({ tipo: "catalogo" });
    expect(em("O que posso te pedir?")).toEqual({ tipo: "catalogo" });
    expect(em("O que dá pra pedir?")).toEqual({ tipo: "catalogo" });
  });
  const ctxInativos = (pacs: unknown[], ags: unknown[]) => {
    const cadeia = (data: unknown[]) => { const c: Record<string, unknown> = {}; for (const k of ["select", "eq", "neq", "gte", "order"]) c[k] = () => c; c.limit = async () => ({ data, error: null }); return c; };
    return { supabase: { from: (tab: string) => cadeia(tab === "pacientes" ? pacs : ags) }, userId: "u1" };
  };
  it("lista de parados vazia oferece um período menor, sem gravar nada", async () => {
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: ctxInativos([], []), i: { tipo: "inativos", dias: 30 }, texto: "quem sumiu?", acoes, hoje: "2027-01-02", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("Nenhum paciente parado há mais de 30 dias");
    expect(r?.sugestoes).toEqual(["Pacientes parados há mais de 15 dias"]);
    expect(acoes).toHaveLength(0);
  });
  it("lista de parados longa oferece só os parados há mais tempo", async () => {
    const pacs = Array.from({ length: 25 }, (_, k) => ({ id: `p${k}`, nome: `Paciente ${k}`, telefone_e164: null }));
    const ags = pacs.map((p, k) => ({ paciente_id: p.id, inicio: `2026-10-${String(1 + k).padStart(2, "0")}T13:00:00Z`, status: "compareceu" }));
    const acoes: AcaoRespira[] = [];
    const r = await responderExtra({ ctx: ctxInativos(pacs, ags), i: { tipo: "inativos", dias: 30 }, texto: "quem sumiu?", acoes, hoje: "2027-01-02", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toContain("(25)");
    expect(r?.sugestoes?.at(-1)).toBe("Pacientes parados há mais de 60 dias");
    expect(em("Pacientes parados há mais de 60 dias")).toEqual({ tipo: "inativos", dias: 60 });
    expect(acoes).toHaveLength(0);
  });
});

describe("vistoria 02/01 08h", () => {
  it.each([
    ["Quanto a gente recebeu essa semana?", { tipo: "fin_recebido", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quanto nós recebemos hoje", { tipo: "fin_recebido", data: "2026-12-12", rotulo: "hoje" }],
    ["Quanto já entrou hoje?", { tipo: "fin_recebido", data: "2026-12-12", rotulo: "hoje" }],
    ["Quanto a clínica recebeu ontem?", { tipo: "fin_recebido", data: "2026-12-11", rotulo: "ontem" }],
    ["Quanto a gente já recebeu esse mês?", { tipo: "fin_recebido", data: "2026-12-01", ate: "2026-12-31" }],
    ["Recebi da Ana 150", { tipo: "pagamento", nome: "ana", valor: 150 }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("recebido da semana mostra o dia que mais entrou", async () => {
    const linhas = [
      { valor: 100, forma: "pix", data: "2026-12-07", pacientes: { nome: "Ana" } },
      { valor: 300, forma: "pix", data: "2026-12-09", pacientes: { nome: "Bia" } },
      { valor: 50, forma: "dinheiro", data: "2026-12-09", pacientes: { nome: "Caio" } },
    ];
    const consulta = { select: () => consulta, gte: () => consulta, lte: () => consulta, order: () => consulta, limit: async () => ({ data: linhas, error: null }) };
    const ctx = { supabase: { from: () => consulta, rpc: async () => ({ data: true }) }, userId: "u1" };
    const r = await responderExtra({ ctx, i: { tipo: "fin_recebido", data: "2026-12-06", ate: "2026-12-12", rotulo: "nos últimos 7 dias" }, texto: "Quanto a gente recebeu essa semana?", acoes: [], hoje: "2026-12-12", servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toMatch(/R\$\s450,00/);
    expect(r?.texto).toContain("Dia que mais entrou: 09/12");
  });
});

describe("vistoria 02/01 09h", () => {
  it.each([
    ["Quais pagamentos entraram hoje?", { tipo: "fin_recebido", data: "2026-12-12", rotulo: "hoje" }],
    ["Que pagamentos caíram ontem?", { tipo: "fin_recebido", data: "2026-12-11", rotulo: "ontem" }],
    ["Pagamentos que entraram essa semana", { tipo: "fin_recebido", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quantos pacientes vieram esse mês?", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-12" }],
    ["Quem veio no mês passado?", { tipo: "agenda", data: "2026-11-01", ate: "2026-11-30" }],
    ["Quem vem esse mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-31" }],
    ["Agenda 10 sessões para a Ana toda terça às 8h", { tipo: "agendar_serie", nome: "ana", hora: "08:00", semanas: 10 }],
    ["Agenda pacote de oito aulas pra Ana toda sexta 9h", { tipo: "agendar_serie", semanas: 8 }],
    ["Agendar Ana toda quarta 15h por 6 semanas", { tipo: "agendar_serie", semanas: 6 }],
    ["Agendar a Ana toda terça 8h", { tipo: "agendar_serie", semanas: 4 }],
    ["Quem veio hoje?", { tipo: "agenda", data: "2026-12-12", ate: "2026-12-12" }],
  ])("%s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("série semanal avisa a sessão que cai em feriado nacional", async () => {
    const acoes: AcaoRespira[] = [];
    const ctx = { supabase: { from: () => { throw new Error("não deveria consultar"); }, rpc: async () => ({ data: true }) }, userId: "u1" };
    const i = { tipo: "agendar_serie", nome: "ana nova", novo: true, data: "2035-04-14", hora: "08:00", servico: null, profissional: null, telefone: null, semanas: 2 };
    const r = await responderExtra({ ctx, i, texto: "Agendar paciente nova Ana Nova toda sábado 8h por 2 semanas", acoes, hoje: "2035-04-10", servicos: [], profissionais: [{ id: "p1", nome: "Carla" }], meuProf: null } as never);
    expect(r?.texto).toContain("21/04 é Tiradentes");
    expect(acoes).toHaveLength(1);
  });
});

describe("Respira acha o paciente pelo apelido", () => {
  it("apelido exato, parte do apelido e cadastro excluído", async () => {
    const { acharPaciente } = await import("@/server/respira.server");
    const data = [
      { id: "1", nome: "José Carlos da Silva", apelido: "Zé", telefone_e164: null, data_nascimento: null, ativo: true },
      { id: "2", nome: "Maria Aparecida", apelido: "Dona Cida", telefone_e164: null, data_nascimento: null, ativo: true },
      { id: "3", nome: "Zenaide Souza", apelido: null, telefone_e164: null, data_nascimento: null, ativo: true },
      { id: "4", nome: "Rogério Antigo", apelido: null, telefone_e164: null, data_nascimento: null, ativo: false },
    ];
    const q: Record<string, unknown> = {};
    Object.assign(q, { select: () => q, limit: () => q, ilike: () => q, order: async () => ({ data }) });
    const ctx = { supabase: { from: () => q }, userId: "u1" } as never;
    expect((await acharPaciente(ctx, "ze")).um?.id).toBe("1");
    expect((await acharPaciente(ctx, "cida")).um?.id).toBe("2");
    expect((await acharPaciente(ctx, "zenaide")).um?.id).toBe("3");
    expect((await acharPaciente(ctx, "rogerio")).um).toBeUndefined();
  });
});

describe("vistoria 02/01 10h: dia mais cheio, férias da profissional e vaga numa hora", () => {
  const ler = (texto: string) => entenderComando(texto, "2027-01-04", { servicos: ["Pilates"], profissionais: ["Juliana", "Carla"] });
  it.each([
    ["qual dia é mais cheio?", { tipo: "agenda", pico: true, data: "2026-12-06", ate: "2027-01-04" }],
    ["que dia da semana tem mais gente?", { tipo: "agenda", pico: true }],
    ["qual horário costuma ser mais movimentado?", { tipo: "agenda", pico: true }],
    ["qual dia é mais cheio da Juliana?", { tipo: "agenda", pico: true, profissional: "Juliana" }],
    ["a Juliana está de férias semana que vem", { tipo: "bloquear_agenda", profissional: "Juliana" }],
    ["a Carla vai tirar folga sexta", { tipo: "bloquear_agenda", profissional: "Carla", data: "2027-01-08" }],
    ["a Juliana vai folgar amanhã", { tipo: "bloquear_agenda", profissional: "Juliana", data: "2027-01-05" }],
    ["a Carla entrou de licença", { tipo: "bloquear_agenda", profissional: "Carla" }],
    ["tenho vaga amanhã às 15h?", { tipo: "livres", data: "2027-01-05", hora: "15:00" }],
    ["tem vaga amanhã às 3 da tarde?", { tipo: "livres", data: "2027-01-05", hora: "15:00" }],
    ["tem vaga às 14:30 hoje?", { tipo: "livres", data: "2027-01-04", hora: "14:30" }],
    ["sobrou horário hoje às 18h?", { tipo: "livres", data: "2027-01-04", hora: "18:00" }],
  ])("entende %s", (frase, esperado) => {
    expect(ler(frase)).toMatchObject(esperado);
  });
  it("sem hora continua igual; paciente de férias não vira ausência de profissional", () => {
    expect(ler("horários livres amanhã")).toEqual({ tipo: "livres", data: "2027-01-05", profissional: null, servico: null });
    expect(ler("tem vaga amanhã de manhã?")).toEqual({ tipo: "livres", data: "2027-01-05", profissional: null, servico: null, turno: "manha" });
    expect(ler("vou folgar sexta")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-08" });
    expect(ler("a Ana vai faltar amanhã")).toMatchObject({ tipo: "cancelar", nome: "ana" });
  });
});

describe("vistoria 02/01 11h: 'quais feriados tem...', próximo horário da profissional", () => {
  const h = "2027-01-02";
  const ler = (texto: string) => entenderComando(texto, h, { servicos: ["Pilates"], profissionais: ["Juliana Costa", "Carla Souza"] });
  it.each([
    ["Quais feriados tem esse mês?", { data: "2027-01-01", ate: "2027-01-31" }],
    ["Quais feriados tem em abril?", { data: "2027-04-01", ate: "2027-04-30" }],
    ["Quantos feriados tem em 2027?", { data: "2027-01-01", ate: "2027-12-31" }],
    ["Quais feriados caem essa semana?", { data: "2027-01-02", ate: "2027-01-08" }],
  ])("'%s' lista os feriados (antes 'não entendi')", (texto, esperado) => {
    expect(ler(texto)).toEqual({ tipo: "feriados", ...esperado });
  });
  it.each(["Qual o próximo horário da Juliana?", "Próximo atendimento da Juliana", "Que horas é a próxima sessão com a Juliana?"])(
    "'%s' mostra o próximo da agenda da profissional (antes buscava a paciente)",
    (texto) => {
      expect(ler(texto)).toEqual({ tipo: "agenda", data: h, ate: h, profissional: "Juliana Costa", proximo: true });
    },
  );
  it("mantém o que já funcionava", () => {
    expect(ler("Qual o próximo horário da Maria?")).toEqual({ tipo: "consultar_paciente", nome: "maria" });
    expect(ler("Próximo horário livre da Juliana")).toEqual({ tipo: "proximo_livre", profissional: "Juliana Costa", servico: null });
    expect(ler("Feriado dia 1")).toMatchObject({ tipo: "bloquear_agenda" });
    expect(ler("Tem feriado esse mês?")).toEqual({ tipo: "feriados", data: "2027-01-01", ate: "2027-01-31" });
  });
  it("lista do mês marca o feriado que já passou e sugere a agenda do próximo", async () => {
    const r = await responderExtra({ ctx: {} as never, i: { tipo: "feriados", data: "2027-01-01", ate: "2027-03-31" }, texto: "", acoes: [], hoje: h, servicos: [], profissionais: [], meuProf: null } as never);
    expect(r?.texto).toMatch(/01\/01 — .*\(já passou\)/);
    expect(r?.sugestoes[0]).not.toBe("Agenda de 01/01");
  });
});

describe("vistoria 02/01 12h: taxa de faltas e resumo com verbo na frente", () => {
  it.each([
    ["Qual a taxa de faltas?", { tipo: "faltas", data: "2026-11-13", ate: "2026-12-12" }],
    ["Taxa de falta do mês", { tipo: "faltas", data: "2026-12-01", ate: "2026-12-12" }],
    ["Quantos por cento faltaram?", { tipo: "faltas", data: "2026-11-13", ate: "2026-12-12" }],
    ["Taxa de faltas da Ana", { tipo: "faltas", data: "2026-09-14", ate: "2026-12-12", nome: "ana" }],
    ["Me dá um resumo do mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-12" }],
    ["Me mostra o balanço da semana", { tipo: "agenda", data: "2026-12-06", ate: "2026-12-12" }],
    ["Quero o fechamento do mês", { tipo: "agenda", data: "2026-12-01", ate: "2026-12-12" }],
    ["Mostra o relatório do mês", { tipo: "navegar", pagina: "relatorio financeiro" }],
    ["Marcar falta da Ana", { tipo: "status", status: "faltou", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(interpretar(frase)).toMatchObject(esperado);
  });

  it("taxa de falta nunca abre o cartão de marcar falta", () => {
    for (const f of ["Taxa de falta do mês", "Quantos por cento faltaram?", "Percentual de faltas da semana"]) expect(interpretar(f).tipo).toBe("faltas");
  });
});

describe("vistoria 02/01 13h: listar por serviço e 'quem vai ser atendido'", () => {
  const ctx = { servicos: ["Pilates", "Fisioterapia", "Avaliação fisioterapêutica", "RPG"], profissionais: ["Juliana", "Marcos Silva"] };
  const h = "2027-01-02";
  it.each([
    ["Lista os pilates de amanhã", { tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", servico: "Pilates" }],
    ["Me mostra as fisioterapias de hoje", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-02", servico: "Fisioterapia" }],
    ["Quais as avaliações da semana?", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-08", servico: "Avaliação fisioterapêutica" }],
    ["Quem vai ser atendido amanhã?", { tipo: "agenda", data: "2027-01-03", ate: "2027-01-03", profissional: null }],
    ["Quem será atendida pela Juliana hoje?", { tipo: "agenda", data: "2027-01-02", ate: "2027-01-02", profissional: "Juliana" }],
    ["Quem vai ser atendido pelo Marcos na segunda?", { tipo: "agenda", data: "2027-01-04", profissional: "Marcos Silva" }],
    ["Pilates de amanhã", { tipo: "agenda", data: "2027-01-03", servico: "Pilates" }],
    ["Mostra a Ana", { tipo: "abrir", nome: "ana" }],
  ])("entende %s", (frase, esperado) => {
    expect(entenderComando(frase, h, ctx)).toMatchObject(esperado);
  });

  it("'quem vai ser atendido' nunca abre o cartão de marcar presença", () => {
    for (const f of ["Quem vai ser atendido amanhã?", "Quem será atendido hoje?", "Quem vão ser atendidos na sexta?"]) expect(entenderComando(f, h, ctx).tipo).toBe("agenda");
  });
});

describe("fila do WhatsApp e aba Conexão (vistoria 02/01 14h)", () => {
  it.each([
    "Fila do WhatsApp",
    "Abre a fila de mensagens",
    "Quantas mensagens estão na fila?",
    "Quantos lembretes estão na fila?",
    "Mensagens agendadas",
    "Lembrete agendado",
    "O que tem na fila?",
    "Tem algum lembrete na fila?",
    "Ver a fila",
  ])("'%s' abre a Fila de envio filtrada em Agendada (antes telefone/agendar/'não entendi')", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "mensagens agendadas" });
  });
  it.each([
    ["Lembretes agendados para amanhã", "2026-12-13"],
    ["Mensagens programadas para segunda", "2026-12-14"],
  ])("'%s' mostra os lembretes do dia", (texto, data) => {
    expect(interpretar(texto)).toEqual({ tipo: "lembretes", data });
  });
  it.each(["QR code do zap", "Reconectar o WhatsApp", "O WhatsApp caiu?", "Status do WhatsApp"])(
    "'%s' abre direto a aba Conexão do WhatsApp",
    (texto) => expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "conexao do whatsapp" }),
  );
  it("comandos parecidos continuam iguais", () => {
    expect(interpretar("Configurações do WhatsApp")).toEqual({ tipo: "navegar", pagina: "whatsapp" });
    expect(interpretar("Mensagens com falha")).toEqual({ tipo: "navegar", pagina: "mensagens com falha" });
    expect(interpretar("Lembretes de amanhã")).toMatchObject({ tipo: "lembretes", data: "2026-12-13" });
    expect(interpretar("Agendar Ana amanhã às 10h")).toMatchObject({ tipo: "agendar", nome: "ana", data: "2026-12-13", hora: "10:00" });
  });
});

describe("vistoria 02/01 15h: 'onde encaixo alguém?', 'preciso encaixar...', 'preciso mandar mensagem...'", () => {
  it.each([
    ["Onde encaixo alguém na segunda?", "2026-12-14"],
    ["Que horas posso encaixar alguém amanhã?", "2026-12-13"],
    ["Em que horário dá pra encaixar alguém amanhã?", "2026-12-13"],
    ["Qual o melhor horário pra encaixar alguém na segunda?", "2026-12-14"],
    ["Preciso encaixar um paciente amanhã", "2026-12-13"],
    ["Encaixo alguém amanhã?", "2026-12-13"],
  ])("'%s' mostra os horários livres (antes AGENDAR de 'onde alguem'/'preciso' ou busca de 'alguem')", (texto, data) => {
    expect(interpretar(texto)).toEqual({ tipo: "livres", data, profissional: null, servico: null });
  });
  it("'onde encaixo a Maria amanhã?' mostra os livres e guarda o nome para o atalho de agendar", () => {
    expect(interpretar("Onde encaixo a Maria amanhã?")).toEqual({ tipo: "livres", data: "2026-12-13", profissional: null, servico: null, nome: "maria" });
    expect(interpretar("Onde encaixo a Maria amanhã à tarde?")).toMatchObject({ tipo: "livres", nome: "maria", turno: "tarde" });
  });
  it("'preciso encaixar a Maria amanhã' agenda a Maria (antes o nome vinha 'preciso maria')", () => {
    expect(interpretar("Preciso encaixar a Maria amanhã")).toMatchObject({ tipo: "agendar", nome: "maria", data: "2026-12-13" });
  });
  it.each([
    ["Preciso mandar mensagem pra Maria: oi", "maria", "oi"],
    ["Preciso enviar whats pro João que amanhã não tem aula", "joao", "amanhã não tem aula"],
    ["Vou mandar mensagem pra Ana", "ana", ""],
  ])("'%s' separa nome e texto no cartão de Confirmar (antes abria vazio)", (texto, nome, msg) => {
    expect(interpretar(texto)).toEqual({ tipo: "mensagem", nome, texto: msg });
  });
  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Encaixar a Maria amanhã às 10h")).toMatchObject({ tipo: "agendar", nome: "maria", hora: "10:00" });
    expect(interpretar("Encaixe hoje à tarde")).toMatchObject({ tipo: "agendar", nome: "" });
    expect(interpretar("Tem encaixe amanhã?")).toEqual({ tipo: "livres", data: "2026-12-13", profissional: null, servico: null });
    expect(interpretar("Manda mensagem pra Maria: oi")).toEqual({ tipo: "mensagem", nome: "maria", texto: "oi" });
  });
});

describe("vistoria 02/01 16h: despesas 'desta semana' e créditos da paciente", () => {
  it.each([
    "Despesas desta semana",
    "Despesas dessa semana",
    "Gastos nesta semana",
    "Quanto gastei nesta semana?",
    "Quanto gastamos nessa semana",
    "Total de despesas desta semana",
    "Contas a pagar dessa semana",
  ])("'%s' abre as Despesas (antes 'não entendi')", (texto) => {
    expect(interpretar(texto)).toEqual({ tipo: "navegar", pagina: "despesas" });
  });
  it.each([
    ["Quantos créditos a Ana tem?", "ana"],
    ["Quantos créditos de pilates o João ainda tem", "joao"],
    ["Quantas aulas a Ana tem sobrando?", "ana"],
  ])("'%s' abre a aba Financeiro da paciente (antes 'não entendi' ou agenda de hoje)", (texto, nome) => {
    expect(interpretar(texto)).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome });
  });
  it("comandos antigos continuam iguais", () => {
    expect(interpretar("Quantas sessões a Ana ainda tem?")).toEqual({ tipo: "consultar_paciente", nome: "ana" });
    expect(interpretar("A Ana tem aula sobrando?")).toEqual({ tipo: "abrir_aba_paciente", aba: "financeiro", nome: "ana" });
    expect(interpretar("Despesas deste mês")).toEqual({ tipo: "navegar", pagina: "despesas" });
    expect(interpretar("Quantas aulas tem amanhã")).toMatchObject({ tipo: "agenda", data: "2026-12-13" });
  });
});

describe("vistoria 02/01 17h: 'amanhã é feriado?' e 'a clínica abre no carnaval?'", () => {
  const h = "2027-01-02";
  const em = (texto: string) => entenderComando(texto, h, { servicos: [], profissionais: [] });
  const responder = (i: Intencao) => responderExtra({ ctx: {} as never, i, texto: "", acoes: [], hoje: h, servicos: [], profissionais: [], meuProf: null } as never);
  it.each([
    ["Amanhã é feriado?", "2027-01-03"],
    ["É feriado amanhã?", "2027-01-03"],
    ["Hoje é feriado?", "2027-01-02"],
    ["Sexta vai ser feriado?", "2027-01-08"],
    ["É feriado dia 25?", "2027-01-25"],
    ["Dia 21 de abril é feriado?", "2027-04-21"],
  ])("'%s' diz se o dia é feriado nacional (antes 'não entendi')", (texto, data) => {
    expect(em(texto)).toEqual({ tipo: "feriados", data, ate: data });
  });
  it.each([
    ["A clínica abre no carnaval?", "2027-02-09", "Carnaval (terça-feira)"],
    ["Vai ter expediente na sexta santa?", "2027-03-26", "Sexta-feira Santa"],
    ["Vocês abrem no Natal?", "2027-12-25", "Natal"],
    ["Carnaval é feriado?", "2027-02-09", "Carnaval (terça-feira)"],
  ])("'%s' mostra a data do feriado e se é nacional (antes 'não entendi')", (texto, data, nome) => {
    expect(em(texto)).toEqual({ tipo: "feriados", data, ate: data, nome });
  });
  it("comandos antigos continuam iguais", () => {
    expect(em("Feriado dia 25")).toEqual({ tipo: "bloquear_agenda", data: "2027-01-25" });
    expect(em("Tem atendimento amanhã?")).toMatchObject({ tipo: "agenda", data: "2027-01-03" });
    expect(em("Quando é o carnaval?")).toMatchObject({ tipo: "feriados", nome: "Carnaval (terça-feira)" });
    expect(em("Tem feriado esse mês?")).toEqual({ tipo: "feriados", data: "2027-01-01", ate: "2027-01-31" });
  });
  it("responde sim ou não para um dia só, e no 'não' já diz o próximo", async () => {
    const sim = await responder({ tipo: "feriados", data: "2027-04-21", ate: "2027-04-21" });
    expect(sim?.texto).toMatch(/^Sim — quarta, 21\/04 é feriado nacional: Tiradentes/);
    const nao = await responder({ tipo: "feriados", data: "2027-01-03", ate: "2027-01-03" });
    expect(nao?.texto).toMatch(/^Não — domingo, 03\/01 \(amanhã\) não é feriado nacional\. O próximo é Sexta-feira Santa/);
  });
});
