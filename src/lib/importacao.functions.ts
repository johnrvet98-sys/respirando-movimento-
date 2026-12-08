// Leitura de fichas importadas com IA (Claude). A chave fica no servidor:
// variável ANTHROPIC_API_KEY do Worker ou, se ausente, app_secrets (salva pelo admin em Configurações).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PacienteImportado } from "@/lib/importacao";

const MODELO_PADRAO = "claude-sonnet-5-5";

async function chaveIA(): Promise<string | null> {
  const env = process.env["ANTHROPIC_API_KEY"];
  if (env) return env;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("app_secrets").select("valor").eq("chave", "ANTHROPIC_API_KEY").maybeSingle();
  return data?.valor || null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function papel(ctx: { supabase: any; userId: string }, fn: "is_clinico" | "admin") {
  const { data } =
    fn === "admin"
      ? await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" })
      : await ctx.supabase.rpc("is_clinico", { _user_id: ctx.userId });
  return Boolean(data);
}

export const statusIA = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ configurada: Boolean(await chaveIA()) }));

export const salvarChaveIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ chave: z.string().trim().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await papel(context, "admin"))) throw new Error("Apenas administradores");
    if (data.chave && !data.chave.startsWith("sk-ant-")) throw new Error("A chave da Anthropic começa com sk-ant-");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!data.chave) {
      await supabaseAdmin.from("app_secrets").delete().eq("chave", "ANTHROPIC_API_KEY");
      return { ok: true as const };
    }
    // Testa a chave antes de salvar.
    const r = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: { "x-api-key": data.chave, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(20_000),
    });
    if (r.status === 401 || r.status === 403) throw new Error("A Anthropic recusou esta chave. Confira se copiou inteira.");
    const { error } = await supabaseAdmin.from("app_secrets").upsert({ chave: "ANTHROPIC_API_KEY", valor: data.chave }, { onConflict: "chave" });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const TIPOS = ["texto", "texto_longo", "numero", "data", "sim_nao", "escolha_unica", "multipla_escolha", "escala_0_10"] as const;

const FERRAMENTA = {
  name: "registrar_fichas",
  description: "Registra os pacientes e as fichas/avaliações encontradas no arquivo.",
  input_schema: {
    type: "object",
    properties: {
      pacientes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            nome: { type: "string" },
            cpf: { type: ["string", "null"] },
            data_nascimento: { type: ["string", "null"], description: "AAAA-MM-DD" },
            sexo: { type: ["string", "null"], description: "Feminino, Masculino ou Outro" },
            telefone: { type: ["string", "null"] },
            email: { type: ["string", "null"] },
            endereco: { type: ["string", "null"], description: "Endereço completo numa linha (rua, número, complemento, bairro, cidade/UF, CEP)" },
            profissao: { type: ["string", "null"] },
            contato_emergencia: { type: ["string", "null"] },
            observacoes: { type: ["string", "null"], description: "Informações cadastrais que não se encaixam nos outros campos" },
            avaliacoes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  titulo: { type: "string", description: "Nome da ficha, ex.: Anamnese, Avaliação Postural, Avaliação de Pilates" },
                  categoria: { type: "string", enum: ["anamnese", "avaliacao", "reavaliacao", "evolucao"] },
                  data: { type: ["string", "null"], description: "Data da avaliação AAAA-MM-DD, se houver" },
                  secoes: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        titulo: { type: "string" },
                        campos: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              rotulo: { type: "string" },
                              tipo: { type: "string", enum: TIPOS },
                              valor: { type: "string", description: "Valor exatamente como está na ficha ('' se em branco)" },
                              opcoes: { type: "array", items: { type: "string" } },
                            },
                            required: ["rotulo", "tipo", "valor"],
                          },
                        },
                      },
                      required: ["titulo", "campos"],
                    },
                  },
                },
                required: ["titulo", "categoria", "secoes"],
              },
            },
          },
          required: ["nome", "avaliacoes"],
        },
      },
    },
    required: ["pacientes"],
  },
} as const;

const INSTRUCOES = `Você lê fichas de pacientes exportadas de outro sistema de uma clínica de Fisioterapia e Pilates no Brasil e devolve os dados estruturados chamando a ferramenta registrar_fichas.

Regras:
- Extraia TODOS os pacientes do conteúdo. Em planilhas, normalmente cada linha é um paciente e a primeira linha é o cabeçalho. Em PDFs/documentos, normalmente é um paciente por ficha (pode haver vários).
- Dados cadastrais (nome, CPF, nascimento, sexo, telefone, e-mail, endereço, profissão, contato de emergência) vão nos campos do paciente. Não repita esses dados dentro das avaliações.
- Todo o resto (queixa, histórico, dor, medicamentos, cirurgias, exame físico, testes, objetivos, plano, observações clínicas etc.) vai em "avaliacoes". Cada ficha/formulário distinto do documento vira uma avaliação, com as seções e campos na ordem em que aparecem.
- Use títulos de ficha curtos e padronizados (ex.: "Anamnese", "Avaliação Fisioterapêutica", "Avaliação Postural", "Avaliação de Pilates"). Em planilha sem nome de ficha, use "Ficha importada".
- Use exatamente o rótulo da pergunta como aparece (pode corrigir só maiúsculas/acentos óbvios). Escolha o tipo: sim_nao para perguntas de sim/não, escala_0_10 para dor/EVA de 0 a 10, data para datas, numero para medidas, texto_longo para respostas descritivas, texto para curtas.
- Inclua campos em branco que fazem parte do formulário (valor ""), para o modelo ficar completo, mas não crie campos que não existem.
- NUNCA invente dados. Se não houver, use null ou "". Datas no formato AAAA-MM-DD.
- Ignore cabeçalhos/rodapés de impressão, logotipos e textos de sistema.`;

