import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { concluirExercicios, relatoPortal, tokenPortal } from "@/lib/portal-exercicios";

const paciente = z.object({ pacienteId: z.string().uuid() });
const acesso = paciente.extend({ planoId: z.string().uuid() });
const exigirEquipeClinica = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const { data: clinico } = await context.supabase.rpc("is_clinico", { _user_id: context.userId });
    if (!clinico) throw new Error("Acesso reservado à equipe clínica.");
    return next();
  });

export const gerenciarPortal = createServerFn({ method: "POST" })
  .middleware([exigirEquipeClinica])
  .inputValidator((data: unknown) => acesso.extend({ operacao: z.enum(["liberar", "revogar"]) }).parse(data))
  .handler(async ({ data, context }) => {
    const srv = await import("@/server/portal-exercicios.server");
    if (data.operacao === "liberar") return srv.liberarPortal(data.pacienteId, data.planoId, context.userId);
    await srv.revogarPortal(data.pacienteId, data.planoId);
    return null;
  });

export const listarAcessosPortal = createServerFn({ method: "POST" })
  .middleware([exigirEquipeClinica])
  .inputValidator((data: unknown) => paciente.parse(data))
  .handler(async ({ data }) => {
    const { situacaoPortal } = await import("@/server/portal-exercicios.server");
    return situacaoPortal(data.pacienteId);
  });

export const listarRelatosPortal = createServerFn({ method: "POST" })
  .middleware([exigirEquipeClinica])
  .inputValidator((data: unknown) => paciente.parse(data))
  .handler(async ({ data }) => {
    const { relatosDoPaciente } = await import("@/server/portal-exercicios.server");
    return relatosDoPaciente(data.pacienteId);
  });

export const abrirPortal = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: tokenPortal }).parse(data))
  .handler(async ({ data }) => {
    const { consultarPortal } = await import("@/server/portal-exercicios.server");
    const plano = await consultarPortal(data.token);
    return plano ? { titulo: plano.titulo, itens: plano.itens } : null;
  });

export const enviarRelatoPortal = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => relatoPortal.parse(data))
  .handler(async ({ data }) => {
    const { consultarPortal } = await import("@/server/portal-exercicios.server");
    const plano = await consultarPortal(data.token);
    if (!plano) throw new Error("O acesso expirou ou foi encerrado. Peça um novo link à clínica.");
    const ids = concluirExercicios(plano.itens, data.concluidos);
    if (!ids) throw new Error("Revise os exercícios selecionados.");
    if (!ids.length && !data.dificuldade) throw new Error("Marque o que concluiu ou conte sua dificuldade.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: aceito, error } = await db.rpc("portal_exercicios_registrar_relato", {
      _hash: plano.tokenHash, _plano: plano.planoId, _envio: data.envioId,
      _titulo: plano.titulo, _total: plano.itens.length,
      _concluidos: plano.itens.filter((item) => ids.includes(item.id)).map((item) => item.nome),
      _dificuldade: data.dificuldade,
    });
    if (error) throw new Error("Não foi possível enviar o relato.");
    if (!aceito) throw new Error("Relato indisponível. Confira o link ou fale com a clínica.");
    return { ok: true };
  });
