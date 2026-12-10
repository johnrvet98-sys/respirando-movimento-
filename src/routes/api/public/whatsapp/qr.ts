import { createFileRoute } from "@tanstack/react-router";
import { normalizePhoneBR } from "@/lib/format";

// Mensagens recebidas pelo gateway de QR Code (Railway) chegam aqui.
// Autenticação: Authorization: Bearer <WHATSAPP_QR_SENHA> (a mesma senha do gateway).
type Evento = { id?: string; telefone?: string; nome?: string | null; texto?: string; deMim?: boolean };

export const Route = createFileRoute("/api/public/whatsapp/qr")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { configGateway } = await import("@/server/whatsapp.server");
        const g = await configGateway();
        const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
        if (!g) return new Response("Not configured", { status: 503 });

        const { createHash, timingSafeEqual } = await import("node:crypto");
        const h = (v: string) => createHash("sha256").update(v, "utf8").digest();
        if (!timingSafeEqual(h(token), h(g.senha))) return new Response("Unauthorized", { status: 401 });

        let ev: Evento;
        try {
          ev = (await request.json()) as Evento;
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        const tel = normalizePhoneBR(ev.telefone ?? "");
        const texto = String(ev.texto ?? "").slice(0, 4000);
        if (!tel || !texto) return Response.json({ ok: true, ignorada: true });

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        if (ev.deMim) {
          // Resposta enviada direto pelo celular da clínica: entra na conversa e conta como resposta no CRM.
          const { error } = await db.rpc("registrar_whatsapp_enviado_celular", {
            _telefone_e164: tel,
            _corpo: texto,
            _wa_message_id: `qr:${String(ev.id ?? crypto.randomUUID()).slice(0, 120)}`,
          });
          if (error) {
            console.error("qr webhook (celular):", error.message);
            return Response.json({ ok: false }, { status: 500 });
          }
          return Response.json({ ok: true });
        }
        const { error } = await db.rpc("registrar_whatsapp_recebido", {
          _telefone_e164: tel,
          _nome: String(ev.nome ?? "").slice(0, 120),
          _corpo: texto,
          _tipo: "text",
          _wa_message_id: `qr:${String(ev.id ?? crypto.randomUUID()).slice(0, 120)}`,
        });
        if (error) {
          console.error("qr webhook:", error.message);
          return Response.json({ ok: false }, { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
