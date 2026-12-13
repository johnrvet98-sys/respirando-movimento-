// Agendamento online (página pública /agendar). Tudo validado no servidor com a chave de serviço.
// O pedido entra como "solicitado" e só vira agendamento depois que a clínica aprova.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dadosAgendamentoOnline = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [configuracao, servicos, profissionais, horarios] = await Promise.all([
    db.from("clinic_settings").select("nome, telefone, endereco, agendamento_online_ativo, agendamento_dias_max").eq("id", 1).single(),
    db.from("servicos").select("id, nome, descricao, duracao_min, valor").eq("ativo", true).eq("agendamento_online", true).order("nome"),
    db.from("profissionais").select("id, nome, especialidade, cor").eq("ativo", true).order("nome"),
    db.from("profissional_horarios").select("profissional_id"),
  ]);
  const s = configuracao.data;
  if (configuracao.error || !s || (s.agendamento_online_ativo && (servicos.error || profissionais.error || horarios.error))) {
    throw new Error("Não foi possível consultar o agendamento online.");
  }
  const comHorario = new Set((horarios.data ?? []).map((h) => h.profissional_id));
  return {
    ativo: s.agendamento_online_ativo,
    clinica: { nome: s.nome, telefone: s.telefone, endereco: s.endereco },
    diasMax: s.agendamento_dias_max ?? 30,
    servicos: servicos.data ?? [],
    profissionais: (profissionais.data ?? []).filter((p) => comHorario.has(p.id)),
  };
});

async function calcularLivres(servicoId: string, profissionalId: string | null, data: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { horariosLivres } = await import("@/lib/slots");
  const { addDaysISO, localToISO, todayISO } = await import("@/lib/format");

  const { data: s, error: erroConfiguracao } = await db.from("clinic_settings").select("agendamento_online_ativo, agendamento_antecedencia_horas, agendamento_dias_max").eq("id", 1).single();
  if (erroConfiguracao) throw new Error("Não foi possível consultar o agendamento online.");
  if (!s?.agendamento_online_ativo) return { servico: null, slots: [] };
  if (data < todayISO() || data > addDaysISO(todayISO(), s.agendamento_dias_max)) return { servico: null, slots: [] };

  const { data: servico, error: erroServico } = await db.from("servicos").select("id, nome, duracao_min").eq("id", servicoId).eq("ativo", true).eq("agendamento_online", true).maybeSingle();
  if (erroServico) throw new Error("Não foi possível consultar o serviço.");
  if (!servico) return { servico: null, slots: [] };

  let qProf = db.from("profissionais").select("id, nome").eq("ativo", true);
  if (profissionalId) qProf = qProf.eq("id", profissionalId);
  const { data: profs, error: erroProfissionais } = await qProf;
  if (erroProfissionais) throw new Error("Não foi possível consultar os profissionais.");
  const ids = (profs ?? []).map((p) => p.id);
  if (ids.length === 0) return { servico, slots: [] };

  const [janelas, ocupados] = await Promise.all([
    db.from("profissional_horarios").select("profissional_id, dia_semana, inicio, fim").in("profissional_id", ids),
    db
      .from("agendamentos")
      .select("profissional_id, inicio, fim")
      .in("profissional_id", ids)
      .neq("status", "cancelado")
      .lt("inicio", localToISO(addDaysISO(data, 1), "00:00"))
      .gt("fim", localToISO(data, "00:00")),
  ]);
  if (janelas.error || ocupados.error) throw new Error("Não foi possível consultar a disponibilidade.");
  const slots = horariosLivres({
    data,
    duracaoMin: servico.duracao_min,
    janelas: janelas.data ?? [],
    ocupados: ocupados.data ?? [],
    agora: new Date(),
    antecedenciaMin: s.agendamento_antecedencia_horas * 60,
  });
  const nome = new Map((profs ?? []).map((p) => [p.id, p.nome]));
  return { servico, slots: slots.map((x) => ({ ...x, profissional_nome: nome.get(x.profissional_id) ?? "" })) };
}

