import { supabase } from "@/integrations/supabase/client";

const BUCKET = "arquivos";

function slug(nome: string): string {
  const base = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");
  return base.slice(-80) || "arquivo";
}

/** Envia para o bucket privado. pasta: "pacientes/<id>", "financeiro/recebimentos", "profissionais/<id>". */
export async function enviarArquivo(pasta: string, file: File): Promise<{ path: string; nome: string }> {
  if (file.size > 20 * 1024 * 1024) throw new Error("Arquivo maior que 20 MB");
  const path = `${pasta}/${crypto.randomUUID()}-${slug(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error(error.message);
  return { path, nome: file.name };
}

export async function urlAssinada(path: string | null | undefined, segundos = 600): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, segundos);
  return data?.signedUrl ?? null;
}

export async function abrirArquivo(path: string) {
  const url = await urlAssinada(path);
  if (url) window.open(url, "_blank", "noopener");
}

export async function removerArquivo(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}
