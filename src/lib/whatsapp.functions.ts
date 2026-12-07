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
