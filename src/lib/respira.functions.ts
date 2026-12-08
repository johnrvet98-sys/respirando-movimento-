// "Respira": assistente da clínica. Consulta a agenda e prepara ações (agendar, remarcar, cancelar)
// que só são executadas quando o usuário confirma na tela. Tudo roda com o login do usuário (RLS).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fmtDate, fmtTime, localToISO, TZ } from "@/lib/format";
import { horariosLivres } from "@/lib/slots";

const MODELO_PADRAO = "claude-sonnet-5-5";
const DURACAO_PADRAO = 50;

export type AcaoRespira =
  | { id: string; tipo: "agendar"; resumo: string; paciente_id: string | null; paciente_novo: { nome: string; telefone: string | null } | null; profissional_id: string; servico_id: string | null; inicio: string; fim: string; observacoes: string | null }
  | { id: string; tipo: "remarcar"; resumo: string; agendamento_id: string; profissional_id: string; inicio: string; fim: string }
  | { id: string; tipo: "cancelar"; resumo: string; agendamento_id: string };

type Ctx = { supabase: any; userId: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function chaveIA(): Promise<string | null> {
  const env = process.env["ANTHROPIC_API_KEY"];
  if (env) return env;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("app_secrets").select("valor").eq("chave", "ANTHROPIC_API_KEY").maybeSingle();
  return data?.valor || null;
}

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const dataLocal = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date(iso));
const diaSemana = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" }).format(new Date(iso));

// ---------------------------------------------------------------------------
const FERRAMENTAS = [
  {
    name: "buscar_pacientes",
    description: "Procura pacientes pelo nome (aceita nome parcial, sem acentos) ou telefone.",
    input_schema: { type: "object", properties: { busca: { type: "string" } }, required: ["busca"] },
  },
  {
    name: "listar_profissionais_e_servicos",
    description: "Lista fisioterapeutas ativos e serviços/procedimentos (Pilates, Fisioterapia etc.) com duração.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "consultar_agenda",
    description: "Lista atendimentos num período (datas AAAA-MM-DD, inclusivas), opcionalmente de um paciente ou profissional. Para 'quando está agendado o paciente X', use paciente_id e um período a partir de hoje.",
    input_schema: {
      type: "object",
      properties: {
        data_inicio: { type: "string" },
        data_fim: { type: "string" },
        paciente_id: { type: "string" },
        profissional_id: { type: "string" },
        incluir_cancelados: { type: "boolean" },
      },
      required: ["data_inicio"],
    },
  },
  {
    name: "horarios_livres",
    description: "Horários livres num dia, pelos horários de atendimento cadastrados de cada profissional.",
    input_schema: {
      type: "object",
      properties: { data: { type: "string" }, profissional_id: { type: "string" }, servico_id: { type: "string" } },
      required: ["data"],
    },
  },
  {
    name: "propor_agendamento",
    description:
      "Prepara um agendamento para o usuário confirmar na tela (NÃO grava). Use paciente_id de buscar_pacientes; só use paciente_novo_nome se o usuário confirmou que é paciente novo.",
    input_schema: {
      type: "object",
      properties: {
        paciente_id: { type: "string" },
        paciente_novo_nome: { type: "string" },
        paciente_novo_telefone: { type: "string" },
        profissional_id: { type: "string" },
        servico_id: { type: "string" },
        data: { type: "string", description: "AAAA-MM-DD" },
        hora: { type: "string", description: "HH:MM (24h)" },
        observacoes: { type: "string" },
      },
      required: ["profissional_id", "data", "hora"],
    },
  },
  {
    name: "propor_remarcacao",
    description: "Prepara a remarcação de um atendimento existente para o usuário confirmar (NÃO grava).",
    input_schema: {
      type: "object",
      properties: { agendamento_id: { type: "string" }, data: { type: "string" }, hora: { type: "string" }, profissional_id: { type: "string" } },
      required: ["agendamento_id", "data", "hora"],
    },
  },
  {
    name: "propor_cancelamento",
    description: "Prepara o cancelamento de um atendimento existente para o usuário confirmar (NÃO grava).",
    input_schema: { type: "object", properties: { agendamento_id: { type: "string" } }, required: ["agendamento_id"] },
  },
];

type Entrada = Record<string, string | boolean | undefined>;

