import type { AssistenteRegistroRow } from "@/integrations/supabase/types";

const camposDeOrientacao = new Set([
  "Orientações", "Cuidados", "Exercícios domiciliares", "Quando procurar ajuda",
]);
const camposInternos = new Set([
  "Identificador do protocolo", "Identificador da ficha revisada", "Referência da demonstração",
  "Crédito e licença da demonstração",
]);

export function textoRegistro(registro: AssistenteRegistroRow): string {
  const dados = registro.dados;
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return "";
  return Object.entries(dados)
    .filter(([campo, valor]) => typeof valor === "string" && valor.trim()
      && (registro.categoria === "Materiais para pacientes"
        ? camposDeOrientacao.has(campo)
        : !camposInternos.has(campo)))
    .map(([campo, valor]) => `${campo}: ${valor}`)
    .join("\n\n");
}

