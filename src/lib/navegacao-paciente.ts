export const rotulosPaineisClinicos = {
  mapa: "Mapa corporal",
  medidas: "Escalas e medidas",
  testes: "Testes especiais",
  decisao: "Decisão clínica",
  exercicios: "Exercícios",
  acompanhamento: "Acompanhamento",
  registro: "Registro complementar",
  historico: "Histórico",
} as const;

export type PainelClinico = keyof typeof rotulosPaineisClinicos;

const abasClinicas = ["prontuario", "diagnostico", "exame", "plano", "evolucoes", "assistente", "documentos", "arquivos"] as const;
const abasEquipe = ["avaliacoes", "agenda", "comprovante", "financeiro", "dados", "whatsapp"] as const;
const abasPaciente = [...abasClinicas, ...abasEquipe] as const;

export type AbaPaciente = (typeof abasPaciente)[number];
type BuscaPaciente = { aba?: AbaPaciente; painel?: PainelClinico };

export function painelClinicoValido(valor: unknown): PainelClinico | undefined {
  return typeof valor === "string" && Object.hasOwn(rotulosPaineisClinicos, valor)
    ? (valor as PainelClinico)
    : undefined;
}

export function lerBuscaPaciente(busca: Record<string, unknown>): BuscaPaciente {
  const aba = abasPaciente.find((item) => item === busca["aba"]);
  if (!aba) return {};
  const painel = aba === "assistente" ? painelClinicoValido(busca["painel"]) : undefined;
  return painel ? { aba, painel } : { aba };
}

export function abaDisponivel(busca: BuscaPaciente, clinico: boolean): AbaPaciente {
  if (busca.aba && (clinico || abasEquipe.some((item) => item === busca.aba))) return busca.aba;
  return clinico ? "prontuario" : "agenda";
}
