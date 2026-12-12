import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { lerPrescricao } from "@/lib/prescricao-exercicios";
import { exercicioParaPaciente } from "@/lib/portal-exercicios";

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const hash = async (token: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

async function planoAtivo(pacienteId: string, planoId: string) {
  const [{ data: plano, error }, paciente] = await Promise.all([
    db.from("assistente_registros").select("titulo,dados").eq("id", planoId)
      .eq("paciente_id", pacienteId).eq("categoria", "Exercícios").maybeSingle(),
    db.from("pacientes").select("id").eq("id", pacienteId).eq("ativo", true).maybeSingle(),
  ]);
  if (error || paciente.error) throw new Error("Não foi possível consultar o plano.");
  const itens = plano && paciente.data ? lerPrescricao(plano.dados)?.itens : null;
  if (!plano || !itens?.length || itens.length > 100) return null;
  if (new Set(itens.map((item) => item.id)).size !== itens.length) return null;
  const fichas = [...new Set(itens.flatMap((item) => item.bibliotecaId ? [item.bibliotecaId] : []))];
  if (fichas.length) {
    const { data, error } = await db.from("assistente_biblioteca").select("id")
      .eq("categoria", "Exercícios").eq("estado", "validado").in("id", fichas);
    if (error) throw new Error("Não foi possível consultar a biblioteca clínica.");
    if (data.length !== fichas.length) return null;
  }
  return { titulo: plano.titulo, itens: itens.map(exercicioParaPaciente) };
}

export async function liberarPortal(pacienteId: string, planoId: string, autor: string) {
  const plano = await planoAtivo(pacienteId, planoId);
  if (!plano) throw new Error("Revise a prescrição e confirme se os exercícios vinculados continuam aprovados.");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const validade = new Date(Date.now() + 14 * 86_400_000).toISOString();
  const { error } = await db.from("portal_exercicios_acessos").upsert({
    plano_id: planoId,
    paciente_id: pacienteId,
    token_hash: await hash(token),
    liberado_por: autor,
    expira_em: validade,
    revogado_em: null,
  });
  if (error) throw new Error("Não foi possível liberar o acesso.");
  return { token, validade };
}

export async function revogarPortal(pacienteId: string, planoId: string) {
  const { error } = await db.from("portal_exercicios_acessos")
    .update({ revogado_em: new Date().toISOString() }).eq("plano_id", planoId).eq("paciente_id", pacienteId);
  if (error) throw new Error("Não foi possível revogar o acesso.");
}

export async function situacaoPortal(pacienteId: string) {
  const { data, error } = await db.from("portal_exercicios_acessos")
    .select("plano_id,expira_em,revogado_em").eq("paciente_id", pacienteId);
  if (error) throw new Error("Não foi possível consultar os acessos.");
  return data;
}

export async function relatosDoPaciente(pacienteId: string) {
  const { data, error } = await db.from("portal_exercicios_relatos")
    .select("id,plano_id,plano_titulo,concluidos,total,dificuldade,created_at")
    .eq("paciente_id", pacienteId).order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error("Não foi possível carregar os relatos.");
  return data;
}

export async function consultarPortal(token: string) {
  const tokenHash = await hash(token);
  const { data, error } = await db.from("portal_exercicios_acessos")
    .select("plano_id,paciente_id").eq("token_hash", tokenHash).is("revogado_em", null)
    .gt("expira_em", new Date().toISOString()).maybeSingle();
  if (error) throw new Error("Não foi possível abrir o portal.");
  if (!data) return null;
  const plano = await planoAtivo(data.paciente_id, data.plano_id);
  return plano ? { ...plano, tokenHash, planoId: data.plano_id } : null;
}
