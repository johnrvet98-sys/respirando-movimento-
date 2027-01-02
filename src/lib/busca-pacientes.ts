import { normalizePhoneBR } from "@/lib/format";

const letrasAcentuadas: Record<string, string> = {
  a: "[aáàâãä]",
  e: "[eéèêë]",
  i: "[iíìîï]",
  o: "[oóòôõö]",
  u: "[uúùûü]",
  c: "[cç]",
  n: "[nñ]",
};

export type BuscaPacientes =
  | { tipo: "todos" | "invalida" }
  | { tipo: "nome"; padroes: string[] }
  | { tipo: "documento"; filtro: string };

/** Filtro do PostgREST (.or) para um termo da busca: acha pelo nome completo OU pelo apelido. */
export function filtroNomeOuApelido(padrao: string): string {
  return `nome.imatch."${padrao}",apelido.imatch."${padrao}"`;
}

export function prepararBuscaPacientes(busca: string): BuscaPacientes {
  const texto = busca.trim();
  if (!texto) return { tipo: "todos" };

  const digitos = texto.replace(/\D/g, "");
  if (digitos && /^[\d.()+\s-]+$/.test(texto)) {
    if (digitos.length > 15) return { tipo: "invalida" };
    const naOrdem = (valor: string) => [...valor].join("[[:space:].()+-]*");
    const telefone = normalizePhoneBR(digitos);
    const telefoneLocal = telefone?.startsWith("55") ? telefone.slice(2) : digitos;
    const padroes = new Set([digitos, telefoneLocal, ...(telefone ? [telefone] : [])]);

    return {
      tipo: "documento",
      filtro: [
        `cpf.match."${naOrdem(digitos)}"`,
        ...[...padroes].map((valor) => `telefone.match."${naOrdem(valor)}"`),
        `telefone_e164.ilike.%${telefone ?? digitos}%`,
      ].join(","),
    };
  }

  const palavras = texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!palavras?.length) return { tipo: "invalida" };
  return {
    tipo: "nome",
    padroes: palavras.map((palavra) => [...palavra].map((letra) => letrasAcentuadas[letra] ?? letra).join("")),
  };
}
