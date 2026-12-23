// Regras da importação de fichas: como juntar o que a IA leu com o que já existe no sistema.
import { novoId, parseEstrutura, type Campo, type Respostas, type Secao, type TipoCampo } from "@/lib/avaliacao";

export type CampoImportado = { rotulo: string; tipo: TipoCampo; valor: string; opcoes?: string[] };
export type AvaliacaoImportada = {
  titulo: string;
  categoria: "anamnese" | "avaliacao" | "reavaliacao" | "evolucao";
  data: string | null;
  secoes: { titulo: string; campos: CampoImportado[] }[];
};
export type PacienteImportado = {
  nome: string;
  cpf: string | null;
  data_nascimento: string | null;
  sexo: string | null;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  profissao: string | null;
  contato_emergencia: string | null;
  observacoes: string | null;
  ativo?: boolean;
  avaliacoes: AvaliacaoImportada[];
};

export const normalizar = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const digitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

type PacienteBase = { id: string; nome: string; cpf: string | null; telefone_e164: string | null; data_nascimento: string | null };

/** Mesmo paciente: CPF igual, ou telefone igual com nome parecido, ou nome igual com mesma data de nascimento. */
export function encontrarPaciente<T extends PacienteBase>(p: PacienteImportado, e164: string | null, existentes: T[]): T | null {
  const cpf = digitos(p.cpf);
  if (cpf.length === 11) {
    const m = existentes.find((x) => digitos(x.cpf) === cpf);
    if (m) return m;
  }
  const nome = normalizar(p.nome);
  const primeiro = nome.split(" ")[0];
  if (e164) {
    const m = existentes.find((x) => x.telefone_e164 === e164 && normalizar(x.nome).split(" ")[0] === primeiro);
    if (m) return m;
  }
  return existentes.find((x) => normalizar(x.nome) === nome && (!p.data_nascimento || !x.data_nascimento || x.data_nascimento === p.data_nascimento)) ?? null;
}

type ModeloBase = { id: string; nome: string; estrutura: unknown };

export function encontrarModelo<T extends ModeloBase>(titulo: string, modelos: T[]): T | null {
  const n = normalizar(titulo);
  return modelos.find((m) => normalizar(m.nome) === n) ?? null;
}

/** Estrutura de um novo modelo a partir da ficha lida (sem os valores). */
export function estruturaDe(av: AvaliacaoImportada): Secao[] {
  return av.secoes
    .filter((s) => s.campos.length)
    .map((s) => ({
      id: novoId("s"),
      titulo: s.titulo || av.titulo,
      campos: s.campos.map((c): Campo => ({
        id: novoId("c"),
        rotulo: c.rotulo,
        tipo: c.tipo,
        ...(c.opcoes?.length && (c.tipo === "escolha_unica" || c.tipo === "multipla_escolha") ? { opcoes: c.opcoes } : {}),
      })),
    }));
}

const SIM = new Set(["sim", "s", "yes", "y", "true", "1", "x", "positivo", "presente"]);
const NAO = new Set(["nao", "n", "no", "false", "0", "negativo", "ausente"]);