export const horariosDisponiveis = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ servicoId: z.string().uuid(), profissionalId: z.string().uuid().nullable(), data: Data }).parse(d))
  .handler(async ({ data }) => {
    const r = await calcularLivres(data.servicoId, data.profissionalId, data.data);
    // Sem preferência: um horário por início (o primeiro profissional livre).
    if (data.profissionalId) return r.slots;
    const vistos = new Set<string>();
    return r.slots.filter((x) => {
      if (vistos.has(x.inicio)) return false;
      vistos.add(x.inicio);
      return true;
    });
  });

export const solicitarAgendamento = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        servicoId: z.string().uuid(),
        profissionalId: z.string().uuid(),
        inicio: z.string().datetime(),
        nome: z.string().trim().min(3).max(120),
        telefone: z.string().trim().min(8).max(30),
        email: z.string().trim().email().max(160).optional().or(z.literal("")),
        nascimento: Data.optional().or(z.literal("")),
        observacoes: z.string().trim().max(500).optional(),
        consentimento: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { normalizePhoneBR, todayISO } = await import("@/lib/format");

    const tel = normalizePhoneBR(data.telefone);
    if (!tel) return { ok: false as const, error: "Celular inválido. Use DDD + número." };

    // O horário ainda precisa estar livre para esse profissional.
    const dia = todayISO(new Date(data.inicio));
    const livres = await calcularLivres(data.servicoId, data.profissionalId, dia);
    const slot = livres.slots.find((s) => s.inicio === new Date(data.inicio).toISOString() && s.profissional_id === data.profissionalId);
    if (!livres.servico || !slot) return { ok: false as const, conflito: true, error: "Esse horário acabou de ser ocupado. Escolha outro." };

    // Evita abuso: no máximo 3 pedidos pendentes por celular.
    const pacienteExistente = await db.from("pacientes").select("id, consentimento_whatsapp_at").eq("telefone_e164", tel).order("created_at").limit(1).maybeSingle();
    if (pacienteExistente.error) return { ok: false as const, error: "Não foi possível consultar seus dados. Tente novamente." };
    let pac = pacienteExistente.data;
    if (pac) {
      const { count, error } = await db.from("agendamentos").select("id", { count: "exact", head: true }).eq("paciente_id", pac.id).eq("status", "solicitado");
      if (error) return { ok: false as const, error: "Não foi possível consultar seus pedidos. Tente novamente." };
      if ((count ?? 0) >= 3) return { ok: false as const, error: "Você já tem pedidos aguardando confirmação. A clínica vai entrar em contato." };
      if (data.consentimento && !pac.consentimento_whatsapp_at) await db.from("pacientes").update({ consentimento_whatsapp_at: new Date().toISOString() }).eq("id", pac.id);
    } else {
      const { data: novo, error } = await db
        .from("pacientes")
        .insert({
          nome: data.nome,
          telefone: data.telefone,
          telefone_e164: tel,
          email: data.email || null,
          data_nascimento: data.nascimento || null,
          origem: "site",
          consentimento_whatsapp_at: data.consentimento ? new Date().toISOString() : null,
        })
        .select("id, consentimento_whatsapp_at")
        .single();
      if (error || !novo) return { ok: false as const, error: "Não foi possível registrar seus dados. Tente novamente." };
      pac = novo;
    }

    const fim = new Date(new Date(data.inicio).getTime() + livres.servico.duracao_min * 60_000).toISOString();
    const { error } = await db.from("agendamentos").insert({
      paciente_id: pac.id,
      profissional_id: data.profissionalId,
      servico_id: data.servicoId,
      inicio: new Date(data.inicio).toISOString(),
      fim,
      status: "solicitado",
      observacoes: ["Pedido feito pelo agendamento online.", data.observacoes].filter(Boolean).join(" "),
    });
    if (error) {
      const conflito = error.message.includes("agendamentos_sem_conflito");
      return { ok: false as const, conflito, error: conflito ? "Esse horário acabou de ser ocupado. Escolha outro." : "Não foi possível agendar. Tente novamente." };
    }
    return { ok: true as const, profissional: slot.profissional_nome, servico: livres.servico.nome };
  });
