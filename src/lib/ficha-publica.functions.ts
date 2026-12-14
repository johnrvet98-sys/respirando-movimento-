// Ficha que o paciente preenche pelo link (sem login). O acesso é pelo token
// aleatório do link, validado no servidor com a chave de serviço.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const tokenFichaPublica = z.string().regex(/^[a-f0-9]{48}$/);
const Token = z.object({ token: tokenFichaPublica });

export const carregarFichaPublica = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => Token.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await db
      .from("avaliacao_links")
      .select("id, expira_em, usado_em, avaliacao_id, nome_destinatario, avaliacao_modelos(nome, descricao, estrutura, ativo)")
      .eq("token", data.token)
      .maybeSingle();
    if (error) throw new Error("Não foi possível consultar a ficha agora.");
    if (!link) return { status: "invalido" as const };
    if (link.usado_em) {
      if (link.avaliacao_id) return { status: "respondido" as const };
      return { status: "processando" as const };
    }
    if (new Date(link.expira_em).getTime() < Date.now()) return { status: "expirado" as const };
    const m = link.avaliacao_modelos as { nome: string; descricao: string | null; estrutura: unknown; ativo: boolean } | null;
    if (!m || !m.ativo) return { status: "invalido" as const };
    const { data: s } = await db.from("clinic_settings").select("nome").eq("id", 1).single();
    return {
      status: "ok" as const,
      clinica: s?.nome ?? "Clínica",
      nome: link.nome_destinatario,
      modelo: { nome: m.nome, descricao: m.descricao, estrutura: m.estrutura as never },
    };
  });

export const enviarFichaPublica = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Token.extend({ respostas: z.record(z.string(), z.unknown()) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { parseEstrutura, sanitizarRespostas, camposFaltando } = await import("@/lib/avaliacao");

    const { data: link } = await db
      .from("avaliacao_links")
      .select("id, modelo_id, paciente_id, lead_id, nome_destinatario, expira_em, usado_em, avaliacao_modelos(nome, estrutura)")
      .eq("token", data.token)
      .maybeSingle();
    if (!link || link.usado_em || new Date(link.expira_em).getTime() < Date.now()) {
      return { ok: false as const, error: "Este link não está mais disponível." };
    }
    const m = link.avaliacao_modelos as { nome: string; estrutura: unknown } | null;
    if (!m) return { ok: false as const, error: "Ficha não encontrada." };

    const secoes = parseEstrutura(m.estrutura);
    const respostas = sanitizarRespostas(secoes, data.respostas);
    const faltando = camposFaltando(secoes, respostas);
    if (faltando.length) return { ok: false as const, error: `Preencha: ${faltando.join(", ")}` };

    // Trava o link antes de gravar para não aceitar dois envios.
    const { data: lock } = await db
      .from("avaliacao_links")
      .update({ usado_em: new Date().toISOString() })
      .eq("id", link.id)
      .is("usado_em", null)
      .select("id")
      .maybeSingle();
    if (!lock) return { ok: false as const, error: "Esta ficha já foi enviada." };

    let pacienteId = link.paciente_id;
    if (!pacienteId && link.lead_id) {
      const { data: lead } = await db.from("leads").select("*").eq("id", link.lead_id).single();
      if (lead?.paciente_id) pacienteId = lead.paciente_id;
      else if (lead) {
        const { data: p } = await db
          .from("pacientes")
          .insert({ nome: lead.nome, telefone: lead.telefone, telefone_e164: lead.telefone_e164, email: lead.email, origem: lead.origem })
          .select("id")
          .single();
        pacienteId = p?.id ?? null;
        if (pacienteId) await db.from("leads").update({ paciente_id: pacienteId }).eq("id", lead.id);
      }
    }
    if (!pacienteId) {
      await db.from("avaliacao_links").update({ usado_em: null }).eq("id", link.id);
      return { ok: false as const, error: "Link sem paciente vinculado. Fale com a clínica." };
    }

    const { data: av, error } = await db
      .from("avaliacoes")
      .insert({
        paciente_id: pacienteId,
        modelo_id: link.modelo_id,
        modelo_nome: m.nome,
        modelo_snapshot: secoes as never,
        respostas: respostas as never,
        status: "finalizada",
        origem: "link_publico",
      })
      .select("id")
      .single();
    if (error || !av) {
      await db.from("avaliacao_links").update({ usado_em: null }).eq("id", link.id);
      return { ok: false as const, error: "Não foi possível salvar. Tente novamente." };
    }
    await db.from("avaliacao_links").update({ avaliacao_id: av.id }).eq("id", link.id);
    if (link.lead_id) {
      await db.from("lead_atividades").insert({ lead_id: link.lead_id, tipo: "sistema", descricao: `Ficha "${m.nome}" preenchida pelo link` });
    }
    return { ok: true as const };
  });