async function temConflito(ctx: Ctx, profissionalId: string, inicio: string, fim: string, ignorar?: string) {
  let q = ctx.supabase
    .from("agendamentos")
    .select("id, inicio, fim, pacientes(nome)")
    .eq("profissional_id", profissionalId)
    .neq("status", "cancelado")
    .lt("inicio", fim)
    .gt("fim", inicio);
  if (ignorar) q = q.neq("id", ignorar);
  const { data } = await q.limit(1);
  return (data ?? [])[0] as { inicio: string; pacientes: { nome: string } | null } | undefined;
}

async function executarFerramenta(ctx: Ctx, nome: string, e: Entrada, acoes: AcaoRespira[]): Promise<unknown> {
  const db = ctx.supabase;
  switch (nome) {
    case "buscar_pacientes": {
      const busca = String(e["busca"] ?? "");
      const dig = busca.replace(/\D/g, "");
      const palavras = norm(busca).split(" ").filter((w) => w.length > 1);
      let q = db.from("pacientes").select("id, nome, telefone_e164, data_nascimento, ativo").limit(400);
      if (dig.length >= 8) q = q.ilike("telefone_e164", `%${dig.slice(-8)}%`);
      const { data } = await q.order("nome");
      const lista = (data ?? []) as { id: string; nome: string; telefone_e164: string | null; data_nascimento: string | null; ativo: boolean }[];
      const achados = dig.length >= 8 ? lista : lista.filter((p) => palavras.every((w) => norm(p.nome).split(" ").some((n) => n.startsWith(w))));
      const parciais = achados.length ? achados : lista.filter((p) => palavras.some((w) => w.length > 2 && norm(p.nome).includes(w)));
      return { encontrados: parciais.slice(0, 8), aviso: achados.length ? undefined : parciais.length ? "Sem correspondência exata; estes são parecidos." : "Nenhum paciente encontrado." };
    }
    case "listar_profissionais_e_servicos": {
      const [p, s] = await Promise.all([
        db.from("profissionais").select("id, nome, especialidade").eq("ativo", true).order("nome"),
        db.from("servicos").select("id, nome, duracao_min").eq("ativo", true).order("nome"),
      ]);
      return { profissionais: p.data ?? [], servicos: s.data ?? [] };
    }
    case "consultar_agenda": {
      const ini = String(e["data_inicio"]);
      const fim = String(e["data_fim"] ?? ini);
      let q = db
        .from("agendamentos")
        .select("id, inicio, fim, status, observacoes, pacientes(id, nome), profissionais(id, nome), servicos(nome)")
        .gte("inicio", localToISO(ini, "00:00"))
        .lt("inicio", localToISO(fim, "23:59"))
        .order("inicio")
        .limit(80);
      if (e["paciente_id"]) q = q.eq("paciente_id", e["paciente_id"]);
      if (e["profissional_id"]) q = q.eq("profissional_id", e["profissional_id"]);
      if (!e["incluir_cancelados"]) q = q.neq("status", "cancelado");
      const { data, error } = await q;
      if (error) return { erro: error.message };
      return {
        atendimentos: (data ?? []).map((a: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
          agendamento_id: a.id,
          data: fmtDate(a.inicio),
          dia: diaSemana(a.inicio),
          hora: `${fmtTime(a.inicio)}–${fmtTime(a.fim)}`,
          status: a.status,
          paciente: a.pacientes?.nome,
          profissional: a.profissionais?.nome,
          servico: a.servicos?.nome ?? null,
          obs: a.observacoes,
        })),
      };
    }
    case "horarios_livres": {
      const data = String(e["data"]);
      let duracao = DURACAO_PADRAO;
      if (e["servico_id"]) {
        const { data: s } = await db.from("servicos").select("duracao_min").eq("id", e["servico_id"]).maybeSingle();
        duracao = s?.duracao_min ?? duracao;
      }
      let jq = db.from("profissional_horarios").select("profissional_id, dia_semana, inicio, fim, profissionais!inner(ativo)").eq("profissionais.ativo", true);
      if (e["profissional_id"]) jq = jq.eq("profissional_id", e["profissional_id"]);
      const [{ data: janelas }, { data: ocupados }, { data: profs }] = await Promise.all([
        jq,
        db.from("agendamentos").select("profissional_id, inicio, fim").neq("status", "cancelado").gte("inicio", localToISO(data, "00:00")).lt("inicio", localToISO(data, "23:59")),
        db.from("profissionais").select("id, nome"),
      ]);
      if (!janelas?.length) return { aviso: "Nenhum horário de atendimento cadastrado para isso (Fisioterapeutas → Editar → Horários). Pode agendar mesmo assim num horário que o usuário escolher." };
      const slots = horariosLivres({ data, duracaoMin: duracao, janelas, ocupados: ocupados ?? [], agora: new Date(), antecedenciaMin: 0 });
      const nomes = new Map((profs ?? []).map((p: { id: string; nome: string }) => [p.id, p.nome]));
      const porProf: Record<string, string[]> = {};
      for (const s of slots) (porProf[String(nomes.get(s.profissional_id) ?? s.profissional_id)] ??= []).push(fmtTime(s.inicio));
      return { data, duracao_min: duracao, livres: porProf };
    }
    case "propor_agendamento": {
      const data = String(e["data"] ?? "");
      const hora = String(e["hora"] ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{1,2}:\d{2}$/.test(hora)) return { erro: "Data ou hora inválida" };
      const [{ data: prof }, serv, pac] = await Promise.all([
        db.from("profissionais").select("id, nome, ativo").eq("id", e["profissional_id"]).maybeSingle(),
        e["servico_id"] ? db.from("servicos").select("id, nome, duracao_min").eq("id", e["servico_id"]).maybeSingle() : Promise.resolve({ data: null }),
        e["paciente_id"] ? db.from("pacientes").select("id, nome").eq("id", e["paciente_id"]).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!prof) return { erro: "Profissional não encontrado" };
      if (e["paciente_id"] && !pac.data) return { erro: "Paciente não encontrado" };
      const novoNome = String(e["paciente_novo_nome"] ?? "").trim();
      if (!pac.data && !novoNome) return { erro: "Informe o paciente (busque com buscar_pacientes)" };
      const inicio = localToISO(data, hora.padStart(5, "0"));
      if (new Date(inicio).getTime() < Date.now() - 5 * 60000) return { erro: "Esse horário já passou" };
      const fim = new Date(new Date(inicio).getTime() + (serv.data?.duracao_min ?? DURACAO_PADRAO) * 60000).toISOString();
      const c = await temConflito(ctx, prof.id, inicio, fim);
      if (c) return { erro: `${prof.nome} já tem ${c.pacientes?.nome ?? "um atendimento"} às ${fmtTime(c.inicio)}. Sugira outro horário (use horarios_livres).` };
      const nomePac = pac.data?.nome ?? `${novoNome} (paciente novo)`;
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "agendar",
        resumo: `${nomePac} · ${serv.data?.nome ?? "Atendimento"} com ${prof.nome} · ${diaSemana(inicio)}, ${fmtDate(inicio)} às ${fmtTime(inicio)}`,
        paciente_id: pac.data?.id ?? null,
        paciente_novo: pac.data ? null : { nome: novoNome, telefone: String(e["paciente_novo_telefone"] ?? "") || null },
        profissional_id: prof.id,
        servico_id: serv.data?.id ?? null,
        inicio,
        fim,
        observacoes: String(e["observacoes"] ?? "") || null,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
    case "propor_remarcacao": {
      const { data: a } = await db.from("agendamentos").select("id, inicio, fim, profissional_id, status, pacientes(nome), profissionais(nome)").eq("id", e["agendamento_id"]).maybeSingle();
      if (!a) return { erro: "Atendimento não encontrado" };
      const profId = String(e["profissional_id"] ?? a.profissional_id);
      const inicio = localToISO(String(e["data"]), String(e["hora"]).padStart(5, "0"));
      const fim = new Date(new Date(inicio).getTime() + (new Date(a.fim).getTime() - new Date(a.inicio).getTime())).toISOString();
      const c = await temConflito(ctx, profId, inicio, fim, a.id);
      if (c) return { erro: `Conflito com ${c.pacientes?.nome ?? "outro atendimento"} às ${fmtTime(c.inicio)}.` };
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "remarcar",
        resumo: `${a.pacientes?.nome}: de ${fmtDate(a.inicio)} ${fmtTime(a.inicio)} para ${diaSemana(inicio)}, ${fmtDate(inicio)} às ${fmtTime(inicio)}`,
        agendamento_id: a.id,
        profissional_id: profId,
        inicio,
        fim,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
    case "propor_cancelamento": {
      const { data: a } = await db.from("agendamentos").select("id, inicio, pacientes(nome), profissionais(nome)").eq("id", e["agendamento_id"]).maybeSingle();
      if (!a) return { erro: "Atendimento não encontrado" };
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "cancelar",
        resumo: `Cancelar ${a.pacientes?.nome} · ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)} com ${a.profissionais?.nome}`,
        agendamento_id: a.id,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
  }
  return { erro: "Ferramenta desconhecida" };
}

// ---------------------------------------------------------------------------
const msgZ = z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) });

