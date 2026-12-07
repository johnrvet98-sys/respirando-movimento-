import { createFileRoute } from "@tanstack/react-router";
import { normalizePhoneBR } from "@/lib/format";

// Webhook da Meta (WhatsApp Cloud API).
// GET  → verificação do endpoint (hub.challenge) com WHATSAPP_VERIFY_TOKEN.
// POST → mensagens recebidas e status de entrega, assinados com META_APP_SECRET.

type WaMessage = {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
};
type WaStatus = { id: string; status: string; errors?: { title?: string; message?: string }[] };
type WaPayload = {
  entry?: {
    changes?: {
      value?: {
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: WaMessage[];
        statuses?: WaStatus[];
      };
    }[];
  }[];
};

function textoDa(m: WaMessage): string {
  return (
    m.text?.body ??
    m.button?.text ??
    m.interactive?.button_reply?.title ??
    m.interactive?.list_reply?.title ??
    `[${m.type}]`
  );
}

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const expected = process.env["WHATSAPP_VERIFY_TOKEN"];
        if (
          expected &&
          url.searchParams.get("hub.mode") === "subscribe" &&
          url.searchParams.get("hub.verify_token") === expected
        ) {
          return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
        }
        return new Response("Forbidden", { status: 403 });
      },

      POST: async ({ request }) => {
        const raw = await request.text();
        const { verifyMetaSignature } = await import("@/server/whatsapp.server");
        if (!verifyMetaSignature(raw, request.headers.get("x-hub-signature-256"))) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: WaPayload;
        try {
          payload = JSON.parse(raw) as WaPayload;
        } catch {
          return new Response("Bad request", { status: 400 });
        }

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        for (const entry of payload.entry ?? []) {
          for (const change of entry.changes ?? []) {
            const v = change.value;
            if (!v) continue;
            const nomes = new Map((v.contacts ?? []).map((c) => [c.wa_id ?? "", c.profile?.name ?? ""]));

            for (const m of v.messages ?? []) {
              const tel = normalizePhoneBR(m.from);
              if (!tel || !m.id) continue;
              const { error } = await db.rpc("registrar_whatsapp_recebido", {
                _telefone_e164: tel,
                _nome: nomes.get(m.from) ?? "",
                _corpo: textoDa(m).slice(0, 4000),
                _tipo: m.type,
                _wa_message_id: m.id,
              });
              if (error) console.error("webhook: falha ao registrar mensagem", error.message);
            }

            for (const st of v.statuses ?? []) {
              if (!st.id) continue;
              await db
                .from("whatsapp_mensagens")
                .update({ status: st.status, ...(st.errors?.length ? { erro: st.errors[0]?.message ?? st.errors[0]?.title ?? null } : {}) })
                .eq("wa_message_id", st.id);
            }
          }
        }
        // A Meta exige 200 rápido; erros individuais ficam nos logs.
        return Response.json({ ok: true });
      },
    },
  },
});
