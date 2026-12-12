import type { Json } from "@/integrations/supabase/types";
import { todayISO } from "@/lib/format";

export const CONTEXTOS_FUNCIONAIS = ["Atividades do dia a dia", "Trabalho", "Esporte e lazer"] as const;
export const SITUACOES_FUNCIONAIS = ["A definir", "Em andamento", "Alcançada", "Ajustar meta"] as const;

export function novoAcompanhamento(data: string) {
  return {
    data, contexto: "Atividades do dia a dia", tarefa: "", meta: "", situacao: "A definir",
    metaId: "", ajuste: "", resposta: "", proxima: "", plano: "", previstas: "", realizadas: "", barreiras: "",
  };
}

export type AcompanhamentoFuncional = ReturnType<typeof novoAcompanhamento>;

function dataValida(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const instante = Date.parse(data);
  return Number.isFinite(instante) && new Date(instante).toISOString().slice(0, 10) === data;
}

export function validarAcompanhamento(form: AcompanhamentoFuncional, hoje: string) {
  if (!dataValida(form.data) || form.data > hoje) return "Informe uma data de acompanhamento válida.";
  if (!form.tarefa.trim() || !form.meta.trim()) return "Informe a tarefa e a meta combinada.";
  if (form.proxima && (!dataValida(form.proxima) || form.proxima < form.data)) {
    return "Informe uma reavaliação na data do acompanhamento ou depois.";
  }
  if (form.previstas || form.realizadas) {
    if (!form.plano) return "Selecione o plano de exercícios deste acompanhamento.";
    if (!/^\d{1,3}$/.test(form.previstas) || !/^\d{1,3}$/.test(form.realizadas)) {
      return "Informe quantas sessões estavam planejadas e quantas foram concluídas.";
    }
    if (Number(form.previstas) < 1 || Number(form.realizadas) > Number(form.previstas)) {
      return "As sessões planejadas devem ser maiores que zero e as concluídas não podem superar esse total.";
    }
  }
  return null;
}

export function dadosAcompanhamento(form: AcompanhamentoFuncional, planoTitulo: string | null): Json {
  const sessoes = form.previstas && form.realizadas
    ? `${Number(form.realizadas)} de ${Number(form.previstas)}`
    : "";
  const dataBR = (data: string) => data.split("-").reverse().join("/");
  return {
    acompanhamento_funcional: {
      versao: 1, proxima: form.proxima, plano: form.plano,
      ...(form.metaId && { meta_id: form.metaId }),
    },
    "Data do acompanhamento": dataBR(form.data),
    Contexto: form.contexto,
    Tarefa: form.tarefa.trim(),
    "Meta combinada": form.meta.trim(),
    "Situação da meta": form.situacao,
    "Adaptações e combinados": form.ajuste.trim(),
    "Resposta do paciente e orientação discutida": form.resposta.trim(),
    "Próxima reavaliação": dataBR(form.proxima),
    "Plano de exercícios": planoTitulo ?? "",
    "Sessões concluídas desde o último contato": sessoes,
    "Dificuldades com o plano": form.barreiras.trim(),
  };
}

export function lerAcompanhamento(dados: Json) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return null;
  const metadados = dados["acompanhamento_funcional"];
  if (!metadados || typeof metadados !== "object" || Array.isArray(metadados) || metadados["versao"] !== 1) return null;

  const campos = Object.entries(dados).flatMap(([rotulo, valor]) =>
    typeof valor === "string" && valor.trim() ? [{ rotulo, valor }] : [],
  );
  const dataBR = dados["Data do acompanhamento"];
  const data = typeof dataBR === "string" ? dataBR.split("/").reverse().join("-") : "";
  return {
    campos,
    data: dataValida(data) ? data : "",
    metaId: typeof metadados["meta_id"] === "string" ? metadados["meta_id"] : "",
    tarefa: typeof dados["Tarefa"] === "string" ? dados["Tarefa"] : "",
    meta: typeof dados["Meta combinada"] === "string" ? dados["Meta combinada"] : "",
    contexto: CONTEXTOS_FUNCIONAIS.find((item) => item === dados["Contexto"]) ?? CONTEXTOS_FUNCIONAIS[0],
    situacao: SITUACOES_FUNCIONAIS.find((item) => item === dados["Situação da meta"]) ?? SITUACOES_FUNCIONAIS[0],
    plano: typeof metadados["plano"] === "string" ? metadados["plano"] : "",
    proxima: typeof metadados["proxima"] === "string" && dataValida(metadados["proxima"]) ? metadados["proxima"] : "",
  };
}

type AcompanhamentoLido = NonNullable<ReturnType<typeof lerAcompanhamento>>;

export function identificarMeta(acompanhamento: AcompanhamentoLido) {
  if (acompanhamento.metaId) return acompanhamento.metaId;
  const normalizar = (valor: string) => valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
  return `legado:${JSON.stringify([
    acompanhamento.contexto, normalizar(acompanhamento.tarefa), normalizar(acompanhamento.meta),
  ])}`;
}

export function metasEmAberto<T extends {
  acompanhamento: AcompanhamentoLido;
  registro: { created_at: string };
}>(registros: readonly T[]) {
  const vistos = new Set<string>();
  return [...registros].sort((a, b) =>
    (b.acompanhamento.data || todayISO(new Date(b.registro.created_at)))
      .localeCompare(a.acompanhamento.data || todayISO(new Date(a.registro.created_at))) ||
    Date.parse(b.registro.created_at) - Date.parse(a.registro.created_at),
  ).filter(({ acompanhamento }) => {
    const identidade = identificarMeta(acompanhamento);
    if (vistos.has(identidade)) return false;
    vistos.add(identidade);
    return acompanhamento.situacao !== "Alcançada";
  }).sort((a, b) =>
    (a.acompanhamento.proxima || "9999-12-31").localeCompare(b.acompanhamento.proxima || "9999-12-31"),
  );
}