export const conversarRespira = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ mensagens: z.array(msgZ).min(1).max(30) }).parse(d))
  .handler(async ({ data, context }): Promise<{ texto: string; acoes: AcaoRespira[] }> => {
    const ctx = context as unknown as Ctx;
    const { data: staff } = await ctx.supabase.rpc("is_staff", { _user_id: ctx.userId });
    if (!staff) throw new Error("A Respira é para a equipe da clínica");
    const chave = await chaveIA();
    if (!chave) throw new Error("A Respira ainda não foi ativada. Um administrador precisa salvar a chave da IA em Configurações → Clínica.");

    const [{ data: perfil }, { data: prof }, { data: clinica }] = await Promise.all([
      ctx.supabase.from("profiles").select("nome").eq("id", ctx.userId).maybeSingle(),
      ctx.supabase.from("profissionais").select("id, nome").eq("user_id", ctx.userId).maybeSingle(),
      ctx.supabase.from("clinic_settings").select("nome").eq("id", 1).maybeSingle(),
    ]);
    const agora = new Date();
    const system = `Você é a Respira, assistente virtual da clínica ${clinica?.nome ?? "Respirando Movimento"} (Fisioterapia e Pilates). Fale em português do Brasil, de forma curta, simpática e direta (é lida no celular). Sem markdown: no máximo listas com "•".

Agora: ${diaSemana(agora.toISOString())}, ${fmtDate(agora.toISOString())}, ${fmtTime(agora.toISOString())} (horário de Brasília; hoje = ${dataLocal(agora.toISOString())}).
Usuário: ${perfil?.nome ?? "membro da equipe"}${prof ? ` — é o(a) fisioterapeuta "${prof.nome}" (profissional_id ${prof.id})` : ""}.

Você ajuda com a agenda: consultar quando um paciente está agendado, ver a agenda do dia/semana, achar horários livres, agendar, remarcar e cancelar.
Regras:
• Sempre use as ferramentas para buscar dados reais. Nunca invente pacientes, horários ou IDs.
• Converta datas relativas ("quarta-feira", "amanhã", "dia 15") para AAAA-MM-DD a partir de hoje; "quarta" = a próxima quarta (hoje, se hoje for quarta e o horário ainda não passou).
• Para agendar: ache o paciente com buscar_pacientes. Se houver mais de um parecido, pergunte qual. Se não existir, pergunte se é paciente novo antes de propor com paciente_novo_nome.
• Profissional: se o usuário não disser e ele mesmo for fisioterapeuta, use o dele; se houver só um profissional ativo, use esse; senão pergunte.
• Serviço/procedimento: se não for dito e existir mais de um, pergunte qual (ex.: Pilates ou Fisioterapia).
• Agendar, remarcar e cancelar: use as ferramentas propor_*. Elas NÃO gravam: aparece um cartão para o usuário tocar em "Confirmar". Depois de propor, diga em uma frase que é só confirmar no cartão.
• Se houver conflito, ofereça 2 ou 3 horários livres próximos.
• Fora da agenda (dúvidas sobre o sistema, textos para pacientes), ajude brevemente. Não dê diagnósticos médicos.`;

    const msgs: { role: "user" | "assistant"; content: unknown }[] = data.mensagens.map((m) => ({ role: m.role, content: m.content }));
    while (msgs.length && msgs[0].role !== "user") msgs.shift();
    const acoes: AcaoRespira[] = [];

    for (let volta = 0; volta < 8; volta++) {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: process.env["RESPIRA_MODEL"] || MODELO_PADRAO, max_tokens: 1500, system, tools: FERRAMENTAS, messages: msgs }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!resp.ok) {
        const t = await resp.text().catch(() => "");
        console.error("respira", resp.status, t.slice(0, 400));
        if (resp.status === 401) throw new Error("Chave da IA inválida (Configurações → Clínica).");
        if (resp.status === 429 || resp.status === 529) throw new Error("Estou com muitas solicitações agora. Tente de novo em instantes.");
        if (/credit|billing/i.test(t)) throw new Error("Sem créditos na conta da Anthropic.");
        throw new Error(`Não consegui responder agora (erro ${resp.status}).`);
      }
      const j = (await resp.json()) as { content: { type: string; text?: string; id?: string; name?: string; input?: Entrada }[]; stop_reason: string };
      msgs.push({ role: "assistant", content: j.content });
      const usos = j.content.filter((c) => c.type === "tool_use");
      if (j.stop_reason !== "tool_use" || !usos.length) {
        const texto = j.content.filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
        return { texto: texto || (acoes.length ? "Pronto! É só confirmar no cartão abaixo." : "Certo."), acoes };
      }
      const resultados = [];
      for (const u of usos) {
        let r: unknown;
        try {
          r = await executarFerramenta(ctx, u.name ?? "", u.input ?? {}, acoes);
        } catch (err) {
          r = { erro: err instanceof Error ? err.message : "falha" };
        }
        resultados.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(r).slice(0, 20000) });
      }
      msgs.push({ role: "user", content: resultados });
    }
    return { texto: "Não consegui concluir. Pode reformular o pedido?", acoes };
  });

