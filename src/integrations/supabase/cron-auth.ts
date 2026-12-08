// Autentica chamadas do agendador: GitHub Actions (Bearer CRON_SECRET) ou o gateway do WhatsApp (Bearer senha do gateway).
export async function authenticateCronRequest(request: Request): Promise<Response | null> {
  const currentSecret = process.env["CRON_SECRET"];
  const previousSecret = process.env["CRON_SECRET_PREVIOUS"];
  if (!currentSecret) return new Response("Server configuration error", { status: 500 });

  const match = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "");
  const token = match?.[1];
  if (!token) return new Response("Unauthorized", { status: 401 });

  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  const provided = digest(token);
  const ok =
    timingSafeEqual(provided, digest(currentSecret)) ||
    timingSafeEqual(provided, digest(previousSecret ?? currentSecret));
  if (ok) return null;
  // O gateway do WhatsApp (Railway) também dispara a fila a cada minuto, com a própria senha.
  const { configGateway } = await import("@/server/whatsapp.server");
  const g = await configGateway().catch(() => null);
  if (g?.senha && timingSafeEqual(provided, digest(g.senha))) return null;
  return new Response("Unauthorized", { status: 401 });
}