/** Datas em DD/MM/AAAA, AAAA-MM-DD ou DD-MM-AA → AAAA-MM-DD. */
export function paraDataISO(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return Number(m[1]) < 1900 ? null : `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s);
  if (m?.[1] && m[2] && m[3]) {
    const [, diaTexto, mesTexto, anoTexto] = m;
    const ano = anoTexto.length === 2 ? (Number(anoTexto) > 30 ? `19${anoTexto}` : `20${anoTexto}`) : anoTexto;
    if (Number(ano) < 1900 || Number(ano) > 2100) return null;
    const dia = Number(diaTexto);
    const mes = Number(mesTexto);
    if (mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31) return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  }
  return null;
}

export function converterValor(tipo: TipoCampo, valor: string, opcoes?: string[]): Respostas[string] {
  const v = (valor ?? "").trim();
  if (!v) return null;
  switch (tipo) {
    case "numero": {
      const n = Number(v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
      return Number.isFinite(n) ? n : v;
    }
    case "escala_0_10": {
      const n = Number(/\d+([.,]\d+)?/.exec(v)?.[0]?.replace(",", "."));
      return Number.isFinite(n) && n >= 0 && n <= 10 ? Math.round(n) : v;
    }
    case "sim_nao": {
      const n = normalizar(v);
      return SIM.has(n) ? true : NAO.has(n) ? false : v;
    }
    case "data":
      return paraDataISO(v) ?? v;
    case "multipla_escolha": {
      const itens = v.split(/[;,\n]|\s\/\s/).map((x) => x.trim()).filter(Boolean);
      if (!opcoes?.length) return itens;
      return itens.map((i) => opcoes.find((o) => normalizar(o) === normalizar(i)) ?? i);
    }
    case "escolha_unica":
      return opcoes?.find((o) => normalizar(o) === normalizar(v)) ?? v;
    default:
      return v;
  }
}

/**
 * Monta a avaliação a salvar. Com modelo existente, encaixa cada campo pelo rótulo; o que não existir
 * no modelo vai para uma seção "Outros dados importados" (só nesta avaliação, o modelo não muda).
 */
export function montarAvaliacao(av: AvaliacaoImportada, estruturaModelo: Secao[]): { snapshot: Secao[]; respostas: Respostas; preenchidos: number } {
  const snapshot: Secao[] = estruturaModelo.map((s) => ({ ...s, campos: [...s.campos] }));
  const porRotulo = new Map<string, Campo>();
  for (const s of snapshot) for (const c of s.campos) if (!porRotulo.has(normalizar(c.rotulo))) porRotulo.set(normalizar(c.rotulo), c);
  const respostas: Respostas = {};
  const extras: Campo[] = [];
  let preenchidos = 0;
  for (const sec of av.secoes) {
    for (const ci of sec.campos) {
      if (!ci.valor?.trim()) continue;
      let alvo = porRotulo.get(normalizar(ci.rotulo));
      if (alvo && respostas[alvo.id] != null) alvo = undefined; // rótulo repetido em outra seção
      if (!alvo) {
        alvo = { id: novoId("c"), rotulo: sec.titulo && normalizar(sec.titulo) !== normalizar(av.titulo) ? `${sec.titulo} — ${ci.rotulo}` : ci.rotulo, tipo: "texto_longo" };
        extras.push(alvo);
        respostas[alvo.id] = ci.valor.trim();
      } else {
        respostas[alvo.id] = converterValor(alvo.tipo, ci.valor, alvo.opcoes);
      }
      preenchidos++;
    }
  }
  if (extras.length) snapshot.push({ id: novoId("s"), titulo: "Outros dados importados", campos: extras });
  return { snapshot, respostas, preenchidos };
}

/** Ficha que o sistema ainda não tem: cria a estrutura do modelo e as respostas, campo a campo. */
export function montarNovoModelo(av: AvaliacaoImportada): { estrutura: Secao[]; respostas: Respostas; preenchidos: number } {
  const estrutura = estruturaDe(av);
  const respostas: Respostas = {};
  let preenchidos = 0;
  const secoes = av.secoes.filter((s) => s.campos.length);
  secoes.forEach((s, i) =>
    s.campos.forEach((c, j) => {
      const campo = estrutura[i]?.campos[j];
      if (!campo) return;
      const v = converterValor(campo.tipo, c.valor, campo.opcoes);
      if (v != null) {
        respostas[campo.id] = v;
        preenchidos++;
      }
    }),
  );
  return { estrutura, respostas, preenchidos };
}

export { parseEstrutura };

// ---------------------------------------------------------------------------
// Planilha de cadastro (exportada de outro sistema): lida pelas colunas, sem IA.
// ---------------------------------------------------------------------------
type ColunaCampo = "nome" | "cpf" | "rg" | "nascimento" | "sexo" | "telefone" | "telefone2" | "email" | "profissao" | "logradouro" | "numero" | "complemento" | "bairro" | "cidade" | "uf" | "cep" | "obs" | "status" | "emergencia" | "ignorar";

const COLUNAS: [ColunaCampo, RegExp][] = [
  ["ignorar", /^(id|codigo|cod|nome curto|apelido|nome social|data (de )?cadastro|cadastro|criado em|ultima (alteracao|atualizacao)|foto)$/],
  ["nome", /^(nome|nome completo|paciente|cliente|nome do paciente|nome do cliente)$/],
  ["cpf", /^(cpf|cpf cnpj|documento)$/],
  ["rg", /^(rg|identidade)$/],
  ["nascimento", /^(data (de )?nascimento|nascimento|dt nascimento|data nasc|nasc|aniversario)$/],
  ["sexo", /^(sexo|genero)$/],
  ["telefone", /^(telefone|celular|whatsapp|fone|telefone celular|tel|contato|telefone 1|celular 1)$/],
  ["telefone2", /^(telefone 2|celular 2|telefone fixo|fone 2|telefone residencial)$/],
  ["email", /^(e ?mail|email)$/],
  ["profissao", /^(profissao|ocupacao)$/],
  ["logradouro", /^(endereco|logradouro|rua|endereco completo)$/],
  ["numero", /^(numero|n|no|num)$/],
  ["complemento", /^complemento$/],
  ["bairro", /^bairro$/],
  ["cidade", /^(cidade|municipio)$/],
  ["uf", /^(uf|estado)$/],
  ["cep", /^cep$/],
  ["obs", /^(observacao|observacoes|obs|anotacoes|notas)$/],
  ["status", /^(status|situacao|ativo)$/],
  ["emergencia", /^(contato (de )?emergencia|emergencia|responsavel)$/],
];

/** Se a planilha tiver uma coluna de nome, devolve os pacientes; senão null (aí a IA lê). */
export function pacientesDaPlanilha(abas: { aba: string; linhas: string[][] }[], arquivo: string): PacienteImportado[] | null {
  const todos: PacienteImportado[] = [];
  let reconheceu = false;
  for (const { aba, linhas } of abas) {
    const iCab = linhas.slice(0, 5).findIndex((l) => l.some((c) => /^(nome|nome completo|paciente|cliente)$/.test(normalizar(c))));
    if (iCab < 0) continue;
    reconheceu = true;
    const cab = linhas[iCab].map((c) => normalizar(c));
    const mapa = cab.map((c) => COLUNAS.find(([, re]) => re.test(c))?.[0] ?? (c ? "extra" : "ignorar"));
    const usados = new Set<ColunaCampo>();
    const col = mapa.map((m) => {
      if (m === "extra" || m === "ignorar") return m;
      if (usados.has(m as ColunaCampo)) return "ignorar"; // coluna repetida: usa a primeira
      usados.add(m as ColunaCampo);
      return m;
    });
    for (const l of linhas.slice(iCab + 1)) {
      const v = (campo: ColunaCampo) => {
        const i = col.indexOf(campo);
        return i >= 0 ? (l[i] ?? "").replace(/\s+/g, " ").trim() : "";
      };
      const nome = v("nome");
      if (!nome || nome.length < 2) continue;
      const cpfDig = v("cpf").replace(/\D/g, "");
      const cpf = cpfDig.length === 11 ? `${cpfDig.slice(0, 3)}.${cpfDig.slice(3, 6)}.${cpfDig.slice(6, 9)}-${cpfDig.slice(9)}` : v("cpf") || null;
      const cep = v("cep").replace(/\D/g, "");
      const rua = [v("logradouro").replace(/^[\s,]+|[\s,]+$/g, ""), v("numero")].filter(Boolean).join(", ");
      const endereco = [
        [rua, v("complemento")].filter(Boolean).join(", "),
        v("bairro"),
        [v("cidade"), v("uf")].filter(Boolean).join("/"),
        cep.length === 8 ? `CEP ${cep.slice(0, 5)}-${cep.slice(5)}` : "",
      ]
        .filter(Boolean)
        .join(" - ");
      const rg = v("rg");
      const extras = col
        .map((c, i) => (c === "extra" && (l[i] ?? "").trim() ? `${linhas[iCab][i]}: ${l[i].trim()}` : ""))
        .filter(Boolean);
      const obs = [rg && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(rg) ? `RG: ${rg}` : "", v("telefone2") ? `Outro telefone: ${v("telefone2")}` : "", v("obs")].filter(Boolean);
      const sexo = normalizar(v("sexo"));
      const status = normalizar(v("status"));
      todos.push({
        nome,
        cpf,
        data_nascimento: paraDataISO(v("nascimento")),
        sexo: sexo.startsWith("f") ? "Feminino" : sexo.startsWith("m") ? "Masculino" : sexo ? "Outro" : null,
        telefone: v("telefone") || v("telefone2") || null,
        email: v("email").toLowerCase() || null,
        endereco: endereco || null,
        profissao: v("profissao") || null,
        contato_emergencia: v("emergencia") || null,
        observacoes: obs.join("\n") || null,
        ativo: !/^(inativo|inativa|nao|0|false|desativado|arquivado)$/.test(status),
        avaliacoes: extras.length
          ? [{ titulo: "Dados importados", categoria: "anamnese", data: null, secoes: [{ titulo: `${arquivo} — ${aba}`, campos: extras.map((e) => ({ rotulo: e.split(": ")[0], tipo: "texto" as const, valor: e.slice(e.indexOf(": ") + 2) })) }] }]
          : [],
      });
    }
  }
  return reconheceu ? todos : null;
}
