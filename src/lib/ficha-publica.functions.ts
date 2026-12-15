// Ficha que o paciente preenche pelo link (sem login). O acesso é pelo token
// aleatório do link, validado no servidor com a chave de serviço.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

export const tokenFichaPublica = z.string().regex(/^[a-f0-9]{48}$/);
const Token = z.object({ token: tokenFichaPublica });

export const carregarFichaPublica = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => Token.parse(d))
  .handler(async ({ data }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await db
      .from("avaliacao_links")
      .select("id, expira_em, usado_em, avaliacao_id, nome_destinatario, avaliacao_modelos(nome, descricao, estrutura, ativo, updated_at)")
      .eq("token", data.token)
      .maybeSingle();
    if (error) throw new Error("Não foi possível consultar a ficha agora.");
    if (!link) return { status: "invalido" as const };
    if (link.usado_em) {
      if (link.avaliacao_id) return { status: "respondido" as const };
      return { status: "processando" as const };
    }
    if (new Date(link.expira_em).getTime() < Date.now()) return { status: "expirado" as const };
    const m = link.avaliacao_modelos as { nome: string; descricao: string | null; estrutura: unknown; ativo: boolean; updated_at: string } | null;
    if (!m || !m.ativo) return { status: "invalido" as const };
    const { data: s } = await db.from("clinic_settings").select("nome").eq("id", 1).single();
    return {
      status: "ok" as const,
      clinica: s?.nome ?? "Clínica",
      nome: link.nome_destinatario,
      modelo: { nome: m.nome, descricao: m.descricao, estrutura: m.estrutura as never, ...(m.updated_at ? { versao: m.updated_at } : {}) },
    };
  });

export const enviarFichaPublica = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Token.extend({ respostas: z.record(z.string(), z.unknown()), versaoModelo: z.string().datetime({ offset: true }).optional() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { parseEstrutura, sanitizarRespostas, camposFaltando } = await import("@/lib/avaliacao");

    const { data: link, error: erroConsulta } = await db
      .from("avaliacao_links")
      .select("modelo_id, expira_em, usado_em, avaliacao_id, avaliacao_modelos(estrutura, ativo, updated_at)")
      .eq("token", data.token)
      .maybeSingle();
    if (erroConsulta) throw new Error("Não foi possível consultar a ficha agora.");
    if (link?.avaliacao_id) return { ok: true as const };
    if (link?.usado_em) return { ok: false as const, conferir: true as const };
    if (!link || new Date(link.expira_em).getTime() <= Date.now()) {
      return { ok: false as const, error: "Este link não está mais disponível." };
    }
    const modelo = link.avaliacao_modelos;
    if (!modelo?.ativo) return { ok: false as const, error: "Ficha não encontrada." };
    if (data.versaoModelo && data.versaoModelo !== modelo.updated_at) {
      return { ok: false as const, modeloAlterado: true as const, error: "A ficha foi atualizada. Reabra o link e revise a nova versão." };
    }

    const secoes = parseEstrutura(modelo.estrutura);
    const respostas = sanitizarRespostas(secoes, data.respostas);
    const faltando = camposFaltando(secoes, respostas);
    if (faltando.length) return { ok: false as const, error: `Preencha: ${faltando.join(", ")}` };

    const { data: resultado, error } = await db.rpc("registrar_ficha_publica", {
      _token: data.token,
      _modelo: link.modelo_id,
      _estrutura_original: modelo.estrutura,
      _modelo_snapshot: secoes as unknown as Json,
      _respostas: respostas as Json,
    });
    if (error) throw new Error("Não foi possível confirmar o envio agora.");
    switch (resultado) {
      case "salvo":
      case "respondido":
        return { ok: true as const };
      case "processando":
        return { ok: false as const, conferir: true as const };
      case "modelo_alterado":
        return { ok: false as const, modeloAlterado: true as const, error: "A ficha foi atualizada. Reabra o link e revise a nova versão." };
      case "sem_paciente":
        return { ok: false as const, error: "Link sem paciente vinculado. Fale com a clínica." };
      case "indisponivel":
        return { ok: false as const, error: "Este link não está mais disponível." };
      default:
        throw new Error("Não foi possível confirmar o envio agora.");
    }
  });
