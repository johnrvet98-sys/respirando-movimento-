// Gestão de login dos fisioterapeutas (como no Fisio Ouro). Só administradores.
// O service role é importado dentro do handler (nunca vai para o navegador).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function exigirAdmin(ctx: { supabase: unknown; userId: string }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (ctx.supabase as any).rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Apenas administradores podem fazer isso");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const nivel = z.enum(["admin", "profissional", "recepcao", "contabilidade"]);

/** Cria (ou dá) login para um fisioterapeuta já cadastrado. */
export const criarLoginFisioterapeuta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ profissionalId: z.string().uuid(), email: z.string().trim().email(), senha: z.string().min(8).max(72), nivel }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = await admin();
    const { data: prof, error: pErr } = await sb.from("profissionais").select("id, nome, user_id").eq("id", data.profissionalId).maybeSingle();
    if (pErr || !prof) throw new Error("Fisioterapeuta não encontrado");
    if (prof.user_id) throw new Error("Este fisioterapeuta já tem login");

    const { data: criado, error } = await sb.auth.admin.createUser({
      email: data.email.toLowerCase(),
      password: data.senha,
      email_confirm: true,
      user_metadata: { nome: prof.nome, criado_por_admin: true },
    });
    if (error || !criado.user) {
      const m = error?.message ?? "Falha ao criar login";
      throw new Error(/already|registered|exists/i.test(m) ? "Já existe um usuário com este e-mail. Aprove/vincule em Solicitações de acesso." : m);
    }
    const uid = criado.user.id;
    const { error: rErr } = await sb.from("user_roles").insert({ user_id: uid, role: data.nivel });
    const { error: vErr } = await sb.from("profissionais").update({ user_id: uid, email: data.email.toLowerCase() }).eq("id", prof.id);
    if (rErr || vErr) {
      await sb.auth.admin.deleteUser(uid);
      throw new Error(rErr?.message ?? vErr?.message ?? "Falha ao vincular login");
    }
    return { ok: true as const };
  });

export const alterarSenhaFisioterapeuta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ profissionalId: z.string().uuid(), senha: z.string().min(8).max(72) }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = await admin();
    const { data: prof } = await sb.from("profissionais").select("user_id").eq("id", data.profissionalId).maybeSingle();
    if (!prof?.user_id) throw new Error("Este fisioterapeuta ainda não tem login");
    const { error } = await sb.auth.admin.updateUserById(prof.user_id, { password: data.senha });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Ativa/desativa o fisioterapeuta. Desativado some da agenda e o login fica bloqueado. */
export const definirAtivoFisioterapeuta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ profissionalId: z.string().uuid(), ativo: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = await admin();
    const { data: prof } = await sb.from("profissionais").select("user_id").eq("id", data.profissionalId).maybeSingle();
    if (prof?.user_id === context.userId && !data.ativo) throw new Error("Você não pode desativar o seu próprio acesso");
    const { error } = await sb.from("profissionais").update({ ativo: data.ativo }).eq("id", data.profissionalId);
    if (error) throw new Error(error.message);
    if (prof?.user_id) {
      const { error: bErr } = await sb.auth.admin.updateUserById(prof.user_id, { ban_duration: data.ativo ? "none" : "876000h" });
      if (bErr) throw new Error(`Cadastro atualizado, mas o login não: ${bErr.message}`);
    }
    return { ok: true as const };
  });

/** Exclui o fisioterapeuta e, se pedido, o login. Com atendimentos na agenda, só desativando. */
export const excluirFisioterapeuta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ profissionalId: z.string().uuid(), removerLogin: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = await admin();
    const { data: prof } = await sb.from("profissionais").select("user_id").eq("id", data.profissionalId).maybeSingle();
    if (!prof) throw new Error("Fisioterapeuta não encontrado");
    if (prof.user_id === context.userId) throw new Error("Você não pode excluir o seu próprio cadastro");
    const { count } = await sb.from("agendamentos").select("id", { count: "exact", head: true }).eq("profissional_id", data.profissionalId);
    if ((count ?? 0) > 0) throw new Error(`Há ${count} atendimento(s) na agenda deste fisioterapeuta. Desative em vez de excluir, para manter o histórico.`);
    const { error } = await sb.from("profissionais").delete().eq("id", data.profissionalId);
    if (error) throw new Error(error.message);
    if (data.removerLogin && prof.user_id) await sb.auth.admin.deleteUser(prof.user_id);
    return { ok: true as const };
  });

/** Altera o nível de acesso de um usuário (mantém pelo menos um administrador). */
export const definirNivelAcesso = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid(), niveis: z.array(nivel) }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = await admin();
    if (!data.niveis.includes("admin")) {
      if (data.userId === context.userId) throw new Error("Você não pode remover o seu próprio acesso de administrador");
      const { count } = await sb.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin").neq("user_id", data.userId);
      if ((count ?? 0) === 0) throw new Error("É necessário manter pelo menos um administrador");
    }
    await sb.from("user_roles").delete().eq("user_id", data.userId);
    if (data.niveis.length) {
      const { error } = await sb.from("user_roles").insert(data.niveis.map((role) => ({ user_id: data.userId, role })));
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });
