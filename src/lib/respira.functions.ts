// "Respira": assistente da clínica. Consulta a agenda e prepara ações (agendar, remarcar, cancelar)
// que só são executadas quando o usuário confirma na tela. Tudo roda com o login do usuário (RLS).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MODELO_PADRAO = "claude-sonnet-5-5";

export type { AcaoRespira, Link } from "@/server/respira.server";
import type { AcaoRespira, Ctx, Entrada, Link } from "@/server/respira.server";


async function chaveIA(): Promise<string | null> {
  const env = process.env["ANTHROPIC_API_KEY"];
  if (env) return env;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("app_secrets").select("valor").eq("chave", "ANTHROPIC_API_KEY").maybeSingle();
  return data?.valor || null;
}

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

// ---------------------------------------------------------------------------
const msgZ = z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) });

export const conversarRespira = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ mensagens: z.array(msgZ).min(1).max(30), origem: z.string().url().max(200).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<{ texto: string; acoes: AcaoRespira[]; sugestoes: string[]; links: Link[]; modo: "ia" | "comandos" }> => {
    const ctx = context as unknown as Ctx;
    const { data: staff } = await ctx.supabase.rpc("is_staff", { _user_id: ctx.userId });
    if (!staff) throw new Error("A Respira é para a equipe da clínica");
    const srv = await import("@/server/respira.server");
    const { executarFerramenta, diaSemana, dataLocal } = srv;
    const { completarComandoRespira, entenderComando } = await import("@/lib/respira-comandos");
    const [pedido, pedidoAnterior] = data.mensagens.filter((m) => m.role === "user").reverse();
    const ultima = completarComandoRespira(pedido?.content ?? "", pedidoAnterior?.content);
    const hoje = dataLocal(new Date().toISOString());
    const interpretar = (texto: string) => entenderComando(texto, hoje, { servicos: [], profissionais: [] });
    const reconhecido = interpretar(ultima).tipo !== "ajuda";
    const chave = reconhecido ? null : await chaveIA();
    if (!chave) {
      const acoes: AcaoRespira[] = [];
      const r = await srv.responderComando(ctx, ultima, acoes, data.origem === undefined ? {} : { origem: data.origem });
      return { texto: r.texto, acoes, sugestoes: r.sugestoes, links: r.links ?? [], modo: "comandos" as const };
    }

    const [{ data: perfil }, { data: prof }, { data: clinica }] = await Promise.all([
      ctx.supabase.from("profiles").select("nome").eq("id", ctx.userId).maybeSingle(),
      ctx.supabase.from("profissionais").select("id, nome").eq("user_id", ctx.userId).maybeSingle(),
      ctx.supabase.from("clinic_settings").select("nome").eq("id", 1).maybeSingle(),
    ]);
    const { fmtDate, fmtTime } = await import("@/lib/format");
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
• Para mostrar funções internas, indique o comando “O que você consegue fazer?”. Para pesquisas, indique “Procure protocolos de ombro” ou “Busque na biblioteca por lombalgia”. Para editar um telefone, indique “Atualizar telefone de [nome] para [DDD e número]”. Esses comandos rodam no aplicativo. Não diga que executou uma ação sem ferramenta.
• Fora da agenda (dúvidas sobre o sistema, textos para pacientes), ajude brevemente. Não dê diagnósticos médicos.`;

    const msgs: { role: "user" | "assistant"; content: unknown }[] = [];
    let anterior: string | undefined;
    let ocultarResposta = false;
    for (const m of data.mensagens) {
      if (m.role === "user") {
        const comando = completarComandoRespira(m.content, anterior);
        anterior = m.content;
        // Dados de troca de telefone e atalhos do prontuário ficam no aplicativo.
        const tipo = interpretar(comando).tipo;
        ocultarResposta = tipo === "atualizar_telefone" || tipo === "abrir_aba_paciente";
      }
      if (!ocultarResposta) msgs.push({ role: m.role, content: m.content });
    }
    while (msgs[0] && msgs[0].role !== "user") msgs.shift();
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
        return { texto: texto || (acoes.length ? "Pronto! É só confirmar no cartão abaixo." : "Certo."), acoes, sugestoes: [], links: [], modo: "ia" };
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
    return { texto: "Não consegui concluir. Pode reformular o pedido?", acoes, sugestoes: [], links: [], modo: "ia" };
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
  z.object({
    tipo: z.literal("agendar_serie"),
    paciente_id: z.string().uuid().nullable(),
    paciente_novo: z.object({ nome: z.string().min(2).max(200), telefone: z.string().max(40).nullable() }).nullable(),
    profissional_id: z.string().uuid(),
    servico_id: z.string().uuid().nullable(),
    horarios: z.array(z.object({ inicio: z.string().datetime(), fim: z.string().datetime() })).min(1).max(26),
  }),
  z.object({ tipo: z.literal("status"), agendamento_id: z.string().uuid(), status: z.enum(["agendado", "confirmado", "faltou", "compareceu"]) }),
  z.object({ tipo: z.literal("whatsapp"), telefone: z.string().min(8).max(30), texto: z.string().trim().min(1).max(4000), paciente_id: z.string().uuid().nullable(), lead_id: z.string().uuid().nullable() }),
  z.object({ tipo: z.literal("lembretes"), agendamento_ids: z.array(z.string().uuid()).min(1).max(200) }),
  z.object({ tipo: z.literal("mover_lead"), lead_id: z.string().uuid(), etapa_id: z.string().uuid() }),
  z.object({
    tipo: z.literal("atualizar_telefone"),
    paciente_id: z.string().uuid(),
    telefone: z.string().regex(/^55[1-9]\d{9,10}$/),
    versao: z.string().datetime({ offset: true }),
  }),
  z.object({ tipo: z.literal("pagamento"), paciente_id: z.string().uuid(), valor: z.number().positive().max(100000), forma: z.enum(["pix", "dinheiro", "credito", "debito", "transferencia", "boleto", "outro"]) }),
]);

/** Executa a ação que o usuário confirmou no cartão. */
export const executarAcaoRespira = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => acaoZ.parse(d))
  .handler(async ({ data: a, context }) => {
    const ctx = context as unknown as Ctx;
    const db = ctx.supabase;
    const { data: staff } = await db.rpc("is_staff", { _user_id: ctx.userId });
    if (!staff) throw new Error("A Respira é para a equipe da clínica");
    const conflito = (m: string) => (/agendamentos_(paciente_)?sem_conflito/.test(m) ? "Esse paciente já tem atendimento nesse horário. Peça outro à Respira." : m);
    if (a.tipo !== "agendar" && a.tipo !== "remarcar" && a.tipo !== "cancelar") {
      const { executarExtra } = await import("@/server/respira-extra.server");
      const msg = await executarExtra(ctx, { ...a, id: "", resumo: "" } as AcaoRespira);
      return { ok: true as const, mensagem: msg ?? "Feito ✅", agendamento_id: null as string | null };
    }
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
