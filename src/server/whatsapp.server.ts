// SOMENTE SERVIDOR — provedores de WhatsApp (mesmo padrão do Notify).
// "simulated": não envia nada, só registra. "meta_cloud": WhatsApp Business Cloud API oficial.

import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizePhoneBR } from "@/lib/format";

const GRAPH_VERSION = "v21.0";

export type SendInput = {
  to: string;
  /** Texto livre — a Meta só aceita até 24 h depois da última mensagem do contato. */
  body: string;
  /** Template aprovado na Meta, obrigatório para iniciar conversa (ex.: lembrete). */
  templateName?: string | null;
  templateLanguage?: string | null;
  templateParams?: string[];
};

export type SendResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; error: string; retryable: boolean };

export interface WhatsAppProvider {
  name: "simulated" | "meta_cloud" | "qr_code";
  send(input: SendInput): Promise<SendResult>;
}

function readCreds() {
  const accessToken = process.env["WHATSAPP_ACCESS_TOKEN"];
  const phoneNumberId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
  if (!accessToken) return { error: "WHATSAPP_ACCESS_TOKEN não configurado" } as const;
  if (!phoneNumberId) return { error: "WHATSAPP_PHONE_NUMBER_ID não configurado" } as const;
  return { accessToken, phoneNumberId } as const;
}

const simulatedProvider: WhatsAppProvider = {
  name: "simulated",
  async send() {
    return { ok: true, providerMessageId: `sim_${crypto.randomUUID()}` };
  },
};

const metaProvider: WhatsAppProvider = {
  name: "meta_cloud",
  async send(input) {
    const c = readCreds();
    if ("error" in c) return { ok: false, retryable: false, error: c.error ?? "Credenciais ausentes" };
    const to = normalizePhoneBR(input.to);
    if (!to) return { ok: false, retryable: false, error: "Telefone inválido" };

    const payload = input.templateName
      ? {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: input.templateName,
            language: { code: input.templateLanguage || "pt_BR" },
            components: input.templateParams?.length
              ? [{ type: "body", parameters: input.templateParams.map((text) => ({ type: "text", text })) }]
              : [],
          },
        }
      : { messaging_product: "whatsapp", to, type: "text", text: { preview_url: true, body: input.body } };

    try {
      const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${c.phoneNumberId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${c.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        messages?: { id?: string }[];
        error?: { code?: number; message?: string };
      };
      if (!res.ok) {
        const code = String(body.error?.code ?? res.status);
        let error = body.error?.message || `Falha ${res.status} na Meta`;
        if (code === "131047") error = "Fora da janela de 24 h: use um template aprovado para iniciar a conversa.";
        const retryable = res.status >= 500 || res.status === 429 || ["130429", "131048", "131049", "368"].includes(code);
        return { ok: false, retryable, error };
      }
      const id = body.messages?.[0]?.id;
      return id ? { ok: true, providerMessageId: id } : { ok: false, retryable: true, error: "Resposta sem id da mensagem" };
    } catch (e) {
      return { ok: false, retryable: true, error: e instanceof Error ? e.message : "Erro de rede" };
    }
  },
};

// ---- WhatsApp por QR Code (gateway na Railway, kit do G&P Notify) ----
// URL e senha do gateway ficam na tabela app_secrets (só o servidor lê).
let cacheGateway: { url: string; senha: string; em: number } | null = null;

export async function configGateway(): Promise<{ url: string; senha: string } | null> {
  if (cacheGateway && Date.now() - cacheGateway.em < 60_000) return cacheGateway;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("app_secrets").select("chave, valor").in("chave", ["WHATSAPP_QR_URL", "WHATSAPP_QR_SENHA"]);
  const m = new Map((data ?? []).map((r) => [r.chave, r.valor]));
  const url = (m.get("WHATSAPP_QR_URL") ?? "").replace(/\/+$/, "");
  const senha = m.get("WHATSAPP_QR_SENHA") ?? "";
  if (!url || !senha) return null;
  cacheGateway = { url, senha, em: Date.now() };
  return cacheGateway;
}

export async function chamarGateway(caminho: string, init?: { method?: string; body?: unknown }) {
  const g = await configGateway();
  if (!g) throw new Error("Gateway do WhatsApp não configurado");
  const res = await fetch(`${g.url}${caminho}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${g.senha}`, "Content-Type": "application/json" },
    ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    signal: AbortSignal.timeout(70_000),
  });
  const corpo = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, ok: res.ok, corpo };
}

