// SOMENTE SERVIDOR — worker da fila de WhatsApp (mesmo desenho do Notify):
// trava as mensagens vencidas, revalida o agendamento e envia no máximo uma vez.
import { firstName, fmtDate, fmtTime, renderTemplate } from "@/lib/format";
import { enviarEGravar } from "./whatsapp.server";

const MAX_ATTEMPTS = 3;

export async function dispatchDueMessages() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: s, error: sErr } = await db.from("clinic_settings").select("*").eq("id", 1).single();
  if (sErr || !s) throw new Error("Configurações indisponíveis");

  const { data: claimed, error } = await db.rpc("claim_due_messages", { _limit: 25 });
  if (error) throw new Error(error.message);

  const summary = { claimed: claimed?.length ?? 0, sent: 0, simulated: 0, skipped: 0, cancelled: 0, failed: 0 };

  for (const msg of claimed ?? []) {
    const finish = async (status: string, patch: Record<string, unknown>, detail: string, provider?: string) => {
      await db.from("message_queue").update({ status, ...patch }).eq("id", msg.id);
      await db.from("message_logs").insert({ message_id: msg.id, attempt: msg.attempts, status, provider: provider ?? null, detail });
    };

    let texto = "";
    let templateName: string | null = null;
    let params: string[] = [];
    let telefone = msg.telefone_e164;

    if (msg.tipo === "lembrete_consulta") {
      const { data: a } = await db
        .from("agendamentos")
        .select("id, inicio, status, paciente_id, pacientes(nome, telefone_e164, consentimento_whatsapp_at), profissionais(nome), servicos(nome)")
        .eq("id", msg.agendamento_id ?? "")
        .maybeSingle();
      const pac = a?.pacientes as { nome: string; telefone_e164: string | null; consentimento_whatsapp_at: string | null } | null;
      if (!a || !["agendado", "confirmado"].includes(a.status) || new Date(a.inicio).getTime() <= Date.now()) {
        summary.cancelled++;
        await finish("cancelled", { last_error: "Agendamento não está mais ativo" }, "Revalidação: agendamento cancelado/passado");
        continue;
      }
      if (!s.lembrete_ativo) {
        summary.skipped++;
        await finish("skipped", { last_error: "Lembretes desativados" }, "Lembretes desativados");
        continue;
      }
      if (!pac?.consentimento_whatsapp_at) {
        summary.skipped++;
        await finish("skipped", { last_error: "Paciente sem autorização para WhatsApp" }, "Sem consentimento registrado");
        continue;
      }
      telefone = pac.telefone_e164 ?? telefone;
      const prof = (a.profissionais as { nome: string } | null)?.nome ?? "";
      const servico = (a.servicos as { nome: string } | null)?.nome ?? "atendimento";
      const diaLocal = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(d);
      const hojeL = diaLocal(new Date());
      const diaAg = diaLocal(new Date(a.inicio));
      const amanhaL = diaLocal(new Date(Date.now() + 86400000));
      const quando = diaAg === hojeL ? "hoje" : diaAg === amanhaL ? "amanhã" : `no dia ${fmtDate(a.inicio).slice(0, 5)}`;
      const vars = { paciente: firstName(pac.nome), clinica: s.nome, data: fmtDate(a.inicio), hora: fmtTime(a.inicio), profissional: prof, servico, quando };
      texto = renderTemplate(s.lembrete_texto, vars);
      templateName = s.lembrete_template_name;
      params = [vars.paciente, vars.data, vars.hora, vars.profissional];
    } else if (msg.tipo === "boas_vindas") {
      const { data: lead } = await db.from("leads").select("nome, primeira_resposta_em").eq("id", msg.lead_id ?? "").maybeSingle();
      // Boas-vindas só faz sentido logo após o primeiro contato e se a equipe ainda não respondeu.
      const atrasada = Date.now() - new Date(msg.scheduled_for).getTime() > 2 * 3600000;
      if (!lead || lead.primeira_resposta_em || atrasada) {
        summary.skipped++;
        const motivo = !lead ? "Lead removido" : lead.primeira_resposta_em ? "Equipe já respondeu" : "Passou do tempo (mais de 2 h)";
        await finish("skipped", { last_error: motivo }, motivo);
        continue;
      }
      texto = renderTemplate(s.boas_vindas_texto, { nome: firstName(lead?.nome), clinica: s.nome });
      // Responde dentro da janela de 24 h aberta pelo próprio contato, então texto livre é permitido.
      templateName = s.boas_vindas_template_name;
      params = [firstName(lead?.nome)];
    } else {
      texto = msg.corpo_preview ?? "";
    }

    if (!telefone) {
      summary.skipped++;
      await finish("skipped", { last_error: "Sem telefone" }, "Sem telefone válido");
      continue;
    }

    const r = await enviarEGravar(db, {
      telefone,
      texto,
      leadId: msg.lead_id,
      pacienteId: msg.paciente_id,
      templateName,
      templateParams: params,
    });

    if (r.ok) {
      const sim = r.provider === "simulated";
      if (sim) summary.simulated++;
      else summary.sent++;
      await finish(
        sim ? "simulated" : "sent",
        { provider: r.provider, provider_message_id: r.providerMessageId, sent_at: new Date().toISOString(), last_error: null, corpo_preview: texto },
        sim ? "Simulado (nenhum WhatsApp real enviado)" : "Aceito pela Meta",
        r.provider,
      );
    } else if (r.retryable && msg.attempts < MAX_ATTEMPTS) {
      await finish("pending", { last_error: r.error, scheduled_for: new Date(Date.now() + 5 * 60_000).toISOString() }, `Falha temporária: ${r.error}`, r.provider);
    } else {
      summary.failed++;
      await finish("failed", { last_error: r.error, corpo_preview: texto }, r.error, r.provider);
    }
  }
  return summary;
}
