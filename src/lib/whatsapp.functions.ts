// Server functions — este módulo vai para o navegador; tudo que é só do servidor
// (service role, credenciais da Meta) é importado dinamicamente dentro do handler.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function exigirStaff(ctx: { supabase: unknown; userId: string }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (ctx.supabase as any).rpc("is_staff", { _user_id: ctx.userId });
  if (!data) throw new Error("Sem permissão");
}

/** Envio manual (CRM, conversa, ficha do paciente). */
export const enviarWhatsApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        telefone: z.string().min(8).max(30),
        texto: z.string().trim().min(1).max(4000),
        leadId: z.string().uuid().nullable().optional(),
        pacienteId: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await exigirStaff(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { enviarEGravar } = await import("@/server/whatsapp.server");
    const r = await enviarEGravar(supabaseAdmin, {
      telefone: data.telefone,
      texto: data.texto,
      leadId: data.leadId ?? null,
      pacienteId: data.pacienteId ?? null,
      enviadoPor: context.userId,
    });
    return r.ok ? { ok: true as const, provider: r.provider } : { ok: false as const, error: r.error };
  });

export const testarConexaoWhatsApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirStaff(context);
    const { metaTestConnection } = await import("@/server/whatsapp.server");
    const configurado = {
      token: Boolean(process.env["WHATSAPP_ACCESS_TOKEN"]),
      phoneNumberId: Boolean(process.env["WHATSAPP_PHONE_NUMBER_ID"]),
      appSecret: Boolean(process.env["META_APP_SECRET"]),
      verifyToken: Boolean(process.env["WHATSAPP_VERIFY_TOKEN"]),
      cron: Boolean(process.env["CRON_SECRET"]),
    };
    if (!configurado.token || !configurado.phoneNumberId) return { configurado, conexao: null };
    return { configurado, conexao: await metaTestConnection() };
  });

/** Roda a fila agora (botão em WhatsApp → Fila), além do agendador automático. */
export const processarFilaAgora = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirStaff(context);
    const { dispatchDueMessages } = await import("@/server/dispatcher.server");
    return dispatchDueMessages();
  });

/** Status e QR do WhatsApp por QR Code (gateway na Railway). */
export const statusWhatsAppQr = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirStaff(context);
    const { chamarGateway, configGateway } = await import("@/server/whatsapp.server");
    if (!(await configGateway())) return { configurado: false as const };
    try {
      const r = await chamarGateway("/api/status");
      if (!r.ok) return { configurado: true as const, online: false as const, erro: `Gateway respondeu ${r.status}` };
      return {
        configurado: true as const,
        online: true as const,
        status: String(r.corpo["status"] ?? "desconectado"),
        qr: typeof r.corpo["qr"] === "string" ? (r.corpo["qr"] as string) : null,
        numero: typeof r.corpo["numero"] === "string" ? (r.corpo["numero"] as string) : null,
      };
    } catch (e) {
      return { configurado: true as const, online: false as const, erro: e instanceof Error ? e.message : "Gateway indisponível" };
    }
  });

/** Desconecta o número atual (gera um QR novo para trocar de aparelho). Só administradores. */
export const desconectarWhatsAppQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!data) throw new Error("Só administradores podem desconectar o WhatsApp");
    const { chamarGateway } = await import("@/server/whatsapp.server");
    const r = await chamarGateway("/api/desconectar", { method: "POST", body: {} });
    return { ok: r.ok };
  });
