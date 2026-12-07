import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { dispatchDueMessages } from "@/server/dispatcher.server";

// Chamado a cada 5 minutos pelo GitHub Actions (.github/workflows/dispatch-whatsapp.yml).
export const Route = createFileRoute("/api/public/jobs/dispatch-whatsapp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        try {
          return Response.json({ success: true, ...(await dispatchDueMessages()) });
        } catch (e) {
          console.error("dispatch failure", e instanceof Error ? e.message : e);
          return Response.json({ success: false }, { status: 500 });
        }
      },
    },
  },
});