const entrada = z.object({
  arquivo: z.string().max(200),
  parte: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("pdf"), base64: z.string().max(30_000_000), descricao: z.string() }),
    z.object({ tipo: z.literal("imagem"), base64: z.string().max(15_000_000), mime: z.string(), descricao: z.string() }),
    z.object({ tipo: z.literal("texto"), texto: z.string().max(70_000), descricao: z.string() }),
  ]),
});

const campoZ = z.object({
  rotulo: z.string().trim().min(1).max(300),
  tipo: z.enum(TIPOS).catch("texto"),
  valor: z.union([z.string(), z.number(), z.boolean(), z.null()]).transform((v) => (v == null ? "" : String(v))),
  opcoes: z.array(z.string()).optional().catch(undefined),
});
const nulo = z.union([z.string(), z.number(), z.null()]).optional().transform((v) => (v == null || String(v).trim() === "" ? null : String(v).trim()));
const saidaZ = z.object({
  pacientes: z
    .array(
      z.object({
        nome: z.string().trim().min(2).max(200),
        cpf: nulo, data_nascimento: nulo, sexo: nulo, telefone: nulo, email: nulo, endereco: nulo,
        profissao: nulo, contato_emergencia: nulo, observacoes: nulo,
        avaliacoes: z
          .array(
            z.object({
              titulo: z.string().trim().min(1).max(150).catch("Ficha importada"),
              categoria: z.enum(["anamnese", "avaliacao", "reavaliacao", "evolucao"]).catch("avaliacao"),
              data: nulo,
              secoes: z.array(z.object({ titulo: z.string().catch(""), campos: z.array(campoZ).catch([]) })).catch([]),
            }),
          )
          .catch([]),
      }),
    )
    .catch([]),
});

export const lerFichaComIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => entrada.parse(d))
  .handler(async ({ data, context }): Promise<{ pacientes: PacienteImportado[] }> => {
    if (!(await papel(context, "is_clinico"))) throw new Error("Apenas fisioterapeutas e administradores importam fichas");
    const chave = await chaveIA();
    if (!chave) throw new Error("A leitura automática ainda não foi ativada. Um administrador precisa salvar a chave da IA em Configurações → Clínica.");

    const p = data.parte;
    const conteudo =
      p.tipo === "pdf"
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: p.base64 } }
        : p.tipo === "imagem"
          ? { type: "image", source: { type: "base64", media_type: p.mime, data: p.base64 } }
          : { type: "text", text: p.texto };

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env["ANTHROPIC_MODEL"] || MODELO_PADRAO,
        max_tokens: 16000,
        system: INSTRUCOES,
        tools: [FERRAMENTA],
        tool_choice: { type: "tool", name: "registrar_fichas" },
        messages: [
          {
            role: "user",
            content: [conteudo, { type: "text", text: `Arquivo: "${data.arquivo}" (${p.descricao}). Extraia os pacientes e as fichas.` }],
          },
        ],
      }),
      signal: AbortSignal.timeout(280_000),
    });
    if (!resp.ok) {
      const t = await resp.text().catch(() => "");
      console.error("anthropic", resp.status, t.slice(0, 500));
      if (resp.status === 401) throw new Error("Chave da IA inválida. Peça ao administrador para conferir em Configurações.");
      if (resp.status === 429 || resp.status === 529) throw new Error("A IA está ocupada agora. Tente de novo em 1 minuto.");
      if (resp.status === 400 && /credit|billing/i.test(t)) throw new Error("Sem créditos na conta da Anthropic. Adicione créditos em console.anthropic.com.");
      if (resp.status === 400 && /page|too large|too long/i.test(t)) throw new Error("Arquivo grande demais para ler de uma vez (máx. ~100 páginas). Divida o PDF e envie em partes.");
      throw new Error(`Não foi possível ler o arquivo (erro ${resp.status}).`);
    }
    const json = (await resp.json()) as { content?: { type: string; name?: string; input?: unknown }[]; stop_reason?: string };
    const uso = json.content?.find((c) => c.type === "tool_use" && c.name === "registrar_fichas");
    if (!uso) throw new Error("A IA não conseguiu interpretar este arquivo.");
    const r = saidaZ.parse(uso.input);
    return { pacientes: r.pacientes as PacienteImportado[] };
  });
