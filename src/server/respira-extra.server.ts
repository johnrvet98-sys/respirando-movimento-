// Comandos extras da Respira: presença, pedidos online, pacientes, WhatsApp, CRM, financeiro e resumo.
// Tudo com o login do usuário (RLS). Ações que gravam ou enviam viram cartões para confirmar.
import { rotulosPaineisClinicos } from "@/lib/navegacao-paciente";
import { PAGINAS_RESPIRA, acharEtapaCrm, feriadoNacional, feriadosEntre, tipoDocumentoPedido, type Intencao } from "@/lib/respira-comandos";
import { buscarTopicosBiblioteca } from "@/lib/assistente-clinico";
import { diasAte, fmtDate, fmtMoney, fmtTime, formatPhone, haQuantoTempo, localToISO, normalizePhoneBR, todayISO } from "@/lib/format";
import {
  acharPaciente,
  comandoAgendar,
  ddmm,
  diaSemana,
  executarFerramenta,
  linhasAgenda,
  nomeOriginal,
  norm,
  somaDiasIso,
  type AcaoRespira,
  type Ctx,
  type PacienteAchado,
  type Resposta,
} from "@/server/respira.server";

type Item = { id: string; nome: string };
type Args = {
  ctx: Ctx;
  i: Intencao;
  texto: string;
  acoes: AcaoRespira[];
  hoje: string;
  servicos: Item[];
  profissionais: Item[];
  meuProf: Item | null;
  origem?: string;
};