const qrProvider: WhatsAppProvider = {
  name: "qr_code",
  async send(input) {
    const to = normalizePhoneBR(input.to);
    if (!to) return { ok: false, retryable: false, error: "Telefone inválido" };
    try {
      const r = await chamarGateway("/api/enviar", { method: "POST", body: { telefone: to, texto: input.body } });
      if (r.ok) return { ok: true, providerMessageId: `qr_${crypto.randomUUID()}` };
      const erro = String(r.corpo["erro"] ?? `Falha ${r.status} no gateway`);
      // 503 = WhatsApp desconectado / envio travado: tenta de novo mais tarde.
      return { ok: false, retryable: r.status >= 500 || r.status === 429, error: erro };
    } catch (e) {
      return { ok: false, retryable: true, error: e instanceof Error ? e.message : "Gateway indisponível" };
    }
  },
};

export function getProvider(name: string): WhatsAppProvider {
  if (name === "meta_cloud") return metaProvider;
  if (name === "qr_code") return qrProvider;
  return simulatedProvider;
}

export async function metaTestConnection(): Promise<{ ok: true; numero: string; nome: string | null } | { ok: false; error: string }> {
  const c = readCreds();
  if ("error" in c) return { ok: false, error: c.error ?? "Credenciais ausentes" };
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${c.phoneNumberId}?fields=display_phone_number,verified_name`,
      { headers: { Authorization: `Bearer ${c.accessToken}` } },
    );
    const body = (await res.json()) as { display_phone_number?: string; verified_name?: string; error?: { message?: string } };
    if (!res.ok) return { ok: false, error: body.error?.message || `Falha ${res.status}` };
    return { ok: true, numero: body.display_phone_number ?? "", nome: body.verified_name ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erro de rede" };
  }
}

/** Valida o cabeçalho X-Hub-Signature-256 enviado pela Meta. */
export function verifyMetaSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env["META_APP_SECRET"];
  if (!secret || !header) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

/**
 * Envia agora (respeitando provedor, chave geral e modo teste) e grava a conversa.
 * Usado pelo worker e pelo envio manual do CRM.
 */
export async function enviarEGravar(
  db: Db,
  args: {
    telefone: string;
    texto: string;
    leadId?: string | null;
    pacienteId?: string | null;
    enviadoPor?: string | null;
    templateName?: string | null;
    templateParams?: string[];
  },
): Promise<SendResult & { provider: string }> {
  const { data: s, error } = await db.from("clinic_settings").select("*").eq("id", 1).single();
  if (error || !s) return { ok: false, retryable: true, error: "Configurações indisponíveis", provider: "-" };

  const provider = getProvider(s.whatsapp_provider);
  if (!s.whatsapp_envio_ativo && provider.name !== "simulated") {
    return { ok: false, retryable: false, error: "Envio de WhatsApp desativado nas configurações", provider: provider.name };
  }
  const destino = s.whatsapp_modo_teste && s.whatsapp_numero_teste ? s.whatsapp_numero_teste : args.telefone;
  const e164 = normalizePhoneBR(destino);
  if (!e164) return { ok: false, retryable: false, error: "Telefone inválido", provider: provider.name };

  const result = await provider.send({
    to: e164,
    body: args.texto,
    templateName: args.templateName ?? null,
    templateLanguage: s.whatsapp_template_language,
    ...(args.templateParams ? { templateParams: args.templateParams } : {}),
  });

  await db.from("whatsapp_mensagens").insert({
    lead_id: args.leadId ?? null,
    paciente_id: args.pacienteId ?? null,
    direcao: "out",
    telefone_e164: normalizePhoneBR(args.telefone) ?? e164,
    corpo: args.texto + (s.whatsapp_modo_teste && s.whatsapp_numero_teste ? `\n\n[modo teste → ${e164}]` : ""),
    tipo: args.templateName && provider.name === "meta_cloud" ? "template" : "text",
    wa_message_id: result.ok ? result.providerMessageId : null,
    status: result.ok ? (provider.name === "simulated" ? "simulated" : "sent") : "failed",
    erro: result.ok ? null : result.error,
    enviado_por: args.enviadoPor ?? null,
    origem: args.enviadoPor ? "sistema" : "automatica",
  });

  if (result.ok && args.leadId) {
    await db.from("leads").update({ ultima_interacao_at: new Date().toISOString(), nao_lidas: 0 }).eq("id", args.leadId);
    await db.from("lead_atividades").insert({
      lead_id: args.leadId,
      tipo: "whatsapp_out",
      descricao: args.texto.slice(0, 300),
      created_by: args.enviadoPor ?? null,
    });
  }
  return { ...result, provider: provider.name };
}
