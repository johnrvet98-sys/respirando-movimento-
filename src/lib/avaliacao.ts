// Estrutura dos modelos de avaliação personalizáveis.

export type TipoCampo =
  | "texto"
  | "texto_longo"
  | "numero"
  | "data"
  | "sim_nao"
  | "escolha_unica"
  | "multipla_escolha"
  | "escala_0_10";

export type Campo = {
  id: string;
  rotulo: string;
  tipo: TipoCampo;
  obrigatorio?: boolean;
  opcoes?: string[];
  ajuda?: string;
  observacao?: boolean;
};

export type Secao = { id: string; titulo: string; campos: Campo[] };

export type Respostas = Record<string, string | number | boolean | string[] | null>;

export const TIPOS_CAMPO: { value: TipoCampo; label: string }[] = [
  { value: "texto", label: "Texto curto" },
  { value: "texto_longo", label: "Texto longo" },
  { value: "numero", label: "Número" },
  { value: "data", label: "Data" },
  { value: "sim_nao", label: "Sim / Não" },
  { value: "escolha_unica", label: "Escolha única" },
  { value: "multipla_escolha", label: "Múltipla escolha" },
  { value: "escala_0_10", label: "Escala deslizante (0 a 10)" },
];

export const CATEGORIAS = [
  { value: "anamnese", label: "Anamnese" },
  { value: "avaliacao", label: "Avaliação" },
  { value: "reavaliacao", label: "Reavaliação" },
  { value: "evolucao", label: "Evolução" },
] as const;

export function novoId(prefix = "c"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Chave reservada para preservar o formato plano das respostas já registradas. */
export function observacaoId(campoId: string): string {
  return `observacao:${campoId}`;
}

/** Converte o JSON salvo no banco para seções válidas, descartando o que não for reconhecido. */
export function parseEstrutura(raw: unknown): Secao[] {
  if (!Array.isArray(raw)) return [];
  const tipos = new Set(TIPOS_CAMPO.map((t) => t.value));
  return raw.flatMap((s): Secao[] => {
    if (!s || typeof s !== "object") return [];
    const sec = s as Record<string, unknown>;
    const campos = Array.isArray(sec["campos"]) ? (sec["campos"] as unknown[]) : [];
    return [
      {
        id: String(sec["id"] ?? novoId("s")),
        titulo: String(sec["titulo"] ?? ""),
        campos: campos.flatMap((c): Campo[] => {
          if (!c || typeof c !== "object") return [];
          const f = c as Record<string, unknown>;
          const tipo = String(f["tipo"]) as TipoCampo;
          if (!tipos.has(tipo)) return [];
          const campo: Campo = { id: String(f["id"] ?? novoId()), rotulo: String(f["rotulo"] ?? ""), tipo };
          if (f["obrigatorio"] === true) campo.obrigatorio = true;
          if (f["observacao"] === true) campo.observacao = true;
          if (Array.isArray(f["opcoes"])) campo.opcoes = (f["opcoes"] as unknown[]).map(String);
          if (typeof f["ajuda"] === "string") campo.ajuda = f["ajuda"];
          return [campo];
        }),
      },
    ];
  });
}

export function respostaVazia(v: Respostas[string] | undefined): boolean {
  return v == null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);
}

/** Lista os rótulos de campos obrigatórios não preenchidos. */
export function camposFaltando(secoes: Secao[], respostas: Respostas): string[] {
  return secoes.flatMap((s) => s.campos.filter((c) => c.obrigatorio && respostaVazia(respostas[c.id])).map((c) => c.rotulo));
}

/** Mantém só respostas de campos existentes e com tipo coerente (usado no link público). */
export function sanitizarRespostas(secoes: Secao[], raw: unknown): Respostas {
  const out: Respostas = {};
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  for (const s of secoes) {
    for (const c of s.campos) {
      if (c.observacao) {
        const chave = observacaoId(c.id);
        const nota = r[chave];
        if (typeof nota === "string" && nota.trim()) out[chave] = nota.trim().slice(0, 5000);
      }
      const v = r[c.id];
      if (v == null) continue;
      switch (c.tipo) {
        case "numero":
        case "escala_0_10": {
          if (typeof v !== "number" && (typeof v !== "string" || !v.trim())) break;
          const n = Number(v);
          if (Number.isFinite(n)) out[c.id] = c.tipo === "escala_0_10" ? Math.min(10, Math.max(0, Math.round(n))) : n;
          break;
        }
        case "sim_nao":
          if (typeof v === "boolean") out[c.id] = v;
          break;
        case "multipla_escolha":
          if (Array.isArray(v)) out[c.id] = v.map(String).filter((x) => !c.opcoes || c.opcoes.includes(x)).slice(0, 50);
          break;
        case "escolha_unica":
          if (typeof v === "string" && (!c.opcoes || c.opcoes.includes(v))) out[c.id] = v;
          break;
        default:
          if (typeof v === "string") out[c.id] = v.slice(0, 5000);
      }
    }
  }
  return out;
}

export function respostaTexto(c: Campo, v: Respostas[string] | undefined): string {
  if (respostaVazia(v)) return "—";
  if (c.tipo === "sim_nao") return v ? "Sim" : "Não";
  if (Array.isArray(v)) return v.join(", ");
  if (c.tipo === "escala_0_10") return `${v}/10`;
  if (c.tipo === "data" && typeof v === "string") return new Date(v + "T12:00:00").toLocaleDateString("pt-BR");
  return String(v);
}