const STATUS_TXT: Record<string, string> = { solicitado: "⏳ pedido", agendado: "agendado", confirmado: "✓ confirmado", compareceu: "compareceu", faltou: "faltou", cancelado: "cancelado" };
const FORMA_TXT: Record<string, string> = { pix: "Pix", dinheiro: "dinheiro", credito: "cartão de crédito", debito: "cartão de débito", transferencia: "transferência", boleto: "boleto", outro: "outro" };
const novoId = () => crypto.randomUUID();
// " (há 47 dias)": deixa claro há quanto tempo o paciente está parado, sem precisar contar no calendário
export const diasAtras = (inicioIso: string, hoje: string) => {
  const t = Date.parse(inicioIso);
  if (!Number.isFinite(t)) return "";
  // dia do atendimento no horário de Brasília (UTC-3) para não errar por um dia à noite
  const dia = new Date(t - 3 * 3600000).toISOString().slice(0, 10);
  const d = Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${dia}T12:00:00Z`)) / 86400000);
  return Number.isFinite(d) && d > 0 ? ` (há ${d} dia${d === 1 ? "" : "s"})` : "";
};
const diaTxt = (iso: string, hoje: string) =>
  iso === hoje ? "hoje" : iso === somaDiasIso(hoje, 1) ? "amanhã" : iso === somaDiasIso(hoje, -1) ? "ontem" : `${diaSemana(`${iso}T15:00:00Z`).split("-")[0]}, ${ddmm(iso)}`;
const primeiro = (n: string | null | undefined) => (n ?? "").split(" ")[0];
const fichaLink = (p: PacienteAchado): { rotulo: string; para: string } => ({ rotulo: `Abrir ficha de ${primeiro(p.nome)}`, para: `/pacientes/${p.id}` });

async function ehAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  return Boolean(data);
}

async function ehClinico(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_clinico", { _user_id: ctx.userId });
  return Boolean(data);
}

const ABAS_PACIENTE = { evolucoes: "Evoluções", documentos: "Documentos", avaliacoes: "Avaliações", financeiro: "Financeiro", plano: "Plano terapêutico" } as const;
const ACESSO_CLINICO = "Esse recurso está disponível para a equipe clínica.";

/** Resolve o paciente ou devolve a resposta de "não encontrei / qual deles". */
async function paciente(ctx: Ctx, nome: string, texto: string, refazer: (nomeCompleto: string) => string): Promise<PacienteAchado | Resposta> {
  if (!nome) return { texto: "Qual paciente? Diga o nome.", sugestoes: [] };
  const a = await acharPaciente(ctx, nome);
  if (a.um) return a.um;
  if (!a.varios?.length) return { texto: `Não encontrei paciente com o nome “${nomeOriginal(texto, nome)}”.`, sugestoes: [] };
  return { texto: "Encontrei mais de um. Qual deles?", sugestoes: a.varios.slice(0, 5).map((p) => refazer(p.nome)) };
}
const ehResposta = (x: unknown): x is Resposta => typeof x === "object" && x !== null && "texto" in x;

/** Troca o nome digitado pelo nome completo no comando original (para os botões de "qual deles?"). */
function trocarNome(texto: string, nomeNorm: string, novo: string) {
  const alvo = new Set(nomeNorm.split(" "));
  const palavras = texto.split(/\s+/);
  const idx = palavras.findIndex((w) => alvo.has(norm(w)));
  if (idx < 0) return `${texto} ${novo}`;
  let fim = idx;
  while (fim + 1 < palavras.length && alvo.has(norm(palavras[fim + 1]))) fim++;
  return [...palavras.slice(0, idx), novo, ...palavras.slice(fim + 1)].join(" ");
}

type Ag = { id: string; inicio: string; fim: string; status: string; pacientes?: { nome: string } | null; profissionais?: { nome: string } | null; servicos?: { nome: string } | null };

async function atendimentosDoPaciente(ctx: Ctx, pid: string, de: string, ate: string, status?: string[]): Promise<Ag[]> {
  let q = ctx.supabase
    .from("agendamentos")
    .select("id, inicio, fim, status, pacientes(nome), profissionais(nome), servicos(nome)")
    .eq("paciente_id", pid)
    .gte("inicio", de)
    .lt("inicio", ate)
    .order("inicio");
  if (status) q = q.in("status", status);
  const { data } = await q.limit(20);
  return (data ?? []) as Ag[];
}

const resumoAg = (a: Ag) => `${a.pacientes?.nome ?? ""} · ${diaSemana(a.inicio).split("-")[0]} ${fmtDate(a.inicio).slice(0, 5)} às ${fmtTime(a.inicio)}${a.servicos?.nome ? ` (${a.servicos.nome})` : ""}`;

// ---------------------------------------------------------------------------
export async function responderExtra(x: Args): Promise<Resposta | null> {
  const { ctx, i, texto, acoes, hoje } = x;
  const db = ctx.supabase;
  const agora = new Date().toISOString();

  switch (i.tipo) {
    case "catalogo": {
      const clinico = await ehClinico(ctx);
      return {
        texto: [
          "Posso consultar a agenda, buscar horários e preparar agendamentos, remarcações e cancelamentos.",
          "Também posso abrir áreas como CRM e Financeiro, consultar cadastros e atualizar o telefone de um paciente após confirmação.",
          ...(clinico ? ["Posso pesquisar a biblioteca clínica e abrir o acompanhamento, a prescrição, as evoluções e os documentos de um paciente."] : []),
          "Você pode me pedir por texto ou por voz.",
        ].join("\n\n"),
        sugestoes: [
          "Agenda de hoje", "Abra o CRM", "Atualizar telefone de Ana Silva",
          ...(clinico ? ["Procure protocolos de ombro", "Abra o acompanhamento de Ana Silva"] : []),
        ],
      };
    }
    case "navegar": {
      const { rotulo, para, clinico } = PAGINAS_RESPIRA[i.pagina];
      if (clinico && !(await ehClinico(ctx))) return { texto: ACESSO_CLINICO, sugestoes: [] };
      // páginas com aba ("/financeiro?aba=despesas") vão pelo link com endereço completo
      // "recibo da Ana": abre o Comprovante já buscando "Ana" (/comprovante?busca=Ana)
      if (i.busca) {
        const url = `${para}${para.includes("?") ? "&" : "?"}busca=${encodeURIComponent(i.busca)}`;
        return { texto: `Abri a página ${rotulo} já buscando “${i.busca}” — é só escolher o paciente.`, sugestoes: [], links: [{ rotulo: `Abrir ${rotulo}`, url }] };
      }
      // "despesas de novembro": Despesas já no mês pedido (/financeiro?aba=despesas&mes=2026-11)
      if (i.mes && /^\d{4}-\d{2}$/.test(i.mes)) {
        const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
        const nomeMes = `${NOMES[Number(i.mes.slice(5, 7)) - 1]} de ${i.mes.slice(0, 4)}`;
        const url = `${para}${para.includes("?") ? "&" : "?"}mes=${i.mes}`;
        return { texto: `Abri a página ${rotulo} em ${nomeMes}.`, sugestoes: [], links: [{ rotulo: `Abrir ${rotulo} de ${nomeMes}`, url }] };
      }
      // "cadastrar lead": o CRM abre com o formulário "Novo lead"; quem salva é a pessoa (a Respira não cria lead sozinha)
      if (i.pagina === "novo lead") {
        return { texto: "Abri o CRM com o formulário de Novo lead — preencha nome, telefone e origem e toque em Salvar.", sugestoes: ["Leads novos de hoje", "Quem está esperando resposta?"], links: [{ rotulo: "Abrir Novo lead", url: para }] };
      }
      const link = para.includes("?") ? { rotulo: `Abrir ${rotulo}`, url: para } : { rotulo: `Abrir ${rotulo}`, para };
      return { texto: `Encontrei a página ${rotulo}.`, sugestoes: [], links: [link] };
    }
    case "agradecimento":
      return { texto: "De nada! 😊 Se precisar de mais alguma coisa, é só me chamar.", sugestoes: ["Agenda de hoje", "Resumo do dia"] };
    case "despedida":
      return { texto: "Até mais! 👋 Bom trabalho — quando precisar, é só me chamar.", sugestoes: ["Agenda de amanhã", "Resumo do dia"] };
    case "feriados": {
      // só leitura: feriados nacionais (fixos e Sexta-feira Santa). Carnaval e Corpus Christi são ponto facultativo.
      const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
      const todos = feriadosEntre(i.data, i.ate);
      const lista = i.limite ? todos.slice(0, i.limite) : todos;
      const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
      // "feriados desse mês" no começo do mês: marca os que já passaram, para não parecer que ainda vêm
      const quando = (iso: string) => (iso === hoje ? " (hoje)" : iso === somaDiasIso(hoje, 1) ? " (amanhã)" : iso < hoje ? " (já passou)" : "");
      const linha = (f: { data: string; nome: string }) =>
        `• ${DIAS[new Date(`${f.data}T12:00:00Z`).getUTCDay()]}, ${br(f.data)}${i.data.slice(0, 4) !== f.data.slice(0, 4) || i.ate.slice(0, 4) !== f.data.slice(0, 4) ? `/${f.data.slice(0, 4)}` : ""} — ${f.nome}${quando(f.data)}`;
      const periodo = i.limite ? "" : ` de ${br(i.data)} a ${br(i.ate)}${i.ate.slice(0, 4) !== hoje.slice(0, 4) ? `/${i.ate.slice(0, 4)}` : ""}`;
      // "quando é o carnaval?": a data pedida pelo nome e se ela é feriado nacional
      if (i.nome) {
        const nacional = feriadoNacional(i.data);
        const dia = `${DIAS[new Date(`${i.data}T12:00:00Z`).getUTCDay()]}, ${br(i.data)}/${i.data.slice(0, 4)}${quando(i.data)}`;
        return {
          texto: `${i.nome}: ${dia}.\n${nacional ? "É feriado nacional." : "Não é feriado nacional (ponto facultativo ou data comemorativa) — confira se a clínica vai abrir nesse dia."}`,
          sugestoes: [`Agenda de ${br(i.data)}`, "Próximos feriados"],
        };
      }
      // "amanhã é feriado?", "é feriado dia 25?": resposta direta de sim ou não para aquele dia
      if (i.data === i.ate && !i.limite) {
        const dia = `${DIAS[new Date(`${i.data}T12:00:00Z`).getUTCDay()]}, ${br(i.data)}${i.data.slice(0, 4) !== hoje.slice(0, 4) ? `/${i.data.slice(0, 4)}` : ""}${quando(i.data)}`;
        const nacional = feriadoNacional(i.data);
        if (nacional) return { texto: `Sim — ${dia} é feriado nacional: ${nacional}.`, sugestoes: [`Agenda de ${br(i.data)}`, "Próximos feriados"] };
        const depois = feriadosEntre(somaDiasIso(i.data, 1), somaDiasIso(i.data, 366))[0];
        const prox = depois ? ` O próximo é ${depois.nome}, ${DIAS[new Date(`${depois.data}T12:00:00Z`).getUTCDay()]}, ${br(depois.data)}${depois.data.slice(0, 4) !== hoje.slice(0, 4) ? `/${depois.data.slice(0, 4)}` : ""}.` : "";
        return {
          texto: `Não — ${dia} não é feriado nacional.${prox}\nFeriados estaduais e municipais não entram nessa conta.`,
          sugestoes: [`Agenda de ${br(i.data)}`, "Próximos feriados"],
        };
      }
      // sugere a agenda do primeiro feriado que ainda vem (antes, se o primeiro da lista já tinha passado, não sugeria nenhum)
      const primeiro = lista.find((f) => f.data >= hoje);
      const sugestoes = primeiro ? [`Agenda de ${br(primeiro.data)}`, i.limite === 1 ? "Próximos feriados" : "Agenda da semana"] : ["Próximos feriados"];
      if (!lista.length) {
        // período sem feriado ("tem feriado semana que vem?"): já diz qual é o próximo, para não precisar perguntar de novo
        const depois = i.ate >= hoje ? feriadosEntre(somaDiasIso(i.ate, 1), somaDiasIso(i.ate, 366))[0] : undefined;
        const prox = depois ? ` O próximo é ${depois.nome}, ${DIAS[new Date(`${depois.data}T12:00:00Z`).getUTCDay()]}, ${br(depois.data)}${depois.data.slice(0, 4) !== hoje.slice(0, 4) ? `/${depois.data.slice(0, 4)}` : ""}.` : "";
        return { texto: `Nenhum feriado nacional${periodo}.${prox}`, sugestoes: depois ? [`Agenda de ${br(depois.data)}`, "Próximos feriados"] : sugestoes };
      }
      const titulo = i.limite === 1 ? "Próximo feriado nacional:" : i.limite ? "Próximos feriados nacionais:" : `Feriados nacionais${periodo}:`;
      return {
        texto: `${titulo}\n${lista.map(linha).join("\n")}\n\nFeriados estaduais e municipais, Carnaval e Corpus Christi (ponto facultativo) não entram na lista.`,
        sugestoes,
      };
    }
    case "bloquear_agenda": {
      const dia = i.data ? `${i.data.slice(8, 10)}/${i.data.slice(5, 7)}` : null;
      // "a Juliana vai faltar amanhã" (Juliana é profissional): fala da ausência dela e já oferece a agenda dela no dia,
      // para avisar ou remarcar os pacientes. Se era uma paciente com o mesmo nome, ensina o comando de desmarcar.
      if (i.profissional) {
        const p = i.profissional;
        return {
          texto: `Entendi que ${p} não vai atender${dia ? ` em ${dia}` : ""}. Ainda não consigo bloquear a agenda de ${p} por aqui — abra a Agenda para organizar esse período. Antes, veja quem já está marcado com ${p} para avisar ou remarcar.\n\nSe era um paciente com esse nome, diga "desmarcar ${p}${dia ? ` ${dia}` : ""}".`,
          sugestoes: dia ? [`Agenda de ${p} de ${dia}`, "Agenda da semana"] : [`Agenda de ${p} da semana`, "Agenda da semana"],
          links: [{ rotulo: "Abrir Agenda", para: "/agenda" }],
        };
      }
      return {
        // com o dia citado ("vou folgar sexta"), o texto já fala dele para a pessoa saber que foi entendido
        texto: `Ainda não consigo bloquear horários, desmarcar todos de um dia, dar folga, marcar férias ou feriado/recesso na agenda por aqui. Abra a Agenda para organizar esse período — antes, se quiser, eu mostro quem já está marcado ${dia ? `em ${dia}` : "nesses dias"} para você avisar ou remarcar.`,
        // "cancela todos de sexta": a primeira sugestão já é a agenda daquele dia ("Agenda de 01/01")
        sugestoes: dia ? [`Agenda de ${dia}`, "Agenda da semana"] : ["Agenda de amanhã", "Agenda da semana"],
        links: [{ rotulo: "Abrir Agenda", para: "/agenda" }],
      };
    }
    case "buscar_biblioteca": {
      if (!(await ehClinico(ctx))) return { texto: ACESSO_CLINICO, sugestoes: [] };
      const biblioteca = i.modulo
        ? `/assistente-clinico?${new URLSearchParams({ modulo: i.modulo })}`
        : "/assistente-clinico";
      if (!i.busca) return { texto: "Abra a seção ou diga a região ou o nome que quer buscar.", sugestoes: [], links: [{ rotulo: i.modulo ?? "Biblioteca clínica", url: biblioteca }] };
      const resultados = buscarTopicosBiblioteca(i.busca, i.modulo);
      if (!resultados.length) {
        return { texto: "Não encontrei esse assunto no catálogo. Tente outra região ou nome.", sugestoes: [], links: [{ rotulo: "Abrir biblioteca", url: biblioteca }] };
      }
      return {
        texto: `Encontrei ${resultados.length} ${resultados.length === 1 ? "ficha" : "fichas"} no catálogo${resultados.length > 5 ? " e separei as primeiras cinco" : ""}. Confira o status de revisão na ficha antes do uso clínico.`,
        sugestoes: [],
        links: resultados.slice(0, 5).map(({ modulo, regiao, topico }) => ({
          rotulo: `${topico} · ${regiao} · ${modulo}`,
          url: `/assistente-clinico?${new URLSearchParams({ modulo, regiao, topico })}`,
        })),
      };
    }
    case "abrir_aba_paciente": {
      // Financeiro é aba da equipe (recepção também vê); as outras são clínicas
      if (i.aba !== "financeiro" && !(await ehClinico(ctx))) return { texto: ACESSO_CLINICO, sugestoes: [] };
      const rotulo = i.aba === "assistente" ? rotulosPaineisClinicos[i.painel] : ABAS_PACIENTE[i.aba];
      const p = await paciente(ctx, i.nome, texto, (n) => `Abrir ${rotulo} do paciente ${n}`);
      if (ehResposta(p)) return p;
      const busca = new URLSearchParams({ aba: i.aba });
      if (i.aba === "assistente") busca.set("painel", i.painel);
      // Pedido de link do portal: explica onde fica o botão (o link é gerado e copiado na prescrição)
      const dicaPortal = i.aba === "assistente" && i.painel === "exercicios" && /portal/i.test(texto)
        ? " Para o link do portal, use “Liberar no portal” (ou “Gerar novo link”) e depois “Copiar link”."
        : "";
      // Pedido de um documento específico ("atestado da Ana"): diz onde escolher o tipo (o texto já vem preenchido)
      const tipoDoc = i.aba === "documentos" ? tipoDocumentoPedido(texto) : null;
      const dicaDoc = tipoDoc ? ` Em “+ Emitir documento…”, escolha “${tipoDoc}”: o texto já vem preenchido com os dados do paciente.` : "";
      return { texto: `${rotulo} de ${p.nome}.${dicaPortal}${dicaDoc}`, sugestoes: [], links: [{ rotulo: `Abrir ${rotulo.toLowerCase()}`, url: `/pacientes/${p.id}?${busca}` }] };
    }
    case "atualizar_telefone": {
      if (!i.nome) return { texto: "Informe o nome do paciente. Por exemplo, “Atualizar telefone de Ana Silva”.", sugestoes: [] };
      if (!i.telefone) {
        // cita o paciente na pergunta ("Qual é o novo telefone de Ana Silva?") para a pessoa saber de quem está falando
        const quem = i.nome.split(" ").map((p) => (["da", "de", "do", "das", "dos", "e"].includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(" ");
        return { texto: `Qual é o novo telefone de ${quem}? Responda com DDD e número, por exemplo (31) 99999-0000.`, sugestoes: [] };
      }
      const telefone = /^[+() .\d-]+$/.test(i.telefone) ? normalizePhoneBR(i.telefone) : null;
      if (!telefone || !/^55[1-9]\d{9,10}$/.test(telefone)) {
        return { texto: "Informe um telefone brasileiro com DDD no comando. Por exemplo, “Atualizar telefone de Ana Silva para (31) 99999-0000”.", sugestoes: [] };
      }
      const p = await paciente(ctx, i.nome, texto, (n) => `Atualizar telefone de ${n} para ${formatPhone(telefone)}`);
      if (ehResposta(p)) return p;
      const { data, error } = await db.from("pacientes").select("telefone, telefone_e164, updated_at").eq("id", p.id).maybeSingle();
      if (error || !data) throw new Error("Não consegui consultar o cadastro. Tente novamente.");
      const atual = data.telefone_e164 ?? data.telefone;
      if (normalizePhoneBR(atual) === telefone) {
        return { texto: `${p.nome} já tem esse telefone cadastrado.`, sugestoes: [], links: [fichaLink(p)] };
      }
      acoes.push({
        id: novoId(), tipo: "atualizar_telefone", paciente_id: p.id, telefone, versao: data.updated_at,
        resumo: `${p.nome} · ${atual ? formatPhone(atual) : "Sem telefone"} → ${formatPhone(telefone)}`,
      });
      return { texto: "Confira o paciente e o novo número no cartão e confirme para salvar.", sugestoes: [], links: [fichaLink(p)] };
    }

    // ------------------------------------------------------------ presença
    case "status": {
      // sem nome ("marcar presença"): pede o nome com um exemplo e oferece a agenda de quem já veio (antes só "Qual paciente?")
      if (!i.nome) return { texto: "De qual paciente? Diga o nome, por exemplo: “Ana chegou” ou “marcar falta do Joaquim”.", sugestoes: ["Quem chegou hoje?", "Agenda de hoje"] };
      const p = await paciente(ctx, i.nome, texto, (n) => trocarNome(texto, i.nome, n));
      if (ehResposta(p)) return p;
      let lista: Ag[];
      if (i.data) lista = await atendimentosDoPaciente(ctx, p.id, localToISO(i.data, "00:00"), localToISO(i.data, "23:59"), ["agendado", "confirmado", "solicitado", "compareceu", "faltou"]);
      else if (i.status === "confirmado") lista = await atendimentosDoPaciente(ctx, p.id, agora, localToISO(somaDiasIso(hoje, 60), "23:59"), ["agendado", "solicitado", "confirmado"]);
      else lista = (await atendimentosDoPaciente(ctx, p.id, localToISO(somaDiasIso(hoje, -3), "00:00"), localToISO(hoje, "23:59"), ["agendado", "confirmado", "compareceu", "faltou"])).reverse();
      const alvo = lista[0];
      if (!alvo) return { texto: `Não achei atendimento de ${p.nome}${i.data ? ` em ${ddmm(i.data)}` : i.status === "confirmado" ? " marcado" : " nos últimos dias"}.`, sugestoes: [`Em que horário está ${p.nome}?`] };
      if (alvo.status === i.status) return { texto: `${p.nome} já está como “${STATUS_TXT[i.status]}” (${resumoAg(alvo).split(" · ")[1]}).`, sugestoes: [] };
      const verbo = i.status === "confirmado" ? "Confirmar presença" : i.status === "faltou" ? "Marcar falta" : "Marcar que compareceu";
      acoes.push({ id: novoId(), tipo: "status", resumo: `${verbo}: ${resumoAg(alvo)}`, agendamento_id: alvo.id, status: i.status });
      return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
    }

    case "nao_confirmados": {
      const { data } = await db
        .from("agendamentos")
        .select("id, inicio, status, pacientes(nome, telefone_e164), profissionais(nome)")
        .in("status", ["agendado", "solicitado"])
        .gte("inicio", localToISO(i.data, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(i.data, 1), "00:00"))
        .order("inicio");
      const lista = (data ?? []) as (Ag & { pacientes: { nome: string; telefone_e164: string | null } | null })[];
      if (!lista.length) return { texto: `Todos os atendimentos de ${diaTxt(i.data, hoje)} estão confirmados (ou não há atendimentos). 👍`, sugestoes: [] };
      return {
        texto: `Ainda não confirmaram (${diaTxt(i.data, hoje)}):\n${lista.map((a) => `• ${fmtTime(a.inicio)} ${a.pacientes?.nome} – ${primeiro(a.profissionais?.nome)}${a.status === "solicitado" ? " ⏳" : ""}`).join("\n")}`,
        sugestoes: [i.data === somaDiasIso(hoje, 1) ? "Enviar lembretes de amanhã" : `Enviar lembretes dia ${ddmm(i.data)}`],
      };
    }

    case "evolucoes_pendentes": {
      // só leitura: atendimentos com presença no período que ainda não têm evolução (pelo atendimento ou pelo dia)
      if (!(await ehClinico(ctx))) return { texto: ACESSO_CLINICO, sugestoes: [] };
      const { data: ags } = await db
        .from("agendamentos")
        .select("id, inicio, paciente_id, pacientes(nome), profissionais(nome)")
        .eq("status", "compareceu")
        .gte("inicio", localToISO(i.data, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"))
        .order("inicio");
      const lista = (ags ?? []) as { id: string; inicio: string; paciente_id: string; pacientes: { nome: string } | null; profissionais: { nome: string } | null }[];
      const periodo = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      // botão para olhar um período maior: de um dia → a semana; de até uma semana → o mês
      const ampliar = i.data === i.ate ? ["Evoluções pendentes da semana"] : i.data >= somaDiasIso(i.ate, -7) && i.data !== `${i.ate.slice(0, 8)}01` ? ["Evoluções pendentes do mês"] : [];
      if (!lista.length) return { texto: `Nenhum atendimento com presença marcada ${periodo}.`, sugestoes: ["Quem chegou hoje?", ...ampliar] };
      const { data: evs, error } = await db
        .from("evolucoes")
        .select("agendamento_id, paciente_id, data")
        .in("paciente_id", [...new Set(lista.map((a) => a.paciente_id))])
        .gte("data", i.data)
        .lte("data", i.ate)
        .is("deleted_at", null);
      if (error) return { texto: "Só fisioterapeutas e administradores podem ver evoluções.", sugestoes: [] };
      const porAtendimento = new Set((evs ?? []).map((e) => e.agendamento_id).filter(Boolean));
      const porDia = new Set((evs ?? []).map((e) => `${e.paciente_id}|${e.data}`));
      // dia local (America/Sao_Paulo, -03:00 fixo)
      const diaLocal = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
      const pendentes = lista.filter((a) => !porAtendimento.has(a.id) && !porDia.has(`${a.paciente_id}|${diaLocal(a.inicio)}`));
      if (!pendentes.length) return { texto: `Todas as evoluções ${periodo} estão em dia. 🎉`, sugestoes: ampliar };
      const primeiros = [...new Map(pendentes.map((a) => [a.paciente_id, a])).values()].slice(0, 3);
      return {
        texto: `Atendimentos sem evolução ${periodo} (${pendentes.length}):\n${pendentes.slice(0, 30).map((a) => `• ${fmtDate(a.inicio).slice(0, 5)} ${fmtTime(a.inicio)} ${a.pacientes?.nome ?? "?"}${a.profissionais?.nome ? ` – ${primeiro(a.profissionais.nome)}` : ""}`).join("\n")}${pendentes.length > 30 ? `\n• … e mais ${pendentes.length - 30}` : ""}`,
        sugestoes: ampliar,
        links: primeiros.map((a) => ({ rotulo: `Evoluções de ${primeiro(a.pacientes?.nome)}`, url: `/pacientes/${a.paciente_id}?aba=evolucoes` })),
      };
    }
    case "cadastrar_paciente": {
      // "Nova paciente Maria": já sugere o agendamento com o nome dito (continua passando pelo cartão de Confirmar)
      if (i.nome) {
        const nomeFmt = i.nome.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        const sugestao = `Paciente novo ${nomeFmt} amanhã às 10h`;
        return {
          texto: `Ainda não crio cadastros por aqui. Para cadastrar ${nomeFmt}, abra Pacientes e toque em “Novo paciente”. Se ${nomeFmt} já quer marcar horário, diga o dia e a hora, por exemplo: “${sugestao}”, e eu preparo o agendamento para você confirmar.`,
          sugestoes: [sugestao],
          links: [{ rotulo: "Abrir Pacientes", para: "/pacientes" }],
        };
      }
      return {
        texto: "Ainda não crio cadastros por aqui. Abra Pacientes e toque em “Novo paciente” para cadastrar. Se for alguém que já quer marcar horário, posso preparar o agendamento: diga, por exemplo, “Paciente novo Pedro amanhã às 10h”.",
        sugestoes: ["Paciente novo Pedro amanhã às 10h"],
        links: [{ rotulo: "Abrir Pacientes", para: "/pacientes" }],
      };
    }
    case "faltas": {
      // "quantas faltas a Alice tem?": só as faltas desse paciente no período (só leitura)
      if (i.nome) {
        const p = await paciente(ctx, i.nome, texto, (n) => `Faltas de ${n}`);
        if (ehResposta(p)) return p;
        const { data: dele } = await db
          .from("agendamentos")
          .select("id, inicio, status, servicos(nome)")
          .eq("paciente_id", p.id)
          .eq("status", "faltou")
          .gte("inicio", localToISO(i.data, "00:00"))
          .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"))
          .order("inicio", { ascending: false });
        const faltas = (dele ?? []) as Ag[];
        const quando = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
        if (!faltas.length) return { texto: `${p.nome} não faltou nenhuma vez ${quando}. 🎉`, sugestoes: [`Quando ${p.nome} veio pela última vez?`], links: [fichaLink(p)] };
        // presenças no mesmo período: mostra a proporção ("2 de 10 atendimentos") para saber se a falta é frequente
        const { count: veio } = await db
          .from("agendamentos")
          .select("id", { count: "exact", head: true })
          .eq("paciente_id", p.id)
          .eq("status", "compareceu")
          .gte("inicio", localToISO(i.data, "00:00"))
          .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"));
        const total = faltas.length + (veio ?? 0);
        const proporcao = veio != null ? ` (${faltas.length} de ${total} ${total === 1 ? "atendimento" : "atendimentos"}, ${Math.round((faltas.length / total) * 100)}%)` : "";
        return {
          texto: `${p.nome} faltou ${faltas.length === 1 ? "1 vez" : `${faltas.length} vezes`} ${quando}${proporcao}:\n${faltas.slice(0, 15).map((a) => `• ${fmtDate(a.inicio).slice(0, 5)} ${fmtTime(a.inicio)}${a.servicos?.nome ? ` (${a.servicos.nome})` : ""}`).join("\n")}${faltas.length > 15 ? `\n• … e mais ${faltas.length - 15}` : ""}`,
          sugestoes: [`Telefone de ${p.nome}`, `Horários de ${p.nome}`],
          links: [fichaLink(p)],
        };
      }
      const { data } = await db
        .from("agendamentos")
        .select("id, inicio, status, pacientes(nome), profissionais(nome), servicos(nome)")
        .eq("status", "faltou")
        .gte("inicio", localToISO(i.data, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"))
        .order("inicio");
      const lista = (data ?? []) as Ag[];
      const periodo = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      if (!lista.length) return { texto: `Nenhuma falta ${periodo}. 🎉`, sugestoes: i.data === i.ate ? ["Faltas da semana"] : [] };
      // atalhos para ligar e remarcar quem faltou (só leitura: mostra o telefone)
      // num dia só, a lista mostra só a hora (a data já está no título "Faltas de hoje")
      const nomes = [...new Set(lista.map((a) => a.pacientes?.nome).filter((n): n is string => Boolean(n)))].slice(0, 3);
      // período com vários dias: quem faltou 2+ vezes aparece primeiro (ajuda a decidir quem ligar)
      const contagem = new Map<string, number>();
      for (const a of lista) if (a.pacientes?.nome) contagem.set(a.pacientes.nome, (contagem.get(a.pacientes.nome) ?? 0) + 1);
      const repetidos = [...contagem].filter(([, n]) => n > 1).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "pt-BR"));
      const ranking = i.data !== i.ate && repetidos.length ? `Quem mais faltou: ${repetidos.slice(0, 5).map(([n, q]) => `${n} (${q})`).join(", ")}\n` : "";
      const ligar = i.data !== i.ate && repetidos.length ? [...new Set([...repetidos.map(([n]) => n), ...nomes])].slice(0, 3) : nomes;
      // período com vários dias: a taxa de faltas (faltas ÷ faltas + presenças marcadas), para "qual a taxa de faltas?"
      let taxa = "";
      if (i.data !== i.ate) {
        const { count: presencas } = await db
          .from("agendamentos")
          .select("id", { count: "exact", head: true })
          .eq("status", "compareceu")
          .gte("inicio", localToISO(i.data, "00:00"))
          .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"));
        const total = lista.length + (presencas ?? 0);
        if (presencas != null && total) taxa = `Taxa de faltas: ${Math.round((lista.length / total) * 100)}% (${lista.length} de ${total} ${total === 1 ? "atendimento" : "atendimentos"} com presença ou falta marcada)\n`;
      }
      return {
        texto: `Faltas ${periodo} (${lista.length}):\n${taxa}${ranking}${lista.slice(0, 30).map((a) => `• ${i.data === i.ate ? "" : `${fmtDate(a.inicio).slice(0, 5)} `}${fmtTime(a.inicio)} ${a.pacientes?.nome}${a.servicos?.nome ? ` (${a.servicos.nome})` : ""}`).join("\n")}${lista.length > 30 ? `\n• … e mais ${lista.length - 30}` : ""}`,
        sugestoes: ligar.map((n) => `Telefone de ${n}`),
      };
    }

    case "cancelados": {
      // só leitura: atendimentos cancelados no período (pela data do horário), com atalho para reagendar
      const { data } = await db
        .from("agendamentos")
        .select("id, inicio, status, pacientes(nome), profissionais(nome), servicos(nome)")
        .eq("status", "cancelado")
        .gte("inicio", localToISO(i.data, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(i.ate, 1), "00:00"))
        .order("inicio");
      const lista = (data ?? []) as Ag[];
      const periodo = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      // dia futuro ("quem vai faltar amanhã?"): ninguém desmarcou AINDA; sugere ver quem falta confirmar
      if (!lista.length && i.data > hoje && i.data === i.ate) {
        return {
          texto: `Ninguém desmarcou ${periodo} até agora. 👍 Quem ainda não confirmou pode faltar sem avisar.`,
          sugestoes: i.data === somaDiasIso(hoje, 1) ? ["Confirmações de amanhã", "Cancelamentos da semana"] : ["Cancelamentos da semana"],
        };
      }
      if (!lista.length) return { texto: `Nenhum atendimento cancelado ${periodo}. 👍`, sugestoes: i.data === i.ate ? ["Cancelamentos da semana"] : [] };
      const nomes = [...new Set(lista.map((a) => a.pacientes?.nome).filter((n): n is string => Boolean(n)))].slice(0, 3);
      return {
        texto: `Cancelados ${periodo} (${lista.length}):\n${lista.slice(0, 30).map((a) => `• ${fmtDate(a.inicio).slice(0, 5)} ${fmtTime(a.inicio)} ${a.pacientes?.nome}${a.servicos?.nome ? ` (${a.servicos.nome})` : ""} – ${primeiro(a.profissionais?.nome)}`).join("\n")}${lista.length > 30 ? `\n• … e mais ${lista.length - 30}` : ""}`,
        sugestoes: nomes.map((n) => `Telefone de ${n}`),
      };
    }

    case "proximo_livre": {
      const prof = x.profissionais.find((p) => p.nome === i.profissional) ?? null;
      const serv = x.servicos.find((s) => s.nome === i.servico) ?? null;
      for (let d = 0; d < 21; d++) {
        const dia = somaDiasIso(hoje, d);
        const r = (await executarFerramenta(ctx, "horarios_livres", { data: dia, profissional_id: prof?.id, servico_id: serv?.id }, [])) as { livres?: Record<string, string[]>; aviso?: string };
        if (r.aviso) return { texto: r.aviso, sugestoes: [] };
        const ent = Object.entries(r.livres ?? {}).filter(([, hs]) => hs.length);
        if (ent.length) {
          // Diz o serviço pedido no título e oferece ver todos os livres daquele dia (antes sem atalho, e com mais de
          // 8 horários a lista terminava em "…" sem como ver o resto)
          const ddmm = `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
          return {
            texto: `Próximo horário livre${serv ? ` para ${serv.nome}` : ""}${prof ? ` de ${primeiro(prof.nome)}` : ""}: ${diaTxt(dia, hoje)}\n${ent.map(([p, hs]) => `• ${primeiro(p)}: ${hs.slice(0, 8).join(", ")}${hs.length > 8 ? "…" : ""}`).join("\n")}`,
            sugestoes: [`Horários livres ${ddmm}${prof ? ` de ${prof.nome}` : ""}${serv ? ` ${serv.nome}` : ""}`],
          };
        }
      }
      return { texto: "Não encontrei horário livre nas próximas 3 semanas.", sugestoes: [] };
    }

    // ------------------------------------------------------------ agendamento fixo semanal
    case "agendar_serie": {
      const base = { ...i, tipo: "agendar" as const };
      const comando = (o: Parameters<typeof comandoAgendar>[1]) => `${comandoAgendar(base, o)} por ${i.semanas} semanas`;
      if (!i.nome) return { texto: "Qual paciente? Ex.: “Agendar Joaquim toda quarta às 15h pilates por 4 semanas”.", sugestoes: [] };
      if (!i.data || !i.hora) return { texto: "Diga o dia da semana e a hora. Ex.: “Agendar Joaquim toda quarta às 15h pilates por 4 semanas”.", sugestoes: [] };
      let pac: PacienteAchado | null = null;
      if (!i.novo) {
        const a = await acharPaciente(ctx, i.nome);
        if (!a.um) {
          if (!a.varios?.length) {
            const n = nomeOriginal(texto, i.nome);
            return { texto: `Não encontrei “${n}”. É paciente novo?`, sugestoes: [comando({ novo: true, nome: n })] };
          }
          return { texto: "Encontrei mais de um. Qual deles?", sugestoes: a.varios.slice(0, 5).map((p) => comando({ nome: p.nome })) };
        }
        pac = a.um;
      }
      const nomeExibido = pac?.nome ?? nomeOriginal(texto, i.nome);
      let servico = x.servicos.find((s) => s.nome === i.servico);
      if (!servico && x.servicos.length === 1) servico = x.servicos[0];
      if (!servico && x.servicos.length > 1) return { texto: `Qual procedimento para ${nomeExibido}?`, sugestoes: x.servicos.slice(0, 6).map((s) => comando({ nome: nomeExibido, servico: s.nome })) };
      const prof = x.profissionais.find((p) => p.nome === i.profissional) ?? x.meuProf ?? (x.profissionais.length === 1 ? x.profissionais[0] : undefined);
      if (!prof) return { texto: "Com qual fisioterapeuta?", sugestoes: x.profissionais.slice(0, 6).map((p) => comando({ nome: nomeExibido, servico: servico?.nome ?? "", profissional: p.nome })) };
      const { data: s } = servico ? await db.from("servicos").select("duracao_min").eq("id", servico.id).maybeSingle() : { data: null };
      const dur = (s?.duracao_min ?? 50) * 60000;
      const horarios: { inicio: string; fim: string }[] = [];
      const conflitos: string[] = [];
      const diasMarcados: string[] = [];
      for (let k = 0; k < i.semanas; k++) {
        const dia = somaDiasIso(i.data, 7 * k);
        const inicio = localToISO(dia, i.hora);
        if (new Date(inicio).getTime() < Date.now()) continue;
        const fim = new Date(new Date(inicio).getTime() + dur).toISOString();
        // Grupo é permitido: só pula se o próprio paciente já tiver algo nesse horário.
        const { data: c } = pac ? await db.from("agendamentos").select("id").eq("paciente_id", pac.id).neq("status", "cancelado").lt("inicio", fim).gt("fim", inicio).limit(1) : { data: [] };
        if (c?.length) conflitos.push(ddmm(dia));
        else { horarios.push({ inicio, fim }); diasMarcados.push(dia); }
      }
      const primeiroHorario = horarios[0];
      if (!primeiroHorario) return { texto: `O paciente já tem atendimento em todos esses horários. Tente outra hora.`, sugestoes: [] };
      acoes.push({
        id: novoId(),
        tipo: "agendar_serie",
        resumo: `${nomeExibido}${pac ? "" : " (paciente novo)"} · ${servico?.nome ?? "Atendimento"} com ${prof.nome} · toda ${diaSemana(primeiroHorario.inicio)} às ${i.hora} · ${horarios.length} sessões: ${horarios.map((h) => fmtDate(h.inicio).slice(0, 5)).join(", ")}`,
        paciente_id: pac?.id ?? null,
        paciente_novo: pac ? null : { nome: nomeExibido, telefone: null },
        profissional_id: prof.id,
        servico_id: servico?.id ?? null,
        horarios,
      });
      // Sessão que cai em feriado nacional: só avisa (o horário continua no cartão; quem decide é a clínica)
      const emFeriado = diasMarcados
        .map((dia) => ({ dia, nome: feriadoNacional(dia) }))
        .filter((f) => f.nome);
      const avisoFeriado = emFeriado.length ? `Atenção: ${emFeriado.map((f) => `${ddmm(f.dia)} é ${f.nome}`).join("; ")} (feriado nacional) — se a clínica não abrir, desmarque depois. ` : "";
      return { texto: `${conflitos.length ? `Pulei ${conflitos.join(", ")} (o paciente já tem atendimento nesse horário). ` : ""}${avisoFeriado}Confira e confirme no cartão abaixo:`, sugestoes: [] };
    }

    // ------------------------------------------------------------ pedidos online
    case "pedidos": {
      const { data } = await db
        .from("agendamentos")
        .select("id, inicio, fim, status, pacientes(nome), profissionais(nome), servicos(nome)")
        .eq("status", "solicitado")
        .gte("inicio", agora)
        .order("inicio")
        .limit(20);
      const lista = (data ?? []) as Ag[];
      if (!lista.length) return { texto: "Nenhum pedido de agendamento aguardando aprovação. 👍", sugestoes: [] };
      return {
        texto: `Pedidos aguardando aprovação (${lista.length}):\n${lista.map((a) => `• ${resumoAg(a)} – ${primeiro(a.profissionais?.nome)}`).join("\n")}`,
        sugestoes: lista.slice(0, 4).map((a) => `Aprovar pedido de ${a.pacientes?.nome}`),
        links: [{ rotulo: "Abrir Aguardando aprovação", para: "/solicitacoes" }],
      };
    }
    case "aprovar": {
      const p = await paciente(ctx, i.nome, texto, (n) => `Aprovar pedido de ${n}`);
      if (ehResposta(p)) return p;
      const lista = await atendimentosDoPaciente(ctx, p.id, agora, localToISO(somaDiasIso(hoje, 120), "23:59"), ["solicitado"]);
      if (!lista.length) return { texto: `${p.nome} não tem pedido aguardando aprovação.`, sugestoes: ["Tem pedido para aprovar?"] };
      for (const a of lista.slice(0, 3)) acoes.push({ id: novoId(), tipo: "status", resumo: `Aprovar pedido: ${resumoAg(a)} com ${a.profissionais?.nome ?? ""}`, agendamento_id: a.id, status: "agendado" });
      return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
    }

    // ------------------------------------------------------------ pacientes
    case "telefone": {
      const p = await paciente(ctx, i.nome, texto, (n) => (/^\s*(?:respira[, ]+)?lig/i.test(texto) ? `Ligar para ${n}` : `Telefone de ${n}`));
      if (ehResposta(p)) return p;
      const { data } = await db.from("pacientes").select("telefone, telefone_e164, email").eq("id", p.id).maybeSingle();
      const tel = data?.telefone_e164 ?? data?.telefone;
      const links: { rotulo: string; para?: string; url?: string }[] = [fichaLink(p)];
      // Ligar funciona também com o telefone sem DDI; quem pediu "ligar" vê esse botão primeiro.
      const digitos = (data?.telefone ?? "").replace(/\D/g, "");
      const ligar = data?.telefone_e164 ? { rotulo: "Ligar", url: `tel:+${data.telefone_e164}` } : digitos.length >= 10 ? { rotulo: "Ligar", url: `tel:${digitos}` } : null;
      const whats = data?.telefone_e164 ? { rotulo: "Abrir no WhatsApp", url: `https://wa.me/${data.telefone_e164}` } : null;
      // "me lembra de ligar pra Ana": não há lembrete pessoal; o contato vem com o botão Ligar primeiro
      const lembrarLigar = /\blembr\S*\b.*\b(?:ligar|telefonar|retornar)\b/i.test(texto);
      const pediuLigar = lembrarLigar || /^\s*(?:respira[, ]+)?(?:lig|telefon)/i.test(texto);
      links.unshift(...[pediuLigar ? ligar : whats, pediuLigar ? whats : ligar].filter((l): l is { rotulo: string; url: string } => !!l));
      // "mensagens da Ana", "a Ana recebeu o lembrete?": o histórico das conversas fica na página WhatsApp
      const pediuConversa = !lembrarLigar && /mensage|conversa|lembrete|recado|recebeu|respondeu|\bviu\b|\bleu\b/i.test(texto);
      if (pediuConversa) links.push({ rotulo: "Abrir página WhatsApp", para: "/whatsapp" });
      const dica = lembrarLigar
        ? "\nAinda não guardo lembretes pessoais (não anotei nada). O botão Ligar já está aqui embaixo."
        : pediuConversa ? "\nO histórico de mensagens e lembretes enviados fica na página WhatsApp." : "";
      return { texto: (tel ? `${p.nome}: ${formatPhone(tel)}${data?.email ? `\n${data.email}` : ""}` : `${p.nome} não tem telefone cadastrado.`) + dica, sugestoes: [], links };
    }
    case "abrir": {
      const p = await paciente(ctx, i.nome, texto, (n) => `Abrir ficha de ${n}`);
      if (ehResposta(p)) return p;
      // "desfazer a falta da Alice": explica onde corrigir em vez de só mostrar a ficha
      const corrigir = /\b(?:desfaz|tir(?:ar|e|a)\b|remov|retir|apag|cancel|corrig)\S* (?:a |o )?(?:falta|presen[cç]a)\b/i.test(texto.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
      return {
        texto: corrigir
          ? `Para corrigir falta ou presença de ${p.nome}, abra o atendimento na Agenda (ou pela ficha) e mude o status. Ficha:`
          : `Ficha de ${p.nome}:`,
        sugestoes: corrigir ? [`Quando ${primeiro(p.nome)} veio pela última vez?`] : [],
        links: [fichaLink(p)],
      };
    }
    case "aniversariantes": {
      const { data } = await db.from("pacientes").select("id, nome, data_nascimento, telefone_e164").eq("ativo", true).not("data_nascimento", "is", null).limit(10000);
      const dias = new Set<string>();
      for (let d = i.data; d <= i.ate; d = somaDiasIso(d, 1)) dias.add(d.slice(5));
      const lista = ((data ?? []) as { id: string; nome: string; data_nascimento: string; telefone_e164: string | null }[])
        .filter((p) => dias.has(p.data_nascimento.slice(5)))
        .sort((a, b) => ((a.data_nascimento.slice(5) < i.data.slice(5) ? "1" : "0") + a.data_nascimento.slice(5)).localeCompare((b.data_nascimento.slice(5) < i.data.slice(5) ? "1" : "0") + b.data_nascimento.slice(5)));
      const periodo = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      // sem ninguém no dia, oferece olhar a semana; sem ninguém na semana, o mês (antes ficava sem botão)
      if (!lista.length) return { texto: `Nenhum aniversariante ${periodo}.`, sugestoes: i.data === i.ate ? ["Aniversariantes da semana"] : (i.data.endsWith("-01") && somaDiasIso(i.ate, 1).endsWith("-01") ? [] : ["Aniversariantes do mês"]) };
      // idade que completa no aniversário dentro do período (vale também quando o período atravessa o ano: 28/12 a 03/01)
      const idade = (n: string) => Number((n.slice(5) >= i.data.slice(5) ? i.data : i.ate).slice(0, 4)) - Number(n.slice(0, 4));
      return {
        texto: `🎂 Aniversariantes ${periodo}:\n${lista.map((p) => `• ${p.data_nascimento.slice(8)}/${p.data_nascimento.slice(5, 7)} ${p.nome} (${idade(p.data_nascimento)} anos)${p.telefone_e164 ? "" : " — sem telefone"}`).join("\n")}`,
        // botão curto (cabe no celular); a mensagem pronta aparece no cartão de Confirmar
        sugestoes: lista.filter((p) => p.telefone_e164).slice(0, 3).map((p) => `Mandar parabéns para ${p.nome}`),
      };
    }
    case "pacientes_ativos": {
      // só leitura: quantos cadastros estão ativos (e quantos inativos), sem listar nomes
      const [ativos, inativos] = await Promise.all([
        db.from("pacientes").select("id", { count: "exact", head: true }).eq("ativo", true),
        db.from("pacientes").select("id", { count: "exact", head: true }).eq("ativo", false),
      ]);
      if (ativos.error || ativos.count == null) return { texto: "Não consegui contar os pacientes agora. Tente de novo em instantes.", sugestoes: [] };
      const n = ativos.count;
      const inat = inativos.error ? null : inativos.count ?? 0;
      return {
        texto: `👥 ${n} paciente${n === 1 ? "" : "s"} ativo${n === 1 ? "" : "s"} na clínica.${inat ? `\n• Cadastros inativos: ${inat}` : ""}`,
        sugestoes: ["Pacientes novos este mês", "Pacientes sumidos", "Pacientes sem telefone"],
      };
    }
    case "precos": {
      // só leitura: serviços ativos com valor e duração (Configurações › Serviços). Com serviço citado, só ele.
      let q = db.from("servicos").select("nome, valor, duracao_min").eq("ativo", true).order("nome");
      if (i.servico) q = q.eq("nome", i.servico);
      const { data, error } = await q.limit(50);
      if (error) return { texto: "Não consegui consultar os serviços agora. Tente de novo em instantes.", sugestoes: [] };
      const lista = (data ?? []) as { nome: string; valor: number | null; duracao_min: number }[];
      if (!lista.length) return { texto: i.servico ? `Não achei o serviço ${i.servico} entre os ativos.` : "Nenhum serviço ativo cadastrado.", sugestoes: ["Tabela de preços"], links: [{ rotulo: "Serviços (Configurações)", para: "/configuracoes" }] };
      const linha = (s: { nome: string; valor: number | null; duracao_min: number }) => `• ${s.nome}: ${s.valor != null ? fmtMoney(Number(s.valor)) : "sem valor cadastrado"} (${s.duracao_min} min)`;
      return {
        // serviço sem valor ganha a dica de onde cadastrar (antes só "sem valor cadastrado", sem caminho)
        texto: `💲 ${i.servico ? "Valor do serviço" : "Valores dos serviços"}:\n${lista.map(linha).join("\n")}${lista.some((s) => s.valor == null) ? "\n\nℹ️ Para preencher o que está sem valor: Configurações › Serviços." : ""}`,
        sugestoes: i.servico ? ["Tabela de preços", `Horários livres de ${lista[0].nome} amanhã`] : ["Horários livres amanhã"],
        links: [{ rotulo: "Editar em Configurações", para: "/configuracoes" }],
      };
    }
    case "sem_telefone": {
      // só leitura: cadastros ativos sem telefone (não recebem lembretes de WhatsApp); botões levam à ficha para completar
      const { data, error, count } = await db
        .from("pacientes")
        .select("id, nome", { count: "exact" })
        .eq("ativo", true)
        .or("telefone_e164.is.null,telefone_e164.eq.")
        .order("nome")
        .limit(30);
      if (error) return { texto: "Não consegui consultar os cadastros agora. Tente de novo em instantes.", sugestoes: [] };
      const lista = (data ?? []) as { id: string; nome: string }[];
      const total = count ?? lista.length;
      if (!lista.length) return { texto: "Todos os pacientes ativos têm telefone cadastrado. 👏", sugestoes: ["Quantos pacientes ativos?"] };
      return {
        texto: `📵 Pacientes ativos sem telefone (${total}) – não recebem lembretes de WhatsApp:\n${lista.map((p) => `• ${p.nome}`).join("\n")}${total > lista.length ? `\n• … e mais ${total - lista.length}` : ""}`,
        sugestoes: lista.slice(0, 2).map((p) => `Atualizar telefone de ${p.nome}`),
        links: lista.slice(0, 3).map((p) => fichaLink(p)),
      };
    }
    case "pacientes_novos": {
      // só leitura: pacientes cadastrados no período (dia local, -03:00)
      const { data, error, count } = await db
        .from("pacientes")
        .select("id, nome, created_at", { count: "exact" })
        .gte("created_at", localToISO(i.data, "00:00"))
        .lt("created_at", localToISO(somaDiasIso(i.ate, 1), "00:00"))
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) return { texto: "Não consegui consultar os cadastros agora. Tente de novo em instantes.", sugestoes: [] };
      const lista = (data ?? []) as { id: string; nome: string; created_at: string }[];
      const total = count ?? lista.length;
      const periodo = i.data === i.ate ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      // botões para comparar com o outro mês e ver o total de ativos (antes a lista não trazia nenhum)
      const mesAtual = i.data.slice(0, 7) === hoje.slice(0, 7);
      const comparar = mesAtual ? "Pacientes novos no mês passado" : "Pacientes novos este mês";
      if (!lista.length) return { texto: `Nenhum paciente novo cadastrado ${periodo}.`, sugestoes: ["Leads novos hoje", comparar] };
      return {
        texto: `Pacientes novos ${periodo} (${total}):\n${lista.map((p) => `• ${fmtDate(p.created_at).slice(0, 5)} ${p.nome}`).join("\n")}${total > lista.length ? `\n• … e mais ${total - lista.length}` : ""}`,
        sugestoes: [comparar, "Quantos pacientes ativos?"],
        links: lista.slice(0, 3).map((p) => fichaLink(p)),
      };
    }
    case "inativos": {
      const corte = localToISO(somaDiasIso(hoje, -i.dias), "00:00");
      const [{ data: pacs }, { data: ags }] = await Promise.all([
        db.from("pacientes").select("id, nome, telefone_e164").eq("ativo", true).limit(10000),
        db.from("agendamentos").select("paciente_id, inicio, status").neq("status", "cancelado").gte("inicio", localToISO(somaDiasIso(hoje, -365), "00:00")).order("inicio", { ascending: false }).limit(20000),
      ]);
      const ultimo = new Map<string, string>();
      const futuro = new Set<string>();
      for (const a of (ags ?? []) as { paciente_id: string; inicio: string; status: string }[]) {
        if (a.inicio > agora && a.status !== "faltou") futuro.add(a.paciente_id);
        else if (a.status !== "faltou" && (ultimo.get(a.paciente_id) ?? "") < a.inicio) ultimo.set(a.paciente_id, a.inicio);
      }
      const lista = ((pacs ?? []) as { id: string; nome: string }[])
        .filter((p) => ultimo.has(p.id) && !futuro.has(p.id) && ultimo.get(p.id)! < corte)
        .sort((a, b) => ultimo.get(b.id)!.localeCompare(ultimo.get(a.id)!));
      // botão de outro período: lista vazia → período menor; lista longa → só os parados há mais tempo (só leitura)
      const menor = i.dias > 15 ? 15 : i.dias > 7 ? 7 : null;
      if (!lista.length) return { texto: `Nenhum paciente parado há mais de ${i.dias} dias. 👏`, sugestoes: menor ? [`Pacientes parados há mais de ${menor} dias`] : [] };
      const maior = lista.length > 20 && i.dias < 180 ? Math.min(i.dias * 2, 180) : null;
      return {
        texto: `Pacientes sem atendimento há mais de ${i.dias} dias e sem nada marcado (${lista.length}):\n${lista.slice(0, 20).map((p) => `• ${p.nome} – último em ${fmtDate(ultimo.get(p.id)!)}${diasAtras(ultimo.get(p.id)!, hoje)}`).join("\n")}${lista.length > 20 ? `\n…e mais ${lista.length - 20} na lista de Pacientes` : ""}`,
        sugestoes: [
          ...lista.slice(0, 2).map((p) => `Mandar mensagem para ${p.nome}: Oi, ${primeiro(p.nome)}! Sentimos sua falta aqui na Respirando Movimento 💙 Vamos marcar um horário para continuar seu tratamento?`),
          ...(maior ? [`Pacientes parados há mais de ${maior} dias`] : []),
        ],
        links: [{ rotulo: "Abrir Pacientes", para: "/pacientes" }],
      };
    }
    case "ultima_evolucao": {
      const p = await paciente(ctx, i.nome, texto, (n) => `Última evolução de ${n}`);
      if (ehResposta(p)) return p;
      const { data, error } = await db.from("evolucoes").select("data, conduta, dor_eva, profissionais(nome)").eq("paciente_id", p.id).is("deleted_at", null).order("data", { ascending: false }).limit(1);
      if (error) return { texto: "Só fisioterapeutas e administradores podem ver evoluções.", sugestoes: [] };
      const e = (data ?? [])[0] as { data: string; conduta: string; dor_eva: number | null; profissionais: { nome: string } | null } | undefined;
      // atalho de um toque para escrever a próxima evolução (abre a aba Evoluções, nada é gravado)
      const escrever = `Escrever evolução de ${p.nome}`;
      if (!e) return { texto: `${p.nome} ainda não tem evolução registrada.`, sugestoes: [escrever], links: [fichaLink(p)] };
      const conduta = e.conduta.length > 600 ? `${e.conduta.slice(0, 600)}…` : e.conduta;
      return { texto: `Última evolução de ${p.nome} (${fmtDate(`${e.data}T15:00:00Z`)}${e.profissionais?.nome ? `, ${primeiro(e.profissionais.nome)}` : ""}${e.dor_eva != null ? `, dor ${e.dor_eva}/10` : ""}):\n${conduta}`, sugestoes: [escrever], links: [fichaLink(p)] };
    }

    case "ultima_visita": {
      // só leitura: último atendimento passado (presença marcada ou não), a última falta e o próximo horário
      const p = await paciente(ctx, i.nome, texto, (n) => `Quando ${n} veio pela última vez?`);
      if (ehResposta(p)) return p;
      const agora = new Date().toISOString();
      // "quantas vezes a Ana veio?": também conta presenças e faltas dos últimos 90 dias (contagem, sem baixar linhas)
      const desde90 = new Date(Date.now() - 90 * 86400000).toISOString();
      const [{ data: veio }, { data: faltou }, { data: prox }, { count: nPres }, { count: nFaltas }] = await Promise.all([
        db.from("agendamentos").select("id, inicio, fim, status, profissionais(nome), servicos(nome)").eq("paciente_id", p.id).in("status", ["compareceu", "agendado", "confirmado"]).lte("inicio", agora).order("inicio", { ascending: false }).limit(1),
        db.from("agendamentos").select("id, inicio, fim, status").eq("paciente_id", p.id).eq("status", "faltou").lte("inicio", agora).order("inicio", { ascending: false }).limit(1),
        db.from("agendamentos").select("id, inicio, fim, status").eq("paciente_id", p.id).in("status", ["agendado", "confirmado"]).gte("inicio", agora).order("inicio").limit(1),
        db.from("agendamentos").select("id", { count: "exact", head: true }).eq("paciente_id", p.id).eq("status", "compareceu").gte("inicio", desde90).lte("inicio", agora),
        db.from("agendamentos").select("id", { count: "exact", head: true }).eq("paciente_id", p.id).eq("status", "faltou").gte("inicio", desde90).lte("inicio", agora),
      ]);
      const u = ((veio ?? []) as Ag[])[0];
      const f = ((faltou ?? []) as Ag[])[0];
      const n = ((prox ?? []) as Ag[])[0];
      const quando = (a: Ag) => `${diaSemana(a.inicio).split("-")[0]} ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)}`;
      const linhas = [
        u ? `${p.nome} veio pela última vez ${quando(u)}${u.servicos?.nome ? ` (${u.servicos.nome})` : ""}${u.profissionais?.nome ? ` com ${primeiro(u.profissionais.nome)}` : ""}${u.status === "compareceu" ? "" : " (presença não marcada)"} — ${haQuantoTempo(-diasAte(todayISO(new Date(u.inicio))))}.` : `Não encontrei atendimento anterior de ${p.nome}.`,
        f && (!u || f.inicio > u.inicio) ? `Depois disso faltou ${quando(f)}.` : "",
        n ? `Próximo horário: ${quando(n)}.` : "Não tem horário marcado daqui para frente.",
        (nPres ?? 0) + (nFaltas ?? 0) > 0 ? `Últimos 90 dias: ${nPres ?? 0} ${nPres === 1 ? "presença marcada" : "presenças marcadas"} e ${nFaltas ?? 0} ${nFaltas === 1 ? "falta" : "faltas"}.` : "",
      ].filter(Boolean);
      // veio mas a presença não foi marcada: sugere marcar (passa pelo cartão de Confirmar)
      const sugestoes = [u && u.status !== "compareceu" ? `Marcar presença de ${p.nome} ${fmtDate(u.inicio)}` : "", n ? "" : `Agendar ${p.nome}`].filter(Boolean);
      return { texto: linhas.join("\n"), sugestoes, links: [fichaLink(p)] };
    }

    // ------------------------------------------------------------ WhatsApp
    case "mensagem": {
      if (i.nome && !i.texto) return { texto: `O que você quer dizer para ${i.nome.replace(/\b\w/g, (c) => c.toUpperCase())}? Escreva só o texto; antes de enviar aparece o cartão para você confirmar.`, sugestoes: [] };
      if (!i.nome || !i.texto) return { texto: "Diga para quem e o quê. Ex.: “Mandar mensagem para Alice: chego 10 minutos atrasado”.", sugestoes: [] };
      const p = await paciente(ctx, i.nome, texto, (n) => trocarNome(texto, i.nome, n));
      if (ehResposta(p)) {
        // Pode ser um lead do CRM
        const { data: leads } = await db.from("leads").select("id, nome, telefone_e164").not("telefone_e164", "is", null).limit(2000);
        const l = ((leads ?? []) as { id: string; nome: string; telefone_e164: string }[]).find((x) => norm(x.nome) === i.nome || norm(x.nome).startsWith(`${i.nome} `));
        if (!l) return p;
        acoes.push({ id: novoId(), tipo: "whatsapp", resumo: `Para ${l.nome} (${formatPhone(l.telefone_e164)}): “${i.texto}”`, telefone: l.telefone_e164, texto: i.texto, paciente_id: null, lead_id: l.id });
        return { texto: "Confira a mensagem e confirme o envio:", sugestoes: [] };
      }
      const { data } = await db.from("pacientes").select("telefone_e164").eq("id", p.id).maybeSingle();
      if (!data?.telefone_e164) return { texto: `${p.nome} não tem WhatsApp cadastrado.`, sugestoes: [], links: [fichaLink(p)] };
      acoes.push({ id: novoId(), tipo: "whatsapp", resumo: `Para ${p.nome} (${formatPhone(data.telefone_e164)}): “${i.texto}”`, telefone: data.telefone_e164, texto: i.texto, paciente_id: p.id, lead_id: null });
      return { texto: "Confira a mensagem e confirme o envio:", sugestoes: [] };
    }
    case "link": {
      const p = await paciente(ctx, i.nome, texto, (n) => `Mandar link de agendamento para ${n}`);
      if (ehResposta(p)) return p;
      const { data } = await db.from("pacientes").select("telefone_e164").eq("id", p.id).maybeSingle();
      if (!data?.telefone_e164) return { texto: `${p.nome} não tem WhatsApp cadastrado.`, sugestoes: [], links: [fichaLink(p)] };
      const url = `${x.origem || process.env["APP_BASE_URL"] || "https://sistema.respirandomovimento.workers.dev"}/agendar`;
      const msg = `Olá, ${primeiro(p.nome)}! 😊 Para agendar seu horário na Respirando Movimento é só escolher o dia e a hora por este link: ${url}`;
      acoes.push({ id: novoId(), tipo: "whatsapp", resumo: `Para ${p.nome}: “${msg}”`, telefone: data.telefone_e164, texto: msg, paciente_id: p.id, lead_id: null });
      return { texto: "Confira a mensagem e confirme o envio:", sugestoes: [] };
    }
    case "lembretes": {
      // "Mandar lembrete pra Ana": só o próximo horário dessa paciente (mesmo envio e mesmas regras do lembrete
      // automático), sempre pelo cartão de Confirmar
      if (i.nome) {
        const p = await paciente(ctx, i.nome, texto, (n) => trocarNome(texto, i.nome ?? "", n));
        if (ehResposta(p)) return p;
        const de = i.data > hoje ? localToISO(i.data, "00:00") : new Date().toISOString();
        const [a] = await atendimentosDoPaciente(ctx, p.id, de, localToISO(somaDiasIso(i.data, 30), "23:59"), ["agendado", "confirmado"]);
        if (!a) return { texto: `${p.nome} não tem horário marcado ${i.data > hoje ? `a partir de ${diaTxt(i.data, hoje)}` : "daqui para frente"}.`, sugestoes: [`Agendar ${p.nome}`], links: [fichaLink(p)] };
        const { data: cad } = await db.from("pacientes").select("telefone_e164, consentimento_whatsapp_at").eq("id", p.id).maybeSingle();
        if (!cad?.telefone_e164 || !cad.consentimento_whatsapp_at)
          return { texto: `${p.nome} não pode receber lembrete: falta ${cad?.telefone_e164 ? "a autorização (“Autoriza WhatsApp”)" : "o WhatsApp"} no cadastro.`, sugestoes: [], links: [fichaLink(p)] };
        acoes.push({ id: novoId(), tipo: "lembretes", resumo: `Enviar agora o lembrete para ${p.nome} do horário de ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)}${a.servicos?.nome ? ` (${a.servicos.nome})` : ""}`, agendamento_ids: [a.id] });
        return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
      }
      const { data } = await db
        .from("agendamentos")
        .select("id, inicio, pacientes(nome, telefone_e164, consentimento_whatsapp_at)")
        .in("status", ["agendado", "confirmado"])
        .gte("inicio", localToISO(i.data, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(i.data, 1), "00:00"))
        .order("inicio");
      const lista = (data ?? []) as { id: string; inicio: string; pacientes: { nome: string; telefone_e164: string | null; consentimento_whatsapp_at: string | null } | null }[];
      if (!lista.length) return { texto: `Não há atendimentos ${diaTxt(i.data, hoje)}.`, sugestoes: [] };
      const aptos = lista.filter((a) => a.pacientes?.telefone_e164 && a.pacientes.consentimento_whatsapp_at);
      const fora = lista.filter((a) => !aptos.includes(a));
      if (!aptos.length) return { texto: `Nenhum paciente de ${diaTxt(i.data, hoje)} pode receber lembrete: falta WhatsApp ou a autorização (“Autoriza WhatsApp”) no cadastro.`, sugestoes: [] };
      acoes.push({ id: novoId(), tipo: "lembretes", resumo: `Enviar agora o lembrete para ${aptos.length} paciente(s) de ${diaTxt(i.data, hoje)}: ${aptos.map((a) => primeiro(a.pacientes?.nome)).join(", ")}`, agendamento_ids: aptos.map((a) => a.id) });
      return {
        texto: `${fora.length ? `Sem WhatsApp ou sem autorização (não recebem): ${fora.map((a) => a.pacientes?.nome).join(", ")}.\n` : ""}Confira e confirme no cartão abaixo:`,
        sugestoes: [],
      };
    }

    // ------------------------------------------------------------ CRM
    case "crm_esperando": {
      const { data } = await db.from("leads").select("id, nome, aguardando_desde, crm_etapas!inner(tipo)").not("aguardando_desde", "is", null).eq("crm_etapas.tipo", "aberta").order("aguardando_desde").limit(20);
      const lista = (data ?? []) as { nome: string; aguardando_desde: string }[];
      // botões para o próximo passo natural no CRM (antes a resposta terminava sem sugestão)
      const sugestoes = ["Leads novos hoje", "Ações atrasadas no CRM"];
      if (!lista.length) return { texto: "Ninguém esperando resposta no WhatsApp. 👏", sugestoes, links: [{ rotulo: "Abrir CRM", para: "/crm" }] };
      const min = (d: string) => Math.round((Date.now() - new Date(d).getTime()) / 60000);
      // "agora há pouco" em vez de "há 0 min"; legenda do 🔴 para quem não sabe o que ele significa
      const tempo = (m: number) => (m < 1 ? "agora há pouco" : `há ${m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`}`);
      const atrasado = lista.some((l) => min(l.aguardando_desde) > 5);
      return { texto: `Esperando resposta (${lista.length}):\n${lista.map((l) => `• ${l.nome} – ${tempo(min(l.aguardando_desde))}${min(l.aguardando_desde) > 5 ? " 🔴" : ""}`).join("\n")}${atrasado ? "\n\n🔴 = esperando há mais de 5 min" : ""}`, sugestoes, links: [{ rotulo: "Responder no CRM", para: "/crm" }] };
    }
    case "crm_atrasadas": {
      const { data } = await db.from("leads").select("nome, proxima_acao, proxima_acao_em, crm_etapas!inner(tipo)").lt("proxima_acao_em", agora).eq("crm_etapas.tipo", "aberta").order("proxima_acao_em").limit(20);
      const lista = (data ?? []) as { nome: string; proxima_acao: string | null; proxima_acao_em: string }[];
      // botão para o outro lado do CRM: quem escreveu e ainda espera resposta
      const sugCrm = ["Quem está esperando resposta?"];
      if (!lista.length) return { texto: "Nenhuma ação atrasada no CRM. 👏", sugestoes: sugCrm, links: [{ rotulo: "Abrir CRM", para: "/crm" }] };
      // "venceu há 5 dias" ao lado da data ajuda a decidir quem retomar primeiro (a mais antiga já vem no topo)
      return { texto: `Ações atrasadas (${lista.length}):\n${lista.map((l) => `• ${l.nome}: ${l.proxima_acao ?? "sem descrição"} (${fmtDate(l.proxima_acao_em).slice(0, 5)}, ${haQuantoTempo(-diasAte(todayISO(new Date(l.proxima_acao_em))))})`).join("\n")}`, sugestoes: sugCrm, links: [{ rotulo: "Abrir CRM", para: "/crm" }] };
    }
    case "crm_novos": {
      // até o início do dia seguinte (antes "< 23:59" deixava de fora quem chegou no último minuto)
      const ate = i.ate ?? i.data;
      const periodo = ate === i.data ? diaTxt(i.data, hoje) : `de ${ddmm(i.data)} a ${ddmm(ate)}`;
      const { data } = await db.from("leads").select("nome, origem, interesse, created_at").gte("created_at", localToISO(i.data, "00:00")).lt("created_at", localToISO(somaDiasIso(ate, 1), "00:00")).order("created_at").limit(200);
      const lista = (data ?? []) as { nome: string; origem: string; interesse: string | null; created_at: string }[];
      if (!lista.length) return { texto: `Nenhum lead novo ${periodo}.`, sugestoes: [] };
      const quando = (iso: string) => (ate === i.data ? fmtTime(iso) : `${fmtDate(iso).slice(0, 5)} ${fmtTime(iso)}`);
      return { texto: `Leads novos ${periodo} (${lista.length}):\n${lista.slice(0, 30).map((l) => `• ${quando(l.created_at)} ${l.nome} (${l.origem})${l.interesse ? ` – ${l.interesse}` : ""}`).join("\n")}${lista.length > 30 ? `\n…e mais ${lista.length - 30} no CRM.` : ""}`, sugestoes: [], links: [{ rotulo: "Abrir CRM", para: "/crm" }] };
    }
    case "mover_lead": {
      const [{ data: leads }, { data: etapas }] = await Promise.all([
        db.from("leads").select("id, nome, etapa_id").limit(3000),
        db.from("crm_etapas").select("id, nome, tipo, chave").order("ordem"),
      ]);
      const ets = (etapas ?? []) as { id: string; nome: string; tipo: string; chave: string | null }[];
      const alvoEt = acharEtapaCrm(i.etapa, ets);
      if (!alvoEt) return { texto: `Não achei a etapa “${i.etapa}”. Etapas: ${ets.map((e) => e.nome).join(", ")}.`, sugestoes: ets.filter((e) => e.tipo === "aberta").slice(0, 4).map((e) => `Mover ${nomeOriginal(texto, i.nome)} para ${e.nome}`) };
      const ls = ((leads ?? []) as { id: string; nome: string; etapa_id: string }[]).filter((l) => i.nome.split(" ").every((w) => norm(l.nome).split(" ").some((n) => n.startsWith(w))));
      const lead = ls[0];
      // o link já abre o CRM filtrado pelo nome (antes abria o CRM inteiro e era preciso procurar o lead de novo)
      const crmDoLead = (nome: string) => ({ rotulo: `Abrir ${primeiro(nome)} no CRM`, url: `/crm?${new URLSearchParams({ busca: nome })}` });
      if (alvoEt.tipo === "perdido") return { texto: `Para marcar ${lead && ls.length === 1 ? lead.nome : "o lead"} como perdido é preciso escolher o motivo. Faça pelo CRM.`, sugestoes: [], links: [lead && ls.length === 1 ? crmDoLead(lead.nome) : { rotulo: "Abrir CRM", para: "/crm" }] };
      if (!lead) return { texto: `Não achei no CRM nenhum lead com o nome “${nomeOriginal(texto, i.nome)}”. Confira a grafia ou procure direto no CRM.`, sugestoes: [], links: [{ rotulo: "Abrir CRM", para: "/crm" }] };
      if (ls.length > 1) return { texto: `Encontrei ${ls.length} leads com esse nome. Qual deles?`, sugestoes: ls.slice(0, 5).map((l) => `Mover ${l.nome} para ${alvoEt.nome}`) };
      if (lead.etapa_id === alvoEt.id) return { texto: `${lead.nome} já está em “${alvoEt.nome}”.`, sugestoes: [] };
      acoes.push({ id: novoId(), tipo: "mover_lead", resumo: `Mover ${lead.nome} para “${alvoEt.nome}”`, lead_id: lead.id, etapa_id: alvoEt.id });
      return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
    }

    // ------------------------------------------------------------ financeiro
    case "fin_vencidas":
    case "fin_recebido":
    case "fin_nao_pagou": {
      if (!(await ehAdmin(ctx))) return { texto: "Informações do financeiro são só para administradores.", sugestoes: [] };
      if (i.tipo === "fin_recebido") {
        const { data } = await db.from("fin_recebimentos").select("valor, forma, data, pacientes(nome)").gte("data", i.data).lte("data", i.ate).order("created_at", { ascending: false }).limit(10000);
        const rows = (data ?? []) as unknown as { valor: number; forma: string; data: string; pacientes: { nome: string } | null }[];
        const total = rows.reduce((n, r) => n + Number(r.valor), 0);
        // por forma: valor e quantidade ("Pix: R$ 300,00 (3)") para conferir o caixa com o extrato
        const porForma = new Map<string, { v: number; n: number }>();
        for (const r of rows) { const f = porForma.get(r.forma) ?? { v: 0, n: 0 }; f.v += Number(r.valor); f.n += 1; porForma.set(r.forma, f); }
        // num dia só, mostra também quem pagou (até 8 nomes) para conferir o caixa
        const quemPagou = i.data === i.ate && rows.length
          ? `\n\nQuem pagou:\n${rows.slice(0, 8).map((r) => `• ${r.pacientes?.nome ?? "Sem paciente"} – ${fmtMoney(Number(r.valor))} (${FORMA_TXT[r.forma] ?? r.forma})`).join("\n")}${rows.length > 8 ? `\n• … e mais ${rows.length - 8}` : ""}`
          : "";
        // em período de vários dias, mostra o dia que mais entrou (ajuda a ver o ritmo do caixa sem abrir o Financeiro)
        const porDia = new Map<string, number>();
        if (i.data !== i.ate) for (const r of rows) if (r.data) porDia.set(r.data, (porDia.get(r.data) ?? 0) + Number(r.valor));
        const melhor = porDia.size > 1 ? [...porDia].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] : null;
        const melhorDia = melhor ? `\n\nDia que mais entrou: ${ddmm(melhor[0])} – ${fmtMoney(melhor[1])}` : "";
        // botões para o próximo passo natural: do dia para o mês e para quem ainda falta pagar
        const sugestoes = [i.rotulo === "este mês" ? "Quanto entrou hoje?" : "Quanto entrou este mês?", "Quem ainda não pagou este mês?"];
        if (!rows.length) return { texto: `Nenhum pagamento registrado ${i.rotulo}.`, sugestoes, links: [{ rotulo: "Abrir Financeiro", para: "/financeiro" }] };
        return {
          texto: `Recebido ${i.rotulo}: ${fmtMoney(total)} (${rows.length} pagamento${rows.length === 1 ? "" : "s"})${porForma.size ? `\n${[...porForma].sort((a, b) => b[1].v - a[1].v).map(([f, { v, n }]) => `• ${FORMA_TXT[f] ?? f}: ${fmtMoney(v)}${rows.length > 1 ? ` (${n})` : ""}`).join("\n")}` : ""}${quemPagou}${melhorDia}`,
          sugestoes,
          links: [{ rotulo: "Abrir Financeiro", para: "/financeiro" }],
        };
      }
      const { data: planos } = await db.from("paciente_planos_pagamento").select("paciente_id, modalidade, valor, proximo_vencimento, pacientes(nome)").eq("ativo", true).limit(5000);
      const ps = (planos ?? []) as { paciente_id: string; modalidade: string; valor: number | null; proximo_vencimento: string | null; pacientes: { nome: string } | null }[];
      if (i.tipo === "fin_vencidas") {
        const venc = ps.filter((p) => p.proximo_vencimento && p.proximo_vencimento < hoje).sort((a, b) => a.proximo_vencimento!.localeCompare(b.proximo_vencimento!));
        if (!venc.length) return { texto: "Nenhuma mensalidade vencida. 👏", sugestoes: ["Quem ainda não pagou este mês?"], links: [{ rotulo: "Abrir Mensalidades", url: "/financeiro?aba=mensalidades" }] };
        const total = venc.reduce((n, p) => n + Number(p.valor ?? 0), 0);
        // "há 12 dias" ao lado da data ajuda a decidir quem cobrar primeiro (a mais antiga já vem no topo)
        return {
          texto: `Mensalidades vencidas (${venc.length}${total ? ` · ${fmtMoney(total)}` : ""}):\n${venc.map((p) => `• ${p.pacientes?.nome} – venceu ${ddmm(p.proximo_vencimento!)} (${haQuantoTempo(-diasAte(p.proximo_vencimento!))})${p.valor ? ` · ${fmtMoney(Number(p.valor))}` : ""}`).join("\n")}`,
          sugestoes: ["Quem ainda não pagou este mês?"],
          links: [{ rotulo: "Cobrar em Mensalidades", url: "/financeiro?aba=mensalidades" }],
        };
      }
      const inicioMes = `${hoje.slice(0, 8)}01`;
      const { data: pagos } = await db.from("fin_recebimentos").select("paciente_id").gte("data", inicioMes).lte("data", hoje).limit(10000);
      const pagou = new Set(((pagos ?? []) as { paciente_id: string | null }[]).map((r) => r.paciente_id));
      // ordem: quem vence primeiro no topo (sem vencimento no fim, por nome); soma no título para ver o total a receber
      const faltam = ps
        .filter((p) => ["mensal", "semanal"].includes(p.modalidade) && !pagou.has(p.paciente_id))
        .sort((a, b) => (a.proximo_vencimento ?? "9999").localeCompare(b.proximo_vencimento ?? "9999") || (a.pacientes?.nome ?? "").localeCompare(b.pacientes?.nome ?? ""));
      if (!faltam.length) return { texto: "Todos os pacientes com plano mensal/semanal já pagaram este mês. 👏", sugestoes: [], links: [{ rotulo: "Abrir Mensalidades", url: "/financeiro?aba=mensalidades" }] };
      const totalFalta = faltam.reduce((n, p) => n + Number(p.valor ?? 0), 0);
      return {
        texto: `Ainda não pagaram este mês (${faltam.length}${totalFalta ? ` · ${fmtMoney(totalFalta)}` : ""}):\n${faltam.map((p) => `• ${p.pacientes?.nome}${p.valor ? ` – ${fmtMoney(Number(p.valor))}` : ""}${p.proximo_vencimento ? ` (vence ${ddmm(p.proximo_vencimento)})` : ""}`).join("\n")}`,
        sugestoes: [],
        links: [{ rotulo: "Abrir Mensalidades", url: "/financeiro?aba=mensalidades" }],
      };
    }
    case "pagamento": {
      const p = await paciente(ctx, i.nome, texto, (n) => trocarNome(texto, i.nome, n));
      if (ehResposta(p)) return p;
      // sem valor: pede o valor e oferece a aba Financeiro do paciente, para conferir quanto ele deve antes de lançar
      if (!i.valor || i.valor <= 0) return { texto: `Qual o valor? Ex.: “Registrar pagamento de ${p.nome} R$ 150 no Pix”.`, sugestoes: [], links: [{ rotulo: `Ver financeiro de ${primeiro(p.nome)}`, url: `/pacientes/${p.id}?aba=financeiro` }] };
      // diz de quem e quanto antes de perguntar a forma, para a pessoa conferir se entendeu certo
      if (!i.forma) return { texto: `Pagamento de ${p.nome}: ${fmtMoney(i.valor)}. Qual foi a forma de pagamento? Toque numa opção abaixo.`, sugestoes: ["Pix", "dinheiro", "cartão de débito", "cartão de crédito"].map((f) => `Registrar pagamento de ${p.nome} R$ ${String(i.valor).replace(".", ",")} no ${f}`) };
      acoes.push({ id: novoId(), tipo: "pagamento", resumo: `Pagamento de ${p.nome}: ${fmtMoney(i.valor)} no ${FORMA_TXT[i.forma] ?? i.forma}, hoje`, paciente_id: p.id, valor: i.valor, forma: i.forma });
      return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
    }

    // ------------------------------------------------------------ resumo
    case "resumo": {
      const d = i.data;
      const admin = await ehAdmin(ctx);
      const [ags, pedidos, esperando, atrasadas, aniv, planos] = await Promise.all([
        db.from("agendamentos").select("status").gte("inicio", localToISO(d, "00:00")).lt("inicio", localToISO(somaDiasIso(d, 1), "00:00")).neq("status", "cancelado"),
        db.from("agendamentos").select("id", { count: "exact", head: true }).eq("status", "solicitado").gte("inicio", agora),
        db.from("leads").select("id, crm_etapas!inner(tipo)", { count: "exact", head: true }).not("aguardando_desde", "is", null).eq("crm_etapas.tipo", "aberta"),
        db.from("leads").select("id, crm_etapas!inner(tipo)", { count: "exact", head: true }).lt("proxima_acao_em", agora).eq("crm_etapas.tipo", "aberta"),
        db.from("pacientes").select("nome, data_nascimento").eq("ativo", true).like("data_nascimento", `%-${d.slice(5)}`),
        admin ? db.from("paciente_planos_pagamento").select("id", { count: "exact", head: true }).eq("ativo", true).lt("proximo_vencimento", hoje) : Promise.resolve({ count: null }),
      ]);
      const st = ((ags.data ?? []) as { status: string }[]).reduce<Record<string, number>>((m, a) => ((m[a.status] = (m[a.status] ?? 0) + 1), m), {});
      const total = Object.values(st).reduce((n, v) => n + v, 0);
      const linhas = [
        `📅 ${total} atendimento${total === 1 ? "" : "s"} ${diaTxt(d, hoje)}${total ? ` (${st["confirmado"] ?? 0} confirmados, ${(st["agendado"] ?? 0) + (st["solicitado"] ?? 0)} sem confirmar${st["compareceu"] ? `, ${st["compareceu"]} já vieram` : ""}${st["faltou"] ? `, ${st["faltou"]} faltas` : ""})` : ""}`,
        pedidos.count ? `⏳ ${pedidos.count} pedido(s) de agendamento para aprovar` : "",
        esperando.count ? `💬 ${esperando.count} pessoa(s) esperando resposta no WhatsApp` : "",
        atrasadas.count ? `⏰ ${atrasadas.count} ação(ões) atrasada(s) no CRM` : "",
        admin && planos.count ? `💰 ${planos.count} mensalidade(s) vencida(s)` : "",
        (aniv.data ?? []).length ? `🎂 Aniversário: ${((aniv.data ?? []) as { nome: string }[]).map((p) => p.nome).join(", ")}` : "",
      ].filter(Boolean);
      // Sem nada a resolver, diz isso com clareza (útil para "pendências?" / "o que tenho pendente?")
      if (!pedidos.count && !esperando.count && !atrasadas.count && !(admin && planos.count)) linhas.push("✅ Nenhuma pendência: sem pedidos para aprovar, conversas esperando ou ações atrasadas.");
      const sug = [
        `Agenda de ${d === hoje ? "hoje" : `dia ${ddmm(d)}`}`,
        (st["agendado"] ?? 0) + (st["solicitado"] ?? 0) ? `Quem não confirmou ${d === hoje ? "hoje" : `dia ${ddmm(d)}`}?` : "",
        pedidos.count ? "Tem pedido para aprovar?" : "",
        esperando.count ? "Quem está esperando resposta?" : "",
        atrasadas.count ? "Ações atrasadas no CRM" : "",
        admin && planos.count ? "Mensalidades vencidas" : "",
      ].filter(Boolean);
      const saudacao = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(new Date());
      const h = Number(saudacao);
      return { texto: `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}! Resumo de ${diaTxt(d, hoje)}:\n${linhas.join("\n")}`, sugestoes: sug.slice(0, 4) };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
/** Executa as ações extras confirmadas no cartão. */
export async function executarExtra(ctx: Ctx, a: AcaoRespira): Promise<string | null> {
  const db = ctx.supabase;
  const conflito = (m: string) => (/agendamentos_(paciente_)?sem_conflito/.test(m) ? "O paciente já tinha atendimento em algum desses horários." : m);
  switch (a.tipo) {
    case "atualizar_telefone": {
      const { data, error } = await db.from("pacientes")
        .update({ telefone: formatPhone(a.telefone), telefone_e164: a.telefone })
        .eq("id", a.paciente_id)
        .eq("updated_at", a.versao)
        .select("id")
        .maybeSingle();
      if (error) throw new Error("Não consegui salvar o telefone no cadastro.");
      if (!data) throw new Error("O cadastro mudou ou está indisponível. Peça a alteração novamente.");
      return "Telefone atualizado no cadastro.";
    }
    case "status": {
      const { error } = await db.from("agendamentos").update({ status: a.status }).eq("id", a.agendamento_id);
      if (error) throw new Error(error.message);
      return a.status === "confirmado" ? "Presença confirmada ✅" : a.status === "faltou" ? "Falta registrada." : a.status === "compareceu" ? "Presença registrada ✅" : "Pedido aprovado ✅";
    }
    case "agendar_serie": {
      let pid = a.paciente_id;
      if (!pid && a.paciente_novo) {
        const { data, error } = await db.from("pacientes").insert({ nome: a.paciente_novo.nome, origem: "respira", created_by: ctx.userId }).select("id").single();
        if (error) throw new Error(error.message);
        pid = data.id;
      }
      let ok = 0;
      const falhas: string[] = [];
      for (const h of a.horarios) {
        const { error } = await db.from("agendamentos").insert({ paciente_id: pid, profissional_id: a.profissional_id, servico_id: a.servico_id, inicio: h.inicio, fim: h.fim, status: "agendado", created_by: ctx.userId });
        if (error) falhas.push(`${fmtDate(h.inicio).slice(0, 5)} (${conflito(error.message)})`);
        else ok++;
      }
      return `${ok} sessão(ões) agendada(s) ✅${falhas.length ? ` Não agendei: ${falhas.join(", ")}.` : ""}`;
    }
    case "whatsapp": {
      const { data: staff } = await db.rpc("is_staff", { _user_id: ctx.userId });
      if (!staff) throw new Error("Sem permissão");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { enviarEGravar } = await import("@/server/whatsapp.server");
      const r = await enviarEGravar(supabaseAdmin, { telefone: a.telefone, texto: a.texto, leadId: a.lead_id, pacienteId: a.paciente_id, enviadoPor: ctx.userId });
      if (!r.ok) throw new Error(r.error ?? "Falha ao enviar. Confira a conexão do WhatsApp.");
      return "Mensagem enviada ✅";
    }
    case "lembretes": {
      const { data: staff } = await db.rpc("is_staff", { _user_id: ctx.userId });
      if (!staff) throw new Error("Sem permissão");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("message_queue")
        .update({ scheduled_for: new Date().toISOString(), status: "pending", attempts: 0, last_error: null })
        .in("agendamento_id", a.agendamento_ids)
        .eq("tipo", "lembrete_consulta")
        .in("status", ["pending", "failed", "skipped"])
        .select("id");
      if (error) throw new Error(error.message);
      const n = data?.length ?? 0;
      return n ? `${n} lembrete(s) na fila de envio agora ✅ (saem em até 1 minuto)` : "Esses lembretes já tinham sido enviados.";
    }
    case "mover_lead": {
      const { error } = await db.from("leads").update({ etapa_id: a.etapa_id }).eq("id", a.lead_id);
      if (error) throw new Error(error.message);
      return "Lead movido ✅";
    }
    case "pagamento": {
      const { error } = await db.from("fin_recebimentos").insert({ paciente_id: a.paciente_id, valor: a.valor, forma: a.forma, descricao: "Registrado pela Respira", created_by: ctx.userId });
      if (error) throw new Error(error.message);
      return "Pagamento registrado ✅";
    }
  }
  return null;
}
