import type { ProfissionalRow } from "@/integrations/supabase/types";
import type { Assinatura } from "@/lib/print";
import { urlAssinada } from "@/lib/storage";

/** Dados para o bloco de assinatura dos documentos (com a assinatura digitalizada, se houver). */
export async function assinaturaDe(p: Pick<ProfissionalRow, "nome" | "registro" | "assinatura_path">): Promise<Assinatura> {
  return {
    nome: p.nome,
    registro: p.registro ? `CREFITO ${p.registro.replace(/^crefito\s*/i, "")}` : null,
    assinaturaUrl: await urlAssinada(p.assinatura_path, 3600),
  };
}