// ---------------------------------------------------------------------------
const acaoZ = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("agendar"),
    paciente_id: z.string().uuid().nullable(),
    paciente_novo: z.object({ nome: z.string().min(2).max(200), telefone: z.string().max(40).nullable() }).nullable(),
    profissional_id: z.string().uuid(),
    servico_id: z.string().uuid().nullable(),
    inicio: z.string().datetime(),
    fim: z.string().datetime(),
    observacoes: z.string().max(1000).nullable(),
  }),
  z.object({ tipo: z.literal("remarcar"), agendamento_id: z.string().uuid(), profissional_id: z.string().uuid(), inicio: z.string().datetime(), fim: z.string().datetime() }),
  z.object({ tipo: z.literal("cancelar"), agendamento_id: z.string().uuid() }),
]);

/** Executa a ação que o usuário confirmou no cartão. */
export const executarAcaoRespira = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => acaoZ.parse(d))
  .handler(async ({ data: a, context }) => {
    const ctx = context as unknown as Ctx;
    const db = ctx.supabase;
    const conflito = (m: string) => (/agendamentos_sem_conflito/.test(m) ? "Esse horário acabou de ser ocupado. Peça outro à Respira." : m);
    if (a.tipo === "agendar") {
      let pid = a.paciente_id;
      if (!pid && a.paciente_novo) {
        const { normalizePhoneBR } = await import("@/lib/format");
        const tel = a.paciente_novo.telefone;
        const { data, error } = await db
          .from("pacientes")
          .insert({ nome: a.paciente_novo.nome, telefone: tel, telefone_e164: tel ? normalizePhoneBR(tel) : null, origem: "respira", created_by: ctx.userId })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        pid = data.id;
      }
      if (!pid) throw new Error("Paciente não informado");
      const { data, error } = await db
        .from("agendamentos")
        .insert({ paciente_id: pid, profissional_id: a.profissional_id, servico_id: a.servico_id, inicio: a.inicio, fim: a.fim, status: "agendado", observacoes: a.observacoes, created_by: ctx.userId })
        .select("id")
        .single();
      if (error) throw new Error(conflito(error.message));
      return { ok: true as const, mensagem: "Agendado! ✅", agendamento_id: data.id as string };
    }
    if (a.tipo === "remarcar") {
      const { error } = await db.from("agendamentos").update({ profissional_id: a.profissional_id, inicio: a.inicio, fim: a.fim, status: "agendado" }).eq("id", a.agendamento_id);
      if (error) throw new Error(conflito(error.message));
      return { ok: true as const, mensagem: "Remarcado! ✅", agendamento_id: a.agendamento_id };
    }
    const { error } = await db.from("agendamentos").update({ status: "cancelado" }).eq("id", a.agendamento_id);
    if (error) throw new Error(error.message);
    return { ok: true as const, mensagem: "Cancelado.", agendamento_id: a.agendamento_id };
  });
