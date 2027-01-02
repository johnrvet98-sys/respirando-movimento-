import type { PainelClinico } from "@/lib/navegacao-paciente";

// Respira sem IA: entende comandos fixos em português (texto ou voz). Função pura, testada.

export type Intencao =
  | { tipo: "catalogo" }
  | { tipo: "navegar"; pagina: PaginaRespira; busca?: string; mes?: string }
  | { tipo: "buscar_biblioteca"; busca: string; modulo: string | null }
  | { tipo: "abrir_aba_paciente"; aba: AbaPaciente; nome: string }
  | { tipo: "abrir_aba_paciente"; aba: "assistente"; painel: PainelClinico; nome: string }
  | { tipo: "atualizar_telefone"; nome: string; telefone: string | null }
  | { tipo: "agendar"; nome: string; novo: boolean; data: string | null; hora: string | null; servico: string | null; profissional: string | null; telefone: string | null }
  | { tipo: "consultar_paciente"; nome: string }
  | { tipo: "agenda"; data: string; ate: string; profissional: string | null; hora?: string | null; turno?: Turno; proximo?: true; servico?: string; pico?: true }
  | { tipo: "livres"; data: string; profissional: string | null; servico: string | null; turno?: Turno; hora?: string; nome?: string }
  | { tipo: "cancelar"; nome: string; data: string | null }
  | { tipo: "remarcar"; nome: string; data: string | null; hora: string | null }
  | { tipo: "agendar_serie"; nome: string; novo: boolean; data: string | null; hora: string | null; servico: string | null; profissional: string | null; semanas: number }
  | { tipo: "proximo_livre"; profissional: string | null; servico: string | null }
  | { tipo: "status"; status: "confirmado" | "faltou" | "compareceu"; nome: string; data: string | null }
  | { tipo: "nao_confirmados"; data: string }
  | { tipo: "faltas"; data: string; ate: string; nome?: string }
  | { tipo: "cancelados"; data: string; ate: string }
  | { tipo: "pedidos" }
  | { tipo: "aprovar"; nome: string }
  | { tipo: "telefone"; nome: string }
  | { tipo: "abrir"; nome: string }
  | { tipo: "aniversariantes"; data: string; ate: string }
  | { tipo: "inativos"; dias: number }
  | { tipo: "ultima_evolucao"; nome: string }
  | { tipo: "ultima_visita"; nome: string }
  | { tipo: "mensagem"; nome: string; texto: string }
  | { tipo: "lembretes"; data: string; nome?: string }
  | { tipo: "link"; nome: string }
  | { tipo: "crm_esperando" }
  | { tipo: "crm_atrasadas" }
  | { tipo: "crm_novos"; data: string; ate?: string }
  | { tipo: "mover_lead"; nome: string; etapa: string }
  | { tipo: "fin_vencidas" }
  | { tipo: "fin_recebido"; data: string; ate: string; rotulo: string }
  | { tipo: "fin_nao_pagou" }
  | { tipo: "pagamento"; nome: string; valor: number | null; forma: string | null }
  | { tipo: "resumo"; data: string }
  | { tipo: "bloquear_agenda"; data?: string; profissional?: string }
  | { tipo: "evolucoes_pendentes"; data: string; ate: string }
  | { tipo: "pacientes_novos"; data: string; ate: string }
  | { tipo: "pacientes_ativos" }
  | { tipo: "precos"; servico: string | null }
  | { tipo: "sem_telefone" }
  | { tipo: "cadastrar_paciente"; nome?: string }
  | { tipo: "feriados"; data: string; ate: string; limite?: number; nome?: string }
  | { tipo: "agradecimento" }
  | { tipo: "despedida" }
  | { tipo: "ajuda" };

export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9:/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const PAGINAS_RESPIRA = {
  inicio: { rotulo: "Início", para: "/", clinico: false },
  agenda: { rotulo: "Agenda", para: "/agenda", clinico: false },
  pacientes: { rotulo: "Pacientes", para: "/pacientes", clinico: false },
  crm: { rotulo: "CRM", para: "/crm", clinico: false },
  "novo lead": { rotulo: "Novo lead (CRM)", para: "/crm?novo=1", clinico: false },
  whatsapp: { rotulo: "WhatsApp", para: "/whatsapp", clinico: false },
  "mensagens com falha": { rotulo: "Mensagens com falha (WhatsApp)", para: "/whatsapp?aba=fila&status=failed", clinico: false },
  "mensagens agendadas": { rotulo: "Mensagens agendadas (WhatsApp)", para: "/whatsapp?aba=fila&status=pending", clinico: false },
  "conexao do whatsapp": { rotulo: "Conexão do WhatsApp", para: "/whatsapp?aba=conexao", clinico: false },
  financeiro: { rotulo: "Financeiro", para: "/financeiro", clinico: false },
  despesas: { rotulo: "Despesas (Financeiro)", para: "/financeiro?aba=despesas", clinico: false },
  mensalidades: { rotulo: "Mensalidades (Financeiro)", para: "/financeiro?aba=mensalidades", clinico: false },
  "relatorio financeiro": { rotulo: "Relatório financeiro", para: "/financeiro?aba=relatorio", clinico: false },
  solicitacoes: { rotulo: "Aguardando aprovação", para: "/solicitacoes", clinico: false },
  "assistente clinico": { rotulo: "Assistente clínico", para: "/assistente-clinico", clinico: true },
  avaliacoes: { rotulo: "Fichas de avaliação", para: "/avaliacoes", clinico: true },
  configuracoes: { rotulo: "Configurações", para: "/configuracoes", clinico: false },
  "meu perfil": { rotulo: "Meu perfil", para: "/meu-perfil", clinico: false },
  fisioterapeutas: { rotulo: "Fisioterapeutas", para: "/fisioterapeutas", clinico: false },
  comprovante: { rotulo: "Comprovante", para: "/comprovante", clinico: false },
} as const;

export type Turno = "manha" | "tarde" | "noite";

// "agenda de amanhã de manhã", "quem vem hoje à tarde", "pacientes da noite": turno citado na pergunta
// ("de amanhã" sozinho não é turno: "amanha" não casa com \bmanha\b)
export function extrairTurno(t: string): Turno | null {
  // "depois do almoço" = tarde; "antes do almoço" = manhã ("quem vem depois do almoço?", "tem vaga antes do almoço?")
  if (/\b(?:depois|apos) do almoco\b/.test(t)) return "tarde";
  if (/\bantes do almoco\b/.test(t)) return "manha";
  // "quem vem amanhã cedo?", "tem vaga sexta cedinho?", "logo cedo", "de manhãzinha" = manhã; "à noitinha" = noite
  // (antes mostrava o dia inteiro)
  if (/\b(?:(?:hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|logo|bem|mais) ced(?:o|inho)|manhazinha)\b/.test(t)) return "manha";
  if (/\bnoitinha\b/.test(t)) return "noite";
  const m = /\b(?:de|da|na|pela|a|parte da|periodo da|turno da) (manha|tarde|noite)\b/.exec(t);
  return (m?.[1] as Turno | undefined) ?? null;
}

type PaginaRespira = keyof typeof PAGINAS_RESPIRA;
type AbaPaciente = "evolucoes" | "documentos" | "avaliacoes" | "financeiro" | "plano";

// "mudar o número da Ana para …" e "novo telefone da Ana 31 9…" também atualizam (antes buscava o paciente "mudar ana")
// "muda o telefone/whats/zap da Ana pra ..." (antes "muda" virava parte do nome e só mostrava o telefone)
const ATUALIZAR_TELEFONE = /^(?:atualiz(?:ar|e|a)|troc(?:ar|que|a)|alter(?:ar|e|a)|corrig(?:ir|e)|corrija|mud(?:e|a|ar)|novo) (?:o )?(?:numero (?:de )?)?(?:telefone|celular|whatsapp|whats|zap|fone|numero)(?:$| )/;
const ATUALIZAR_TELEFONE_ORIGINAL = /^(?:atualiz(?:ar|e|a)|troc(?:ar|que|a)|alter(?:ar|e|a)|corrig(?:ir|e)|corrija|mud(?:e|a|ar)|novo)\s+(?:o\s+)?(?:n[uú]mero\s+(?:de\s+)?)?(?:telefone|celular|whatsapp|whats|zap|fone|n[uú]mero)(?:$|\s+)/iu;
// "o telefone da Ana mudou para 31...", "o número novo da Ana é 31...", "o zap da Ana agora é 31...": telefone novo
const TELEFONE_MUDOU = /^(?:o\s+)?(?:n[uú]mero|telefone|celular|whatsapp|whats|zap|fone)\s+(?:novo\s+)?d[aoe]\s+(?:paciente\s+)?(.+?)\s+(?:mudou\s+(?:para|pra)|agora\s+[eé]|(?:novo\s+)?[eé]|passou\s+a\s+ser)\s*:?\s+(\+?\(?\d[\d() .-]{7,}\d)[.!?]*$/iu;
const NUMERO_DIGITADO = /^[+() .\d-]+$/;

function comandoInterno(original: string, t: string, hoje?: string): Intencao | null {
  const pedido = t.replace(/^(?:respira )?(?:por favor )?(?:(?:voce )?pode |quero )?/, "").replace(/ por favor$/, "");
  if (/^(?:ajuda|comandos|quais (?:sao )?(?:os )?(?:seus )?comandos|(?:mostre|listar|liste) (?:os )?comandos|o que (?:voce )?(?:pode|consegue|sabe) fazer|como (?:voce )?(?:funciona|pode (?:me )?ajudar)|o que (?:voce )?faz|o que (?:(?:eu )?(?:posso|consigo)|da (?:pra|para)) (?:te |lhe )?pedir|o que (?:eu )?(?:posso|consigo) (?:te )?perguntar)$/.test(pedido)) {
    return { tipo: "catalogo" };
  }

  // "obrigado", "valeu": resposta curta (antes respondia "não entendi" com uma lista de exemplos)
  if (/^(?:muito )?(?:obrigad[oa]|brigad[oa]|obg|valeu|vlw|agradeco)(?: (?:respira|mesmo|demais))*$/.test(pedido)) return { tipo: "agradecimento" };
  // "tchau", "até amanhã", "bom trabalho": despedida curta (antes respondia "não entendi")
  if (/^(?:tchau|tchauzinho|xau|ate (?:amanha|mais|logo|depois|segunda|a proxima)|bom (?:trabalho|descanso|fim de semana)|boa semana|fui)(?: (?:respira|pra voce|para voce|entao))*$/.test(pedido)) return { tipo: "despedida" };
  // "bloquear a agenda sexta à tarde", "fechar a agenda", "folga na sexta": a Respira ainda não bloqueia horários;
  // antes preparava o cartão de AGENDAR para um paciente chamado "bloquear tarde"/"fechar"
  // "bloquear amanhã", "bloquear sexta à tarde", "preciso bloquear um horário": mesma resposta (antes "não entendi")
  if (/^(?:preciso |vou |quero )?(?:bloque\w*|trav\w*) (?:a |o |os |as |um |uma |minha |meus |meu |esse |este |essa |esta )?(?:agenda|horarios?|periodo|dia|tarde|manha|hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(pedido)
    // "vou fechar a agenda sexta", "preciso fechar minha agenda amanhã": mesma resposta (antes abria o cartão de
    // AGENDAR um paciente chamado "vou fechar")
    || /^(?:(?:preciso|vou|quero|vamos|pode|posso) )?fech\w* (?:a |minha |nossa )?agenda\b/.test(pedido)
    || /^(?:(?:vou |quero )?(?:dar|tirar|ter) )?(?:uma )?folga\b/.test(pedido)
    // "vou folgar sexta", "a Carla vai folgar amanhã", "não vou atender sexta", "não vou trabalhar amanhã",
    // "amanhã não tem atendimento": mesma resposta, já com o dia (antes "não entendi")
    || /^(?:(?:vou|vamos|preciso|a [a-z]+ vai|o [a-z]+ vai|a [a-z]+ quer|o [a-z]+ quer) )?folgar\b/.test(pedido)
    || /^(?:(?:eu|a [a-z]+|o [a-z]+) )?nao (?:vou|vamos|vai) (?:atender|trabalhar|abrir)\b(?! (?:o |a |as |os |no |na |meu |minha |seu |sua )?(?:telefone|celular|ligac\w*|whats\w*|zap|mensage\w*|link|e ?mail|porta|app|aplicativo|arquivo|pdf|documento)\b)/.test(pedido)
    || /^(?:(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia \d{1,2}(?:\/\d{1,2})?) )?nao (?:tem|tera|vai ter|teremos|vamos ter) (?:atendimento|expediente)\b/.test(pedido)
    // "férias da Carla", "vou tirar férias semana que vem", "a Carla vai entrar de férias": mesma resposta (antes "não entendi")
    || /^(?:(?:vou|vamos|quero|preciso|a [a-z]+ vai|o [a-z]+ vai) )?(?:(?:tirar|dar|ter|entrar de|sair de) )?ferias\b/.test(pedido)
    // "vou viajar dia 15", "a Carla vai viajar semana que vem", "vou estar fora sexta": mesma resposta (antes "não entendi")
    || /^(?:(?:eu|a [a-z]+|o [a-z]+) )?(?:vou|vamos|vai|vou precisar|preciso) (?:viajar|estar fora|ficar fora)\b/.test(pedido)
    // "feriado dia 1", "vai ter recesso de fim de ano", "a clínica vai estar fechada dia 31": mesma resposta (antes "não entendi")
    || /^(?:(?:vai ter|vamos ter|tem|teremos|sera|vai ser) )?(?:um |o )?(?:feriado|recesso)\b/.test(pedido)
    || /^(?:a )?clinica (?:vai )?(?:estar |ficar |fica |esta |ta )?fechada\b/.test(pedido)) {
    // "fecha a agenda sexta", "bloquear amanhã à tarde": guarda o dia para a sugestão já ser a agenda dele
    // (antes o dia se perdia e a sugestão era sempre "Agenda de amanhã")
    const dia = hoje ? extrairData(pedido, hoje) : null;
    return dia && !dia.semana ? { tipo: "bloquear_agenda", data: dia.data } : { tipo: "bloquear_agenda" };
  }

  // "voltar ao início", "página inicial", "ir pro CRM", "voltar para a agenda": navegação (antes "não entendi")
  if (/^(?:(?:a )?(?:pagina|tela) (?:inicial|principal)|painel inicial)$/.test(pedido)) return { tipo: "navegar", pagina: "inicio" };
  // "me leva pro CRM", "leve-me à agenda", "quero ir para os pacientes": mesma navegação (antes "me leva pro CRM" caía na ajuda)
  const voltarPara = /^(?:voltar|volte|volta|ir|va|vai|(?:me )?(?:leva|leve|levar)(?: me)?|quero ir)(?: (?:para|pra|pro|ao|a|para o|para a|pra o|pra a|no|na))? (?:o |a |os )?(inicio|agenda|pacientes|crm|whatsapp|zap|financeiro|configuracoes|meu perfil)$/.exec(pedido)?.[1];
  if (voltarPara) return { tipo: "navegar", pagina: voltarPara === "zap" ? "whatsapp" : voltarPara as PaginaRespira };
  // "onde fica o CRM?", "cadê o financeiro?", "onde vejo as despesas?", "onde ficam as configurações?": leva à página
  // (antes caía na ajuda). "Cadê a agenda" continua mostrando a agenda de hoje.
  const ondeFica = /^(?:onde (?:fica|ficam|esta|estao|ta|tao|vejo|acho|encontro)|cade) (?:o |a |os |as |minha |minhas |meu |meus )?(inicio|agenda|pacientes|crm|whatsapp|zap|financeiro|despesas|mensalidades|configuracoes|meu perfil|fisioterapeutas|relatorio financeiro)$/.exec(pedido)?.[1];
  if (ondeFica && !(ondeFica === "agenda" && pedido.startsWith("cade"))) {
    return { tipo: "navegar", pagina: ondeFica === "zap" ? "whatsapp" : ondeFica as PaginaRespira };
  }
  // "despesas do mês", "contas a pagar", "quanto gastei esse mês?", "lançar despesa": aba Despesas do Financeiro;
  // "lucro do mês", "relatório financeiro", "saldo do mês", "ticket médio": aba Relatório; "mensalidades": aba
  // Mensalidades (antes tudo caía em "não entendi"). Só navega; nada é lançado pela Respira.
  if (/^(?:(?:quais (?:sao |foram )?|qual (?:e |foi )?)?(?:ver |abrir |abra |mostrar |mostre |mostra |me mostra |me mostre |lancar |lance |registrar |registre |cadastrar |nova |novas |uma )?(?:as |os |minhas |nossas )?(?:despesas?|gastos?|saidas|contas a pagar|contas para pagar|contas pra pagar)(?: (?:d[oa]|deste|desse|desta|dessa|neste|nesse|nesta|nessa|este|esse|esta|essa|no|na) (?:mes|semana|clinica))?(?: (?:da|na) clinica)?|quanto (?:eu )?(?:gastei|gastamos|gastou|a clinica gastou|saiu|sairam|paguei de despesas?|pagamos de despesas?|paguei de contas|pagamos de contas)(?: (?:n[oa]|neste|nesse|nesta|nessa|este|esse|essa|esta|desta|dessa) (?:mes|semana))?)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "despesas" };
  }
  // "total de despesas", "qual o total das despesas do mês?", "valor das despesas", "total gasto esse mês": aba
  // Despesas, que mostra os totais (antes "não entendi")
  if (/^(?:(?:qual (?:e |foi )?|quanto (?:e|foi|deu) )?(?:o )?(?:total|valor|soma)(?: total)? (?:de |das |dos )?(?:despesas?|gastos?|saidas|contas a pagar)|(?:o )?total gasto)(?: (?:d[oa]|deste|desse|desta|dessa|neste|nesse|nesta|nessa|este|esse|essa|esta|no|na) (?:mes|semana|clinica))?$/.test(pedido)) {
    return { tipo: "navegar", pagina: "despesas" };
  }
  // "despesas de novembro", "gastos do mês passado", "quanto gastei em outubro?", "qual o total de despesas de dezembro?":
  // aba Despesas do Financeiro já no mês citado (antes "não entendi"). Só navega; nada é lançado pela Respira.
  const mesNome = "(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: de 20\\d\\d)?";
  if (new RegExp(`^(?:(?:quais (?:sao |foram )?|qual (?:e |foi )?|quanto (?:e|foi|deu) )?(?:(?:o )?(?:total|valor|soma) (?:de |das |dos )?)?(?:ver |mostrar |mostre |mostra |me mostra )?(?:as |os |minhas |nossas )?(?:despesas?|gastos?|saidas|contas pagas)|quanto (?:eu )?(?:gastei|gastamos|gastou|a clinica gastou|saiu|sairam|paguei de (?:despesas?|contas)|pagamos de (?:despesas?|contas))|(?:o )?total gasto) (?:(?:de|em|d[oa]|n[oa]) )?(?:${mesNome}|mes passado)$`).test(pedido)) {
    // já abre Despesas no mês pedido (/financeiro?aba=despesas&mes=2026-11)
    const periodo = !hoje ? null : /\bmes passado$/.test(pedido) ? mesPassado(hoje) : mesCitado(pedido, hoje);
    return periodo ? { tipo: "navegar", pagina: "despesas", mes: periodo.data.slice(0, 7) } : { tipo: "navegar", pagina: "despesas" };
  }
  // "despesas vencendo", "despesas atrasadas", "contas a vencer", "boletos a pagar", "boletos vencendo essa semana":
  // aba Despesas do Financeiro (antes "não entendi"). "Contas vencidas"/"mensalidades vencidas" continuam nas
  // mensalidades vencidas dos pacientes. Só navega.
  const prefixoVer = "(?:(?:quais |tem |ver |mostrar |mostra |me mostra |me mostre |abrir |abre )(?:as |os )?)?";
  if (new RegExp(`^${prefixoVer}(?:despesas?|gastos?)(?: a pagar)? (?:vencendo|a vencer|pra vencer|para vencer|que vencem|que vence|atrasad[oa]s|vencid[oa]s|em aberto|pendentes?)\\b.*$`).test(pedido)
    || new RegExp(`^${prefixoVer}(?:contas|boletos?|faturas?)(?: a pagar)? (?:vencendo|a vencer|pra vencer|para vencer|que vencem|que vence)\\b.*$`).test(pedido)
    || new RegExp(`^${prefixoVer}(?:boletos?|faturas?) (?:a|para|pra) pagar\\b.*$`).test(pedido)) {
    return { tipo: "navegar", pagina: "despesas" };
  }
  // "leads em aberto", "quantos leads em aberto?", "leads abertos/ativos", "negociações em aberto", "oportunidades
  // abertas": abre o CRM (antes "em aberto" caía em "quem não pagou" ou dava "não entendi"). Só navega.
  if (/^(?:(?:quais |quantos |quantas |tem |ver |mostrar |mostra |me mostra |me mostre |abrir |abre )(?:sao )?(?:os |as |meus |minhas |nossos |nossas )?)?(?:leads?|contatos? do crm|negociac(?:ao|oes)|oportunidades?)(?: (?:que )?(?:estao |tenho |temos |tem |ha )?)?(?:em aberto|abert[oa]s?|ativ[oa]s?|em andamento|no funil)(?: (?:no|do) crm)?$/.test(pedido)) {
    return { tipo: "navegar", pagina: "crm" };
  }
  // "funil do CRM", "leads perdidos", "leads convertidos", "quem virou paciente?", "taxa de conversão dos leads":
  // abre o CRM (antes "não entendi"). Só navega.
  if (new RegExp(`^${prefixoVer}(?:(?:o )?(?:funil|pipeline)(?: (?:do crm|de vendas|dos leads))?|(?:os )?leads? (?:perdidos?|ganhos?|convertidos?|fechados?|que (?:fecharam|viraram pacientes?))|(?:a )?taxa de conversao(?: (?:do crm|dos leads|de leads))?)$`).test(pedido)
    || /^quem (?:ja )?(?:virou|viraram) paciente(?:s)?(?: (?:do crm|dos leads))?$/.test(pedido)) {
    return { tipo: "navegar", pagina: "crm" };
  }
  // "lançar despesa de 200 aluguel", "registrar gasto com material", "pagar conta de luz", "paguei o aluguel":
  // também só abre a aba Despesas (antes "não entendi"); a Respira não lança nada sozinha
  // "lança/anota/coloca/bota uma despesa de 50 de luz", "anota um gasto de 40" (fala do dia a dia) também (antes "não entendi")
  if (/^(?:lancar|lance|lanca|registrar|registre|registra|cadastrar|cadastre|cadastra|anotar|anote|anota|adicionar|adicione|adiciona|incluir|inclua|inclui|coloca|coloque|bota|bote|poe|nova|uma) (?:uma |um |a |nova )?(?:despesa|gasto|conta a pagar|saida) .+$/.test(pedido)
    || /^(?:pagar|paguei|pague|pagamos|vou pagar) (?:a |o )?(?:conta|boleto|fatura)s? (?:de |da |do )(?:luz|energia|agua|internet|telefone|aluguel|condominio|cartao)\b.*$/.test(pedido)
    || /^(?:paguei|pagamos|pagar|pague|vou pagar) (?:o |a )?(?:aluguel|condominio|contador|contadora|luz|energia|internet)\b.*$/.test(pedido)
    // "gastei 80 com material", "gastamos R$ 200 de luz", "tive um gasto de 50 com limpeza": também só abre Despesas
    || /^(?:gastei|gastamos|gastou|tive um gasto de|tivemos um gasto de) (?:r ?)?\d+(?:[ .,]\d{1,2})?(?: reais)?(?: (?:com|de|em|no|na|n[oa]s|do|da|pra|para) .+)?$/.test(pedido)) {
    return { tipo: "navegar", pagina: "despesas" };
  }
  // "qual o lucro do mês?", "como está o saldo?", "quanto sobrou esse mês?" também (antes "não entendi")
  // "cadê o relatório?", "mostra o relatório do mês", "onde fica o relatório mensal?" também (antes abria a ficha do
  // paciente "relatorio" ou "não entendi"). "gera/puxa o relatório financeiro", "me mostra o relatório" também
  if (/^(?:(?:qual (?:e |foi )?|como (?:esta|ta|foi) |ver |abrir |abra |abre |(?:me )?(?:mostrar|mostre|mostra) |cade |onde (?:esta|ta|fica) |(?:gerar|gere|gera|emitir|emite|tirar|tira|puxar|puxa|me passa) )?(?:o |a |meu |minha |nosso |nossa )?(?:lucro|saldo|resultado|balanco financeiro|relatorio financeiro|relatorio mensal|relatorios?|ticket medio|relatorio do financeiro|dre|previsao (?:de )?(?:receitas?|faturamento|recebimentos?|entradas?|caixa))(?: (?:d[oa]|deste|desse|neste|nesse|este|esse|no) (?:mes|ano|clinica))?(?: (?:da|na) clinica)?|quanto (?:eu )?(?:lucrei|lucramos|sobrou|a clinica lucrou)(?: (?:n[oa]|neste|nesse|este|esse|no) (?:mes|ano))?)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "relatorio financeiro" };
  }
  if (/^(?:(?:ver |abrir |abra |mostrar |mostre |mostra |me mostra |me mostre )?(?:as )?mensalidades(?: d[oa] mes| dos pacientes| dos alunos)?)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "mensalidades" };
  }
  // "horário de funcionamento", "horário da clínica", "horários dos fisioterapeutas", "expediente", "que horas a clínica
  // abre?": página de Fisioterapeutas, onde ficam os horários de cada profissional (antes buscava um paciente chamado
  // "funcionamento"/"clinica" ou caía na ajuda). "Horário da Ana" continua consultando a paciente.
  if (/^(?:(?:qual (?:e |o |e o )?|quais (?:sao )?|ver |mostrar |mostre |mostra |me mostra )?(?:o |os |nosso |nossos )?(?:horarios?|expediente)(?: (?:de funcionamento|de atendimento))?(?: (?:da clinica|dos fisioterapeutas|dos fisios|dos profissionais|da equipe))?|(?:(?:a )?que horas|qual horario) (?:a clinica )?(?:abre|fecha)(?: a clinica)?)$/.test(pedido)
    && /\b(?:funcionamento|atendimento|clinica|fisioterapeutas|fisios|profissionais|equipe|expediente|abre|fecha)\b/.test(pedido)) {
    return { tipo: "navegar", pagina: "fisioterapeutas" };
  }
  // "cadastrar fisioterapeuta", "novo profissional", "adicionar colaborador": página de Fisioterapeutas
  // (antes caía em "cadastrar paciente" e abria a lista de Pacientes)
  if (/^(?:(?:cadastr(?:ar|e|a)|incluir|inclua|adicionar|adicione|criar|crie)(?: (?:um |uma |o |a ))?(?: (?:novo|nova))? |(?:um |uma )?(?:novo|nova) )(?:fisioterapeutas?|fisios?|profissionais|profissional|colaborador(?:a|es)?|funcionari[oa]s?|instrutor(?:a|es)?|professor(?:a)? de pilates)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "fisioterapeutas" };
  }
  // "cadastrar lead", "criar um lead", "adicionar contato no CRM", "novo lead Maria 3199…": abre o CRM já com o
  // formulário "Novo lead" aberto (/crm?novo=1); a Respira não cria lead sozinha (antes "cadastrar lead" abria o cadastro de um paciente chamado "lead")
  if (/^(?:cadastr(?:ar|e|a)|incluir|inclua|adicionar|adicione|adiciona|criar|crie|cria|registrar|registre|registra|lancar|lanca|lance|colocar|coloca|botar|bota) (?:um |uma |o |a )?(?:novo |nova )?(?:(?:lead|interessad[oa]|oportunidade)(?: (?:no|ao|na) (?:crm|funil))?(?: .+)?|contato (?:no|ao|na) (?:crm|funil)(?: .+)?|(?:novo |nova )?contato(?: novo| nova)?)$/.test(pedido)
    || /^(?:um )?novo lead (?:no crm )?[a-z]+(?: [a-z]+)*(?: \+?\d[\d ]{7,}\d)?$|^(?:um )?novo lead \+?\d[\d ]{7,}\d$/.test(pedido)
      && !/\b(?:hoje|ontem|anteontem|amanha|semana|mes|ano|dia|essa|esta|nessa|nesta|dessa|desta|passad[oa]|ultim[oa]s?|recentes?|chegou|entrou|tem|temos|teve)\b/.test(pedido)) {
    return { tipo: "navegar", pagina: "novo lead" };
  }
  // "cadastrar paciente", "novo cadastro", "cadastrar a Maria": leva à lista de Pacientes (botão "Novo paciente");
  // a Respira não cria cadastro sozinha
  // "cadastrar paciente Maria Silva 31 99999-8888", "cadastra a Maria telefone 3199…": o telefone no fim não atrapalha
  // (antes "não entendi" ou procurava o telefone do paciente "cadastra maria")
  const pedidoCad = !/^cadastr(?:ar|e|a)\b/.test(pedido) ? pedido : pedido.replace(/(?: (?:com )?(?:o )?(?:telefone|tel|fone|celular|whatsapp|whats|zap|numero))? \+?\d[\d ]{7,}\d$/, "").trim();
  if (/^(?:cadastr(?:ar|e|a)|incluir|inclua|adicionar|adicione|criar|crie)(?: (?:um |uma |o |a ))?(?: (?:novo|nova))? (?:paciente|cadastro|aluno|aluna)(?! d[aoe] )(?: [a-z]+)*$/.test(pedidoCad)
    || /^(?:novo|fazer|faca|fazer um) cadastro$/.test(pedidoCad)
    // "novo paciente", "nova aluna" sozinhos (sem data/hora): também levam ao botão "Novo paciente"
    || /^(?:(?:um|uma) )?(?:(?:novo|nova) (?:paciente|aluno|aluna)|(?:paciente|aluno|aluna) (?:novo|nova))$/.test(pedidoCad)
    || /^cadastr(?:ar|e|a) (?:a |o )?[a-z]+(?: [a-z]+)*$/.test(pedidoCad)) {
    // "cadastra a Ana Souza", "cadastrar paciente Maria Lima": guarda o nome dito para já sugerir o agendamento
    // (antes respondia só "abra Pacientes", sem o nome)
    const verbo = /^(?:cadastr(?:ar|e|a)|incluir|inclua|adicionar|adicione|criar|crie)(?=\s|$)/;
    const nome = !verbo.test(pedidoCad) ? "" : pedidoCad
      .replace(verbo, "")
      .replace(/^(?:\s+(?:um|uma|o|a|novo|nova|paciente|cadastro|aluno|aluna|pra mim|para mim)(?=\s|$))+/, "")
      .replace(/\s+(?:pra mim|para mim|novo|nova)$/, "")
      .trim();
    return nome && nome.split(" ").length <= 4 ? { tipo: "cadastrar_paciente", nome } : { tipo: "cadastrar_paciente" };
  }

  const mudou = TELEFONE_MUDOU.exec(original.trim().replace(/^(?:respira[, ]+)?/iu, ""));
  if (mudou?.[1] && mudou[2] && mudou[1].split(/\s+/).length <= 4) {
    return { tipo: "atualizar_telefone", nome: norm(mudou[1]), telefone: mudou[2].trim() };
  }

  if (ATUALIZAR_TELEFONE.test(pedido)) {
    const complemento = original.trim().replace(/^(?:respira[, ]+)?(?:por favor[, ]+)?(?:(?:voc[eê] )?pode |quero )?/iu, "")
      .replace(/[, ]+por favor[.!?]*$/iu, "").replace(ATUALIZAR_TELEFONE_ORIGINAL, "")
      .replace(/^d[aoe]\s+/iu, "")
      .replace(/^paciente\s+/iu, "");
    let [nome = "", telefone] = complemento.split(/\s+(?:para|pra|pro)\b\s*/iu, 2);
    // "Atualizar telefone da Ana 31 99999-8888" (sem "para"): o número no fim é o telefone novo
    // (antes o número entrava no nome e a Respira perguntava o telefone de novo)
    const noFim = telefone === undefined ? /^(.*?)[\s,:]+(\+?\(?\d[\d() .-]{7,}\d)[.!?]*$/u.exec(nome) : null;
    if (noFim?.[1] && noFim[2]) [nome, telefone] = [noFim[1], noFim[2]];
    return { tipo: "atualizar_telefone", nome: norm(nome), telefone: telefone?.trim().replace(/[!?]+$/, "") || null };
  }

  // "mensagens com falha", "lembretes que não foram enviados", "falhas no envio", "deu erro no WhatsApp?": abre a
  // Fila de envio do WhatsApp já filtrada em "Falhou" (só navegação; antes "mensagens com falha" virava o TELEFONE de
  // um paciente chamado "falha")
  if (/^(?:(?:quais|quant[oa]s|tem|ha|teve|houve|alguma|algum|ver|veja|mostr(?:a|e|ar)) )?(?:as |os )?(?:mensage(?:m|ns)|envios?|lembretes?|disparos?)(?: d[oe] (?:whatsapp|whats|zap))? (?:(?:que )?(?:com|deram|deu) (?:falha|erro)|falhou|falharam|que (?:falhou|falharam|deu erro|deram erro|nao (?:foi|foram|saiu|sairam)(?: enviad[oa]s?| entregues?)?)|nao (?:enviad[oa]s?|entregues?)|falhad[oa]s?|travad[oa]s?)(?: (?:n[oa]|d[oa]) (?:whatsapp|whats|zap|fila))?(?: (?:hoje|ontem))?$|^(?:(?:tem|teve|houve|deu) )?(?:alguma |algum )?(?:falhas?|erros?)(?: de envio)? (?:n[oa]s?|d[oa]s?|de) (?:envios?|whatsapp|whats|zap|lembretes?|mensagens|fila)(?: (?:hoje|ontem))?$/.test(pedido)) return { tipo: "navegar", pagina: "mensagens com falha" };
  // "abrir conversa com a Alice", "conversa da Alice", "chamar a Alice no zap": mostra o contato com o botão
  // "Abrir no WhatsApp" (nada é enviado); antes caía em "não entendi"
  const conversaCom = /^(?:(?:abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|iniciar|comecar) (?:a |uma )?)?conversa (?:com|d[aoe]) (?:a |o )?(?:paciente )?([a-z][a-z ]*?)(?: no (?:whatsapp|whats|zap))?$/.exec(pedido)?.[1]
    ?? /^(?:chamar|chame|chama|falar com) (?:a |o )?(?:paciente )?([a-z][a-z ]*?) no (?:whatsapp|whats|zap)$/.exec(pedido)?.[1]
    // "mensagens da Ana", "conversas do Joaquim no zap", "a Ana recebeu o lembrete?", "o Joaquim viu a mensagem?":
    // o mesmo contato com "Abrir no WhatsApp" e o atalho para a página WhatsApp (antes "não entendi"; nada é enviado)
    ?? /^(?:as )?(?:mensagens|conversas) (?:com|d[aoe]) (?:a |o )?(?:paciente )?([a-z][a-z ]*?)(?: no (?:whatsapp|whats|zap))?$/.exec(pedido)?.[1]
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:recebeu|viu|leu|respondeu) (?:o |a |meu |minha |nosso |nossa )?(?:lembrete|mensagem|recado|confirmacao|aviso)(?: d[aoe] (?:hoje|amanha|horario|consulta|sessao|aula))?$/.exec(pedido)?.[1];
  if (conversaCom && !/\b(?:quem|ninguem|alguem|todos?|pacientes?|alunos|gente|voce|eu|nos|whatsapp|whats|zap|clinica|grupo|equipe|leads?|site|instagram|fila)\b/.test(conversaCom)) return { tipo: "telefone", nome: conversaCom };

  // "fila do WhatsApp", "mensagens agendadas", "quantos lembretes estão na fila?": abre a Fila de envio já filtrada em
  // "Agendada" (antes "fila do whatsapp" virava o TELEFONE de "fila", "mensagens agendadas" abria o cartão de AGENDAR um
  // paciente "mensagens" e "o que tem na fila?" dava "não entendi"). Com dia ("lembretes agendados para amanhã") mostra
  // os lembretes daquele dia. Só consulta; nada é enviado
  const filaEnvio = /^(?:(?:abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|me mostra|acess(?:e|ar)|ir para|va para|quais|quant[oa]s|tem|o que tem) )?(?:a |as |os |algum |alguma )?(?:(?:fila(?: de (?:envios?|mensagens|lembretes|disparos?))?|fila d[oe] (?:whatsapp|whats|zap))(?: d[oe] (?:whatsapp|whats|zap))?|(?:mensage(?:m|ns)|lembretes?|envios?|disparos?)(?: d[oe] (?:whatsapp|whats|zap))? (?:agendad[oa]s?|programad[oa]s?|na fila|(?:estao|tem|ha) na fila|(?:que )?(?:estao|tem) (?:agendad[oa]s|programad[oa]s)|para (?:sair|enviar|mandar))|na fila)( .+)?$/.exec(pedido);
  if (filaEnvio) {
    const resto = filaEnvio[1]?.trim() ?? "";
    const dia = resto && hoje ? extrairData(resto, hoje) : null;
    if (dia && resto.replace(dia.trecho, "").replace(/\b(?:para|pra|de|do|da|no|na)\b/g, "").trim() === "") return { tipo: "lembretes", data: dia.data };
    if (!resto || /^(?:d[oe] (?:whatsapp|whats|zap)|agora|hoje|ai)$/.test(resto)) return { tipo: "navegar", pagina: "mensagens agendadas" };
  }

  // "conectar o WhatsApp", "o WhatsApp caiu?", "QR code do zap": abre direto a aba Conexão do WhatsApp (status e QR);
  // só navega, não muda nada
  if (/^(?:(?:abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|acess(?:e|ar)|ir para|va para) )?(?:a |o )?(?:conexao|status|qr ?code|qr|codigo qr) (?:do |da |de )?(?:whatsapp|whats|zap)$|^(?:conectar|reconectar|conecte|reconecte|conecta|reconecta) (?:o )?(?:whatsapp|whats|zap)$|^(?:o )?(?:whatsapp|whats|zap) (?:esta |ta )?(?:conectado|desconectado|caiu|caido|fora do ar|offline|online)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "conexao do whatsapp" };
  }
  // "configurações do WhatsApp": as opções do WhatsApp ficam na página
  // WhatsApp (antes buscava o TELEFONE de um paciente chamado "configuracoes"); só navega, não muda nada
  if (/^(?:(?:abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|acess(?:e|ar)|ir para|va para) )?(?:as? |os? )?(?:configurac\w*|ajustes|config|conexao|status|qr ?code|qr|codigo qr) (?:do |da |de )?(?:whatsapp|whats|zap)$|^(?:conectar|reconectar|conecte|reconecte|conecta|reconecta) (?:o )?(?:whatsapp|whats|zap)$|^(?:o )?(?:whatsapp|whats|zap) (?:esta |ta )?(?:conectado|desconectado|caiu|caido|fora do ar|offline|online)$/.test(pedido)) {
    return { tipo: "navegar", pagina: "whatsapp" };
  }
  // "mostra os leads", "me mostra o funil": página do CRM (antes "não entendi"; "mostra" não entra na regra geral abaixo)
  if (/^(?:me )?mostra (?:os |meus |o |todos os )?(?:leads?|funil(?: de vendas)?)$/.test(pedido)) return { tipo: "navegar", pagina: "crm" };
  // "mostra o financeiro", "me mostra o CRM", "mostra as despesas", "mostra o whatsapp": também navegam quando o destino é
  // uma página (antes "mostra o financeiro" buscava um paciente chamado "financeiro" e "mostra as despesas" caía na ajuda).
  // "mostra a agenda" continua mostrando a agenda de hoje e "mostra a Ana" continua abrindo a ficha.
  const mostraColoquial = /^(?:me )?mostr(?:a|e) (?:pra mim )?(?:os? |as? )?(.+)$/.exec(pedido)?.[1];
  const destino = /^(?:abra|abrir|abre|mostrar|mostre|veja|ver|acesse|acessar|ir para|va para|me (?:leve|leva) para) (?:os? |as? )?(.+)$/.exec(pedido)?.[1]
    ?? (mostraColoquial && mostraColoquial !== "agenda" && (mostraColoquial in PAGINAS_RESPIRA || /^(?:zap|conversas?|configuracao|config|ajustes|perfil|equipe|profissionais|biblioteca(?: clinica)?|fichas de avaliacao|lista (?:de |dos )?pacientes|todos os pacientes)$/.test(mostraColoquial)) ? mostraColoquial : undefined);
  if (destino) {
    const assistente = /^(acompanhamento(?: funcional)?|relatos do portal|plano de exercicios|prescricao(?: de exercicios)?|mapa corporal|escalas e medidas) d[aoe] (?:paciente )?(.+)$/.exec(destino);
    const exercicios = /^exercicios d[aoe] paciente (.+)$/.exec(destino)?.[1];
    if (assistente?.[1] && assistente[2]) {
      const area = assistente[1];
      const painel =
        area === "mapa corporal" ? "mapa" :
        area === "escalas e medidas" ? "medidas" :
        area.startsWith("acompanhamento") || area === "relatos do portal" ? "acompanhamento" : "exercicios";
      return { tipo: "abrir_aba_paciente", aba: "assistente", painel, nome: assistente[2] };
    }
    if (exercicios) return { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: exercicios };
    const aba = /^(?:historico de )?(evolucoes?|evolucao|documentos?|avaliacoes?|avaliacao) d[aoe] (?:paciente )?(.+)$/.exec(destino);
    if (aba?.[1] && aba[2]) {
      const nomeAba = aba[1].startsWith("evolu") ? "evolucoes" : aba[1].startsWith("doc") ? "documentos" : "avaliacoes";
      return { tipo: "abrir_aba_paciente", aba: nomeAba, nome: aba[2] };
    }
    const pagina = Object.keys(PAGINAS_RESPIRA).find((item) => item === destino) as PaginaRespira | undefined;
    if (pagina) return { tipo: "navegar", pagina };
    if (/^(?:relatorio|relatorios)(?: (?:do )?financeiro)?$/.test(destino)) return { tipo: "navegar", pagina: "relatorio financeiro" };
    if (/^(?:biblioteca|biblioteca clinica)$/.test(destino)) return { tipo: "navegar", pagina: "assistente clinico" };
    if (destino === "fichas de avaliacao") return { tipo: "navegar", pagina: "avaliacoes" };
    if (/^(?:lista (?:de |dos )?pacientes|todos os pacientes|cadastros?)$/.test(destino)) return { tipo: "navegar", pagina: "pacientes" };
    if (/^(?:conversas?|mensagens(?: nao lidas)?|conversas do whatsapp|zap)$/.test(destino)) return { tipo: "navegar", pagina: "whatsapp" };
    // "mostrar leads", "abrir o funil": página do CRM (antes "não entendi")
    // "mostra os leads", "ver meus leads": com artigo também (antes "não entendi")
    if (/^(?:(?:os|meus|todos os) )?(?:leads?|funil(?: de vendas)?|contatos do crm|oportunidades)$/.test(destino)) return { tipo: "navegar", pagina: "crm" };
    // "abrir meu perfil" abria a ficha de um paciente chamado "meu"; "abrir configurações" não era entendido
    if (/^(?:ajustes|configuracao|config)$/.test(destino)) return { tipo: "navegar", pagina: "configuracoes" };
    if (/^(?:perfil|minha conta|meus dados)$/.test(destino)) return { tipo: "navegar", pagina: "meu perfil" };
    if (/^(?:equipe|profissionais|fisioterapeuta)$/.test(destino)) return { tipo: "navegar", pagina: "fisioterapeutas" };
    if (/^(?:comprovantes?|recibos?)$/.test(destino)) return { tipo: "navegar", pagina: "comprovante" };
  }
  // "gerar recibo", "emitir comprovante", "recibo da Ana": página Comprovante, onde se escolhe o paciente
  // (só abre a página; antes "não entendi"). "gera/emite/faz/imprime o recibo da Ana", "me dá o recibo", "preciso de um recibo" também
  const recibo = /^(?:(?:gerar|gere|gera|emitir|emita|emite|fazer|faca|faz|preparar|prepare|prepara|tirar|tira|imprimir|imprima|imprime|me (?:da|de|ve|passa)|preciso(?: de)?|precisava(?: de)?) )?(?:um |o )?(?:comprovante|recibo)s?(?: de (?:servico|pagamento|atendimento|sessao))?(?: (?:d[aoe]|para|pra|pro) (?:(?:o|a) )?(?:paciente )?([a-z][a-z ]*))?$/.exec(pedido);
  if (recibo) {
    // "recibo da Ana Júlia": a página já abre buscando o nome como foi escrito (com acento)
    const qtd = recibo[1]?.trim().split(/\s+/).length ?? 0;
    const busca = qtd ? original.trim().replace(/[?!.,;:]+$/, "").split(/\s+/).slice(-qtd).join(" ") : "";
    return busca ? { tipo: "navegar", pagina: "comprovante", busca } : { tipo: "navegar", pagina: "comprovante" };
  }
  // "lista de pacientes", "mensagens não lidas": atalhos sem verbo
  if (/^(?:lista (?:de |dos )?pacientes|todos os pacientes)$/.test(pedido)) return { tipo: "navegar", pagina: "pacientes" };
  // "financeiro", "CRM", "configurações", "pacientes", "início", "tela do financeiro", "página de configurações",
  // "área financeira", "o CRM por favor": o nome da página sozinho abre a página (antes "não entendi"). Só navega.
  // "agenda" sozinha continua mostrando a agenda de hoje (regra própria mais abaixo).
  const paginaSolta = /^(?:(?:a |o )?(?:tela|pagina|aba|area|parte|menu|sessao|secao) (?:d[aoe]s? |de )?)?(?:o |a |os |as |meu |minha |meus |minhas )?([a-z ]+?)(?: (?:por favor|pf|pfv))?$/.exec(pedido)?.[1];
  const PAGINA_SOLTA: [RegExp, PaginaRespira][] = [
    [/^(?:inicio|menu inicial|painel inicial)$/, "inicio"],
    [/^pacientes$/, "pacientes"],
    [/^(?:crm|funil(?: de vendas)?|leads)$/, "crm"],
    [/^(?:financeiro|financeira|financas)$/, "financeiro"],
    [/^(?:configuracoes|configuracao|ajustes|config)$/, "configuracoes"],
    [/^(?:meu perfil|perfil)$/, "meu perfil"],
    [/^despesas$/, "despesas"],
    [/^mensalidades$/, "mensalidades"],
    [/^(?:whatsapp|whats|zap)$/, "whatsapp"],
    [/^(?:fisioterapeutas|equipe|profissionais)$/, "fisioterapeutas"],
    [/^(?:avaliacoes|fichas de avaliacao)$/, "avaliacoes"],
    [/^(?:assistente clinico|biblioteca(?: clinica)?)$/, "assistente clinico"],
  ];
  const achadaSolta = /^minha conta(?: por favor)?$/.test(pedido) ? "meu perfil" : paginaSolta ? PAGINA_SOLTA.find(([re]) => re.test(paginaSolta))?.[1] : undefined;
  if (achadaSolta) return { tipo: "navegar", pagina: achadaSolta };
  // "WhatsApp", "zap", "o whats" sozinhos: abrem a página do WhatsApp (antes viravam "telefone de" um paciente sem nome)
  if (/^(?:o )?(?:whatsapp|whats|zap|zapzap)$/.test(pedido)) return { tipo: "navegar", pagina: "whatsapp" };
  // "quantas mensagens não lidas?", "tem mensagem não lida?": abre o WhatsApp (antes "não entendi")
  if (/^(?:(?:quant[oa]s|tem|ha|alguma) )?(?:mensage(?:m|ns) nao lidas?|conversas(?: do whatsapp)?|quem mandou mensagem)$/.test(pedido)) return { tipo: "navegar", pagina: "whatsapp" };
  // "plano de tratamento da Ana", "abrir plano terapêutico do Joaquim", "objetivos do tratamento da Maria":
  // aba Plano terapêutico do paciente (antes "não entendi"; só leitura)
  const plano = /^(?:(?:abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|acess(?:e|ar)|me mostr(?:a|e)) )?(?:o |os |as |a )?(?:plano (?:de tratamento|terapeutico|de cuidados?)|objetivos? (?:do tratamento|terapeuticos?)|metas (?:do tratamento|terapeuticas))(?: d[aoe] (?:paciente )?| de paciente )([a-z][a-z ]+)$/.exec(pedido)?.[1]?.trim();
  if (plano && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia)\b/.test(plano)) return { tipo: "abrir_aba_paciente", aba: "plano", nome: plano };
  // "atestado da Ana", "gerar declaração de comparecimento pro Joaquim", "encaminhamento da Maria": abre a aba
  // Documentos do paciente, onde se escolhe o tipo em "+ Emitir documento…" (só abre; nada é gravado).
  // Antes caía em "não entendi".
  const docTipo = /^(?:(?:gerar|gere|emitir|emita|fazer|faca|preparar|prepare|imprimir|imprima|abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|criar|crie|dar|da) )?(?:um |uma |o |a )?(?:atestado(?: medico| de comparecimento| fisioterapeutico)?|declaracao(?: de (?:comparecimento|presenca|horas))?|encaminhamento|solicitacao de exames?|pedido de exames?|parecer(?: fisioterapeutico)?|relatorio fisioterapeutico|termo de (?:consentimento|uso de imagem)|orientacoes domiciliares) (?:d[aoe]|para|pra|pro|ao|a) (?:a |o )?(?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim();
  if (docTipo && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|todos?|quem)\b/.test(docTipo)) {
    return { tipo: "abrir_aba_paciente", aba: "documentos", nome: docTipo };
  }
  // "frequência da Ana", "presenças do Joaquim", "assiduidade da Maria": última vinda, última falta e próximo
  // horário do paciente (só leitura; antes "não entendi")
  const frequencia = /^(?:(?:ver|veja|mostr(?:a|e|ar)|abr(?:a|e|ir)|como (?:esta|ta)) )?(?:a |as )?(?:frequencia|presencas|assiduidade)(?: nas (?:sessoes|aulas))? d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim();
  if (frequencia && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|todos?|pacientes|turma|grupo)\b/.test(frequencia)) {
    return { tipo: "ultima_visita", nome: frequencia };
  }
  // "aniversário da Ana", "quando é o aniversário do Joaquim?", "data de nascimento da Ana", "idade da Ana",
  // "quantos anos a Ana tem?": abre a ficha da paciente, onde fica a data de nascimento (só leitura). Antes
  // "aniversário da Ana" listava os aniversariantes da semana e o resto dava "não entendi".
  // "Aniversariantes da semana/de janeiro", "aniversário de hoje" continuam listando.
  const SEM_PACIENTE = /\b(?:hoje|amanha|ontem|semana|mes|ano|dia|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|clinica|pilates|fisioterapia|todos?|quem|pacientes|alunos|alunas|turma|grupo|equipe|eu|voce|nos|gente)\b/;
  const nascimento = /^(?:(?:quando|qual) (?:e |eh |sera |cai )?)?(?:o |a )?(?:aniversario|data de nascimento|nascimento|idade|dia do aniversario) d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim()
    // "quantos anos tem a Ana?", "a Ana tem quantos anos?" (antes procurava a paciente "tem a ana" ou "não entendi")
    ?? /^quantos anos (?:tem|faz|completa|vai fazer) (?:a|o) (?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim()
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:tem|faz|completa|vai fazer) quantos anos$/.exec(pedido)?.[1]?.trim()
    ?? /^quantos anos (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?)(?: tem| vai fazer| faz| completa)?$/.exec(pedido)?.[1]?.trim()
    ?? /^quando (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:faz aniversario|nasceu|faz anos)$/.exec(pedido)?.[1]?.trim()
    ?? /^quando nasceu (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim();
  if (nascimento && !SEM_PACIENTE.test(nascimento)) return { tipo: "abrir", nome: nascimento };
  // "desde quando a Ana é paciente?", "há quanto tempo o Joaquim faz pilates?", "quando a Ana começou?": abre a ficha
  // (só leitura), onde fica o cadastro e o histórico. Antes procurava a paciente "desde ana"/"ana comecou" ou "não entendi".
  const desdeQuando = /^(?:desde quando|(?:ha|faz) quanto tempo|quanto tempo(?: faz que)?) (?:que )?(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:e|eh|esta|ta) (?:paciente|aluna?|aqui|com a gente|na clinica)$/.exec(pedido)?.[1]?.trim()
    ?? /^(?:desde quando|(?:ha|faz) quanto tempo|quanto tempo(?: faz que)?) (?:que )?(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:vem|frequenta|treina|faz (?:pilates|fisioterapia|fisio|rpg|tratamento|aula))(?: aqui| com a gente| na clinica)?$/.exec(pedido)?.[1]?.trim()
    ?? /^quando (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:comecou|entrou|chegou na clinica|se cadastrou)(?: (?:aqui|na clinica|com a gente|o tratamento|o pilates|a fisioterapia))?$/.exec(pedido)?.[1]?.trim();
  // "desde quando a Ana não vem?": última visita (só leitura)
  if (desdeQuando && / nao$/.test(desdeQuando) && !SEM_PACIENTE.test(desdeQuando.replace(/ nao$/, ""))) return { tipo: "ultima_visita", nome: desdeQuando.replace(/ nao$/, "") };
  if (desdeQuando && !/\bnao\b/.test(desdeQuando) && !SEM_PACIENTE.test(desdeQuando)) return { tipo: "abrir", nome: desdeQuando };
  // "laudo da Ana", "relatório do Joaquim", "emitir laudo pra Ana": aba Documentos da paciente, onde se escolhe o
  // modelo em "+ Emitir documento…" (só abre; nada é gravado). Antes "não entendi".
  const laudo = /^(?:(?:gerar|gere|gera|emitir|emita|emite|fazer|faca|faz|preparar|prepare|imprimir|imprima|abr(?:a|e|ir)|ver|veja|mostr(?:a|e|ar)|criar|crie) )?(?:um |uma |o |a )?(?:laudo(?: fisioterapeutico)?|relatorio(?: clinico| de evolucao| de alta)?) (?:d[aoe]|para|pra|pro|ao) (?:a |o )?(?:paciente )?([a-z][a-z ]*)$/.exec(pedido)?.[1]?.trim();
  if (laudo && !SEM_PACIENTE.test(laudo) && !/\b(?:financeiro|despesas?|receitas?|faturamento|vendas|atendimentos|sessoes|leads|crm|whatsapp|caixa)\b/.test(laudo)) {
    return { tipo: "abrir_aba_paciente", aba: "documentos", nome: laudo };
  }
  // "alta da Ana", "dar alta pra Ana", "a Ana vai ter alta", "o Joaquim recebeu alta": aba Documentos da paciente, onde
  // se emite o relatório de alta (só abre; nada é gravado). Antes "não entendi".
  const alta = (/^(?:(?:dar|da|de|vou dar|vamos dar) )?(?:a )?alta (?:d[aoe]|para|pra|pro|ao|a) (?:a |o )?(?:paciente )?([a-z][a-z ]*)$/.exec(pedido)
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:vai ter|vai receber|recebeu|teve|ganhou|ja (?:recebeu|teve)|esta de|ta de|pode ter|ja pode ter) alta$/.exec(pedido))?.[1]?.trim();
  if (alta && !SEM_PACIENTE.test(alta) && !/\b(?:quem|hoje|amanha|semana|mes|clinica|pacientes|todos?)\b/.test(alta)) {
    return { tipo: "abrir_aba_paciente", aba: "documentos", nome: alta };
  }
  // "documentos da Alice", "exercícios do Joaquim", "prontuário da Alice": abas do paciente sem o verbo (só leitura)
  const abaSemVerbo = /^(?:os |as |o |a )?(documentos?|avaliacoes|avaliacao|fichas? de avaliacao|exercicios|plano de exercicios|acompanhamento(?: funcional)?|mapa corporal|escalas e medidas|prontuario) (?:d[ao] (?:paciente )?|de paciente )([a-z][a-z ]+)$/.exec(pedido);
  if (!destino && abaSemVerbo?.[1] && abaSemVerbo[2] && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|ombro|joelho|coluna|lombar|quadril|tornozelo|punho|cotovelo|cervical)\b/.test(abaSemVerbo[2])) {
    const area = abaSemVerbo[1];
    const nomeAba = abaSemVerbo[2].trim();
    if (area === "prontuario") return { tipo: "abrir", nome: nomeAba };
    if (area.startsWith("doc")) return { tipo: "abrir_aba_paciente", aba: "documentos", nome: nomeAba };
    if (area.startsWith("avaliac") || area.startsWith("ficha")) return { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: nomeAba };
    const painel = area === "mapa corporal" ? "mapa" : area === "escalas e medidas" ? "medidas" : area.startsWith("acompanhamento") ? "acompanhamento" : "exercicios";
    return { tipo: "abrir_aba_paciente", aba: "assistente", painel, nome: nomeAba };
  }

  const busca = /^(?:procure|procurar|busque|buscar|pesquise|pesquisar|encontre|encontrar|liste|listar|mostre|mostrar|ver) (?:na biblioteca(?: clinica)? )?(?:os? |as? )?(protocolos?|testes?(?: especiais)?|exercicios?|escalas?(?: clinicas)?|guias?(?: rapidos)?)(?: (?:d[aoe]|sobre|para)\b)?(?: (.+))?$/.exec(pedido);
  if (busca?.[1]) {
    const [categoria] = busca[1].split(" ");
    const modulo = categoria?.startsWith("protocolo") ? "Protocolos"
      : categoria?.startsWith("teste") ? "Testes especiais"
      : categoria?.startsWith("exercicio") ? "Exercícios"
      : categoria?.startsWith("escala") ? "Escalas clínicas" : "Guias rápidos";
    return { tipo: "buscar_biblioteca", modulo, busca: busca[2] ?? "" };
  }

  // "Exercícios de ombro", "Protocolos de joelho", "Testes para lombar", "Biblioteca de exercícios": busca na
  // biblioteca sem o verbo (antes "não entendi"). "Exercícios da Ana" continua abrindo a aba do paciente.
  const semVerbo = /^(?:(?:a )?biblioteca (?:clinica )?(?:de |dos |das )?)?(protocolos?|testes?(?: especiais)?|exercicios?|escalas?(?: clinicas)?|guias?(?: rapidos)?)(?: (de|do|da|para|pra|pro|sobre|no|na) (.+))?$/.exec(pedido);
  const daBiblioteca = /^(?:a )?biblioteca\b/.test(pedido);
  if (semVerbo?.[1] && (daBiblioteca || semVerbo[3])
    && (daBiblioteca || !semVerbo[1].startsWith("exercicio") || /^(?:para|pra|pro|sobre)$/.test(semVerbo[2] ?? "") || TEMA_CLINICO.test(semVerbo[3] ?? ""))) {
    const [categoria] = semVerbo[1].split(" ");
    const modulo = categoria?.startsWith("protocolo") ? "Protocolos"
      : categoria?.startsWith("teste") ? "Testes especiais"
      : categoria?.startsWith("exercicio") ? "Exercícios"
      : categoria?.startsWith("escala") ? "Escalas clínicas" : "Guias rápidos";
    return { tipo: "buscar_biblioteca", modulo, busca: semVerbo[3] ?? "" };
  }

  // "Biblioteca ombro", "biblioteca sobre lombalgia": busca em toda a biblioteca (antes "não entendi")
  const temaBiblioteca = /^(?:a )?biblioteca (?:clinica )?(?:de |do |da |sobre |para |pra )?(.+)$/.exec(pedido)?.[1];
  if (temaBiblioteca && TEMA_CLINICO.test(temaBiblioteca)) return { tipo: "buscar_biblioteca", modulo: null, busca: temaBiblioteca };

  const assunto = /^(?:procure|procurar|busque|buscar|pesquise|pesquisar|encontre|encontrar) (?:na biblioteca(?: clinica)? (?:por )?(.+)|(.+) na biblioteca(?: clinica)?)$/.exec(pedido);
  return assunto ? { tipo: "buscar_biblioteca", modulo: null, busca: assunto[1] || assunto[2] || "" } : null;
}

const TEMA_CLINICO = /\b(?:ombros?|joelhos?|coluna|lombar|lombalgia|quadril|tornozelos?|punhos?|cotovelos?|cervical|toracica|pes?|maos?|core|gluteos?|abdom\w*|respirac\w*|respiratori\w*|postura\w*|equilibrio|alongamentos?|fortalecimento|mobilidade|gestantes?|idosos?|escoliose|hernia|tendinite|tendinopatia|fascite|avc|parkinson|dor|dores|ciatico|ciatalgia|lca|menisco|manguito|entorse|fratura\w*|pos operatorio)\b/;

// "Mandar mensagem pra Ana" sem o texto: a Respira pergunta o que dizer e a próxima resposta vira o texto
const RESPOSTA_NAO_E_TEXTO = /^(?:nao|cancela|cancelar|deixa|deixa pra la|esquece|esquece isso|nada|ok|tchau)$|^(?:mand|envi|agend|marc|remarc|cancel|desmarc|abr|mostr|quem |quant|quais |agenda\b|atualiz|lembr|link\b|ajuda|obrigad|valeu)/;
/** "avisa a Ana", "avise pro João Silva" (sem o recado): devolve o nome; null se não for esse pedido. */
function avisoSemRecado(t: string): string | null {
  const nome = /^(?:avis(?:a|e|ar)) (?:(?:a|o|para|pra|pro|ao) )?(?:paciente )?([a-z]+(?: [a-z]+){0,3})$/.exec(t)?.[1];
  if (!nome || /\b(?:quem|alguem|ninguem|todos|todas|todo mundo|geral|eles|elas|mim|me|pacientes|hoje|amanha|ontem|que|sobre|quando|se)\b/.test(nome)) return null;
  return nome;
}

function mensagemSemTexto(anterior: string): string | null {
  const t = norm(anterior);
  const aviso = avisoSemRecado(t.replace(/^respira /, ""));
  if (aviso) return aviso;
  if (!/\b(?:mensagem|msg|whats\w*|zap)\b/.test(t) || /\b(?:link|lembretes?)\b/.test(t)) return null;
  if (!/\b(mand\w*|envi\w*|escrev\w*)\b.*\b(mensagem|msg|whats\w*|zap)\b/.test(t) && !/^(?:uma )?(?:mensagem|msg) (para|pra|pro) (?!(?:a )?respira\b)[a-z]/.test(t)) return null;
  const m = separarMensagem(anterior);
  return m.nome && !m.texto ? m.nome : null;
}

/** Completa a troca de telefone quando a equipe responde apenas com o número, e a mensagem sem texto. */
export function completarComandoRespira(ultima: string, anterior: string | undefined): string {
  const resposta = ultima.trim();
  if (!anterior) return ultima;
  const para = mensagemSemTexto(anterior);
  if (para && resposta && !RESPOSTA_NAO_E_TEXTO.test(norm(resposta))) return `Mandar mensagem para ${para}: ${resposta}`;
  if (!NUMERO_DIGITADO.test(resposta)) return ultima;
  const pedido = comandoInterno(anterior, norm(anterior));
  return pedido?.tipo === "atualizar_telefone" && pedido.nome && !pedido.telefone
    ? `Atualizar telefone de ${pedido.nome} para ${resposta}`
    : ultima;
}

const DIAS: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const MESES: Record<string, number> = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const NUMEROS: Record<string, number> = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20 };

function somaDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dow = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Encontra a data no texto (relativa a `hoje`, AAAA-MM-DD). Devolve a data e o trecho usado. */
// Feriados nacionais de data fixa (sem Carnaval/Páscoa/Corpus Christi, que mudam a cada ano).
const FERIADOS_FIXOS: Record<string, string> = {
  "01-01": "Ano Novo", "04-21": "Tiradentes", "05-01": "Dia do Trabalho", "09-07": "Independência", "10-12": "Nossa Senhora Aparecida",
  "11-02": "Finados", "11-15": "Proclamação da República", "11-20": "Consciência Negra", "12-25": "Natal",
};
/** Domingo de Páscoa do ano (AAAA-MM-DD), pelo cálculo de Meeus/Jones/Butcher. */
export function pascoa(ano: number): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
// Datas que mudam a cada ano, em dias a partir da Páscoa. Só a Sexta-feira Santa é feriado nacional; Carnaval,
// Quarta de Cinzas e Corpus Christi são ponto facultativo (a Respira entende o nome, mas não pula o dia).
const MOVEIS: Record<string, number> = { carnaval: -47, cinzas: -46, santa: -2, pascoa: 0, corpus: 60 };
/** Nome do feriado nacional naquele dia (AAAA-MM-DD): os fixos e a Sexta-feira Santa; ou null. */
export const feriadoNacional = (iso: string): string | null =>
  FERIADOS_FIXOS[iso.slice(5)] ?? (iso === somaDias(pascoa(Number(iso.slice(0, 4))), MOVEIS.santa ?? -2) ? "Sexta-feira Santa" : null);
/** Feriados nacionais entre `de` e `ate` (inclusive), em ordem: os fixos e a Sexta-feira Santa. */
export function feriadosEntre(de: string, ate: string): { data: string; nome: string }[] {
  const lista: { data: string; nome: string }[] = [];
  for (let d = de, i = 0; d <= ate && i < 800; d = somaDias(d, 1), i++) {
    const nome = feriadoNacional(d);
    if (nome) lista.push({ data: d, nome });
  }
  return lista;
}
/** Primeiro dia útil (segunda a sexta, fora feriado nacional fixo) a partir de `iso`, inclusive. */
function diaUtilDesde(iso: string) {
  let d = iso;
  for (let i = 0; i < 10 && (dow(d) === 0 || dow(d) === 6 || feriadoNacional(d)); i++) d = somaDias(d, 1);
  return d;
}

// Feriados e datas festivas ditos pelo nome (texto já normalizado). Ordem importa: "véspera de Natal" antes de "Natal".
const FERIADO_NOMES: [RegExp, string][] = [
  [/^vespera de natal$/, "12-24"],
  [/^(?:vespera de ano novo|reveillon|virada (?:do|de) ano)$/, "12-31"],
  [/^(?:ano novo|primeiro dia do ano)$/, "01-01"],
  [/^natal$/, "12-25"],
  [/^tiradentes$/, "04-21"],
  [/^dia do trabalh(?:o|ador)$/, "05-01"],
  [/^(?:nossa senhora aparecida|dia das criancas)$/, "10-12"],
  [/^finados$/, "11-02"],
  [/^proclamacao da republica$/, "11-15"],
  [/^consciencia negra$/, "11-20"],
  // móveis (dias a partir da Páscoa): "carnaval" é a terça; "sexta-feira santa" antes virava a próxima sexta
  [/^(?:terca(?: feira)? de )?carnaval$/, "carnaval"],
  [/^quarta(?: feira)? de cinzas$/, "cinzas"],
  [/^(?:sexta(?: feira)? (?:santa|da paixao)|paixao de cristo)$/, "santa"],
  [/^(?:domingo de )?pascoa$/, "pascoa"],
  [/^corpus christi$/, "corpus"],
];
const FERIADO_POR_NOME =
  /(?:\b(?:no|do|na|da|pro|para o|o|a|em|de)(?: dia)?(?: de| do| da)? )?\b(vespera de natal|vespera de ano novo|reveillon|virada (?:do|de) ano|ano novo|primeiro dia do ano|natal|tiradentes|dia do trabalh(?:o|ador)|nossa senhora aparecida|dia das criancas|finados|proclamacao da republica|consciencia negra|(?:terca(?: feira)? de )?carnaval|quarta(?: feira)? de cinzas|sexta(?: feira)? (?:santa|da paixao)|paixao de cristo|(?:domingo de )?pascoa|corpus christi)\b/;

/** Nome bonito das datas de FERIADO_NOMES, para a resposta de "quando é o carnaval?". */
const NOME_DATA_FESTIVA: Record<string, string> = {
  "12-24": "Véspera de Natal", "12-31": "Véspera de Ano Novo", "01-01": "Ano Novo", "12-25": "Natal", "04-21": "Tiradentes",
  "05-01": "Dia do Trabalho", "10-12": "Nossa Senhora Aparecida / Dia das Crianças", "11-02": "Finados",
  "11-15": "Proclamação da República", "11-20": "Consciência Negra", carnaval: "Carnaval (terça-feira)",
  cinzas: "Quarta-feira de Cinzas", santa: "Sexta-feira Santa", pascoa: "Páscoa", corpus: "Corpus Christi",
};

export function extrairData(t: string, hoje: string): { data: string; trecho: string; semana?: boolean } | null {
  let m: RegExpExecArray | null;
  // "próximo dia útil", "volta do feriado", "depois do feriado": o dia útil seguinte (antes caía na agenda de HOJE).
  // "primeiro dia útil do ano / de janeiro / do mês que vem": o primeiro dia útil daquele mês.
  if ((m = /\b(?:(?:o |no |do |pro |para o )?proximo dia util|(?:na |da )?volta do feriado|(?:o dia )?depois do feriado)\b/.exec(t)))
    return { data: diaUtilDesde(somaDias(hoje, 1)), trecho: m[0] };
  if ((m = new RegExp(`\\b(?:o |no |do |pro )?primeiro dia util(?: (?:do ano(?: que vem| novo)?|de (${Object.keys(MESES).join("|")})|do mes que vem|do proximo mes))?\\b`).exec(t))) {
    const ano = Number(hoje.slice(0, 4));
    const mesAtual = Number(hoje.slice(5, 7));
    const proxMes = /mes que vem|proximo mes/.test(m[0]);
    const mes = /\bdo ano\b/.test(m[0]) ? 1 : m[1] ? (MESES[m[1]] ?? 1) : proxMes ? (mesAtual % 12) + 1 : mesAtual;
    const primeiro = (a: number, ms: number) => diaUtilDesde(`${a}-${String(ms).padStart(2, "0")}-01`);
    let d = primeiro(proxMes && mesAtual === 12 ? ano + 1 : ano, mes);
    // já passou: o do mês seguinte ("primeiro dia útil" sem mês) ou o do ano que vem (mês/ano dito)
    if (d < hoje) d = m[1] || /\bdo ano\b/.test(m[0]) ? primeiro(ano + 1, mes) : primeiro(mesAtual === 12 ? ano + 1 : ano, (mesAtual % 12) + 1);
    return { data: d, trecho: m[0] };
  }
  // "agenda do ano novo", "tem alguém no réveillon?", "quem vem no Natal?", "agenda de Tiradentes": a data do
  // feriado (a próxima, contando hoje). Antes caía na agenda de HOJE ou em "não entendi". "Feliz Natal"/"feliz ano
  // novo" continuam sendo só cumprimento.
  if ((m = FERIADO_POR_NOME.exec(t)) && !/\b(?:feliz|boas?|bom)(?: (?:dia|de|do))* $/.test(t.slice(0, m.index + m[0].indexOf(m[1] ?? "")))) {
    const nome = m[1] ?? "";
    const mmdd = FERIADO_NOMES.find(([re]) => re.test(nome))?.[1];
    const movel = mmdd ? MOVEIS[mmdd] : undefined;
    if (movel !== undefined) {
      const ano = Number(hoje.slice(0, 4));
      let d = somaDias(pascoa(ano), movel);
      if (d < hoje) d = somaDias(pascoa(ano + 1), movel);
      return { data: d, trecho: m[0].trim() };
    }
    if (mmdd) {
      const ano = Number(hoje.slice(0, 4));
      let d = `${ano}-${mmdd}`;
      if (d < hoje) d = `${ano + 1}-${mmdd}`;
      return { data: d, trecho: m[0].trim() };
    }
  }
  // "agenda daqui a 3 dias", "quem vem daqui a duas semanas?", "daqui 15 dias": antes o "daqui" virava o paciente
  // do cartão de AGENDAR e o número virava a hora. Semanas mostram a semana inteira daquela data.
  if ((m = new RegExp(`\\b(?:(?:para |pra |em )?daqui (?:a )?|dentro de )(\\d{1,3}|${Object.keys(NUMEROS).join("|")}) (dias?|semanas?)\\b`).exec(t)) && m[1] && m[2]) {
    const n = /^\d/.test(m[1]) ? Number(m[1]) : (NUMEROS[m[1]] ?? 1);
    if (m[2].startsWith("semana")) {
      const d = somaDias(hoje, 7 * n);
      return { data: somaDias(d, -((dow(d) + 6) % 7)), trecho: m[0], semana: true };
    }
    return { data: somaDias(hoje, n), trecho: m[0] };
  }
  if ((m = /\bdepois de amanha\b/.exec(t))) return { data: somaDias(hoje, 2), trecho: m[0] };
  if ((m = /\bamanha\b/.exec(t))) return { data: somaDias(hoje, 1), trecho: m[0] };
  if ((m = /\bhoje\b/.exec(t))) return { data: hoje, trecho: m[0] };
  if ((m = /\banteontem\b/.exec(t))) return { data: somaDias(hoje, -2), trecho: m[0] };
  if ((m = /\bontem\b/.exec(t))) return { data: somaDias(hoje, -1), trecho: m[0] };
  if ((m = /\b(?:(?:na |da )?semana que vem|(?:na |da )?proxima semana)\b/.exec(t))) return { data: somaDias(hoje, ((8 - dow(hoje)) % 7) || 7), trecho: m[0], semana: true };
  // "agenda da semana passada": de segunda a sábado da semana anterior (antes mostrava a semana ATUAL)
  if ((m = /\b(?:(?:na |da )?semana (?:passada|anterior))\b/.exec(t))) return { data: somaDias(hoje, -((dow(hoje) + 6) % 7) - 7), trecho: m[0], semana: true };
  // "agenda dessa/desta semana": antes o "dessa" sobrava e virava o paciente "dessa" no cartão de AGENDAR
  if ((m = /\b(essa|esta|nesta|nessa|dessa|desta|da|na)? ?semana\b/.exec(t))) return { data: hoje, trecho: m[0], semana: true };
  if ((m = /\b(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(t)) && m[1] && m[2]) {
    const ano = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : hoje.slice(0, 4);
    let d = `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (!m[3] && d < hoje) d = `${Number(ano) + 1}${d.slice(4)}`;
    return { data: d, trecho: m[0] };
  }
  const nomesMes = Object.keys(MESES).join("|");
  if ((m = new RegExp(`\\b(?:dia )?(\\d{1,2}) de (${nomesMes})\\b`).exec(t)) && m[1] && m[2]) {
    const ano = hoje.slice(0, 4);
    let d = `${ano}-${String(MESES[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (d < hoje) d = `${Number(ano) + 1}${d.slice(4)}`;
    return { data: d, trecho: m[0] };
  }
  if ((m = new RegExp(`\\b(?:na |no |nesta |nessa |essa |esta |proxima |proximo |toda |todas as |todo |todos os )?(${Object.keys(DIAS).join("|")})s?(?: ?feiras?)?\\b`).exec(t))) {
    const alvo = DIAS[m[1] ?? ""];
    if (alvo === undefined) return null;
    let n = (alvo - dow(hoje) + 7) % 7;
    if (/proxim/.test(m[0]) && n === 0) n = 7;
    return { data: somaDias(hoje, n), trecho: m[0] };
  }
  if ((m = /\bdia (\d{1,2})\b(?! ?(?:h|:|horas))/.exec(t))) {
    const dia = Number(m[1]);
    let d = `${hoje.slice(0, 8)}${String(dia).padStart(2, "0")}`;
    if (d < hoje) {
      const a = Number(hoje.slice(0, 4));
      const mes = Number(hoje.slice(5, 7));
      d = mes === 12 ? `${a + 1}-01-${String(dia).padStart(2, "0")}` : `${a}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    }
    return { data: d, trecho: m[0] };
  }
  return null;
}

/** Hora no texto: 15h, 15:30, 15h30, às 15, 3 da tarde, três e meia da tarde. */
// "mudar a Ana pra quinta", "adiantar o Joaquim para 9h", "antecipar a Alice pra amanhã", "atrasar a Ana pra 11h":
// remarcar (passa pelo cartão de Confirmar). Só vale com data ou hora depois de "para", senão "mudar o lead Ana
// para contato" viraria remarcar.
function mudarPara(t: string, hoje: string): boolean {
  // "move a Carla para sexta 10h", "mover o Joaquim pra amanhã às 9h": também remarcar (antes "não entendi")
  const m = /^(?:(?:mud|adiant|antecip|atras|adi|posterg|prorrog)(?:a|e|ar|ue|uar)|mov(?:e|a|er)) (?:a |o )?(?:paciente )?(?!lead\b)[a-z][a-z ]*? (?:para|pra|pro) (.+)$/.exec(t);
  return !!m?.[1] && (!!extrairData(m[1], hoje) || !!extrairHora(m[1]));
}

export function extrairHora(t: string): { hora: string; trecho: string } | null {
  const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s]);
  const palavrasNum = Object.keys(NUMEROS).join("|");
  const re = new RegExp(
    `\\b(?:as |a |ao meio |pelas )?(\\d{1,2}|${palavrasNum})(?:(?::|h)(\\d{2})| ?(?:h|horas?)(?: e (\\d{1,2}|meia))?| e (meia|\\d{1,2}))?(?: ?(da manha|da tarde|da noite))?\\b`,
    "g",
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const completo = m[0];
    const temMarcador = /:|h|hora|da (manha|tarde|noite)|^as |^a |e meia/.test(completo);
    if (!temMarcador) continue;
    let h = num(m[1] ?? "");
    if (h == null || h > 23) continue;
    const minTxt = m[2] ?? m[3] ?? m[4];
    const min = minTxt === "meia" ? 30 : minTxt ? Number(minTxt) : 0;
    if (min > 59) continue;
    if (m[5] && /tarde|noite/.test(m[5]) && h < 12) h += 12;
    else if (!m[5] && h >= 1 && h <= 6) h += 12; // "às 3" numa clínica = 15h
    return { hora: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`, trecho: completo };
  }
  if (/\bmeio dia\b/.test(t)) return { hora: "12:00", trecho: "meio dia" };
  return null;
}

const PALAVRAS_VAZIAS = new Set(
  ("presenca falta reposicao reposicoes repor faltou compareceu veio chegou ficha prontuario cadastro abrir abre telefone numero contato celular ultima evolucao pedido pedidos aprovar aprova link mandar manda enviar envia mensagem msg zap pagamento pagou pago registrar registra reais real pix dinheiro credito debito cartao transferencia boleto mover move lead etapa confirmar confirma toda todas todo todos semanas semana vezes fixo fixa  o a os as de da do das dos para pra pro na no nas nos em e um uma com paciente pacientes sessao sessoes consulta consultas atendimento horario horarios hora horas h dia feira proxima proximo esse essa este esta nesta nessa por favor pf respira ai me agendamento agendamentos marcado marcada agendado agendada quando qual que esta tem ta ver mostrar mostra veja quero queria gostaria preciso precisamos pode poderia voce novo nova telefone fone celular whatsapp whats sumiram sumiu hoje amanha ontem anteontem depois aula aulas turma grupo encaixar encaixe consigo conseguimos posso podemos manha tarde noite cedo ainda pacote atraso atrasado atrasada ja como").split(" "),
);

function limparNome(t: string, remover: string[]): string {
  let s = ` ${t} `;
  for (const r of remover.filter(Boolean).sort((a, b) => b.length - a.length)) s = s.replace(` ${r} `, " ");
  return s
    .split(" ")
    .filter((w) => w && !PALAVRAS_VAZIAS.has(w) && !/^\d/.test(w) && !(w in DIAS) && !(w in MESES) && !(w in NUMEROS))
    .join(" ")
    .trim();
}

/** Acha, no texto, um nome de uma lista (serviços ou profissionais), pelo nome completo ou primeiro nome. */
export function acharNaLista(t: string, nomes: string[], prefixo = ""): string | null {
  const ordenados = [...nomes].sort((a, b) => b.length - a.length);
  // nome inteiro com fronteira de palavra: "Ana" não pode casar com "semana" nem "Ana Paula" com "banana paulada"
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const n of ordenados) if (norm(n) && new RegExp(`${esc(prefixo)}\\b${esc(norm(n))}\\b`).test(t)) return n;
  for (const n of ordenados) {
    const primeiro = palavraChave(n);
    if (primeiro && new RegExp(`${prefixo}\\b${primeiro}\\b`).test(t)) return n;
  }
  return null;
}

// Palavras genéricas não identificam um serviço: "marcar consulta da Alice" não é "Consulta Reabilitação Vestibular"
const GENERICAS_LISTA = ["dra", "dr", "fisio", "consulta", "sessao", "aula", "atendimento"];
const palavraChave = (n: string) => norm(n).split(" ").find((w) => w.length > 2 && !GENERICAS_LISTA.includes(w));

/** "acupunturas", "vestibular", "reavaliacoes": o serviço cadastrado pelo plural ou por uma palavra própria do nome
 *  ("vestibular" → "Reabilitação Vestibular", o nome mais curto quando há vários). Pilates/fisio ficam com a regra antiga. */
function servicoPorPalavra(serv: string, servicos: string[]): string | null {
  if (!/^[a-z]{4,20}$/.test(serv) || /^(?:pilates|fisio|fisioterapia|rpg)$/.test(serv)) return null;
  const sing = serv.replace(/oes$/, "ao").replace(/s$/, "");
  if (GENERICAS_LISTA.includes(sing)) return null;
  const achados = servicos.filter((s) => {
    const w = norm(s).split(" ");
    return norm(s) === serv || norm(s) === sing || (w.length > 1 && w.includes(sing));
  });
  return achados.sort((a, b) => a.length - b.length)[0] ?? null;
}

/** O pedaço do texto que casou com o item da lista (nome inteiro ou a palavra-chave), para tirá-lo do nome do paciente. */
function trechoDaLista(t: string, item: string): string {
  return new RegExp(`\\b${norm(item)}\\b`).test(t) ? norm(item) : (palavraChave(item) ?? norm(item));
}

const FORMAS: [RegExp, string][] = [
  [/\bpix\b/, "pix"],
  [/\bdinheiro|especie\b/, "dinheiro"],
  [/\bdebito\b/, "debito"],
  [/\bcredito|cartao\b/, "credito"],
  [/\btransferencia|ted|doc\b/, "transferencia"],
  [/\bboleto\b/, "boleto"],
];

function numeroPalavra(s: string): number | null {
  if (/^\d+$/.test(s)) return Number(s);
  return NUMEROS[s] ?? null;
}

/** "para Alice: texto" / "pra Alice dizendo que texto" — usa o texto original para manter maiúsculas e acentos. */
function separarMensagem(original: string): { nome: string; texto: string } {
  const semComando = original.replace(/^\s*(?:respira[, ]*)?(?:por favor[, ]*)?(?:(?:eu\s+)?(?:preciso|precisava|quero|queria|vou|vamos|pode|poderia|tenho que)\s+)?(?:(?:mand\w*|envi\w*|escrev\w*)\s+|(?=mensagem|msg))(?:uma?\s+)?(?:mensagem|msg|whats\w*|zap)?\s*/i, "");
  const m = /^(?:para|pra|pro|ao|à|a)\s+(.+?)(?:\s*[:\-–]\s*|\s+(?:dizendo|falando|avisando|perguntando)(?:\s+que)?\s+)([\s\S]+)$/i.exec(semComando);
  // "para a Ana: oi": sem o artigo no nome (antes procurava "a ana" e não achava leads do CRM)
  if (m?.[1] && m[2]) return { nome: m[1].trim().replace(/^(?:a|o)\s+(?=\S)/i, ""), texto: m[2].trim() };
  // "preciso/quero mandar mensagem pra Ana: oi" também separa nome e texto (antes o cartão abria vazio)
  // "mandar mensagem pra Ana que amanhã não tem aula": o texto vem depois do primeiro "que"
  // (antes o cartão abria sem paciente e sem texto)
  const q = /^(?:para|pra|pro|ao|à|a)\s+(?:(?:a|o)\s+)?(.+?)\s+que\s+([\s\S]+)$/i.exec(semComando);
  if (q?.[1] && q[2]) return { nome: q[1].trim(), texto: q[2].trim() };
  // "mandar mensagem pra Ana" (sem o texto): guarda só o nome; a Respira pergunta o que escrever
  const s = /^(?:para|pra|pro|ao|à|a)\s+(?:(?:a|o)\s+)?(?:paciente\s+)?([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,3})\s*[.!?]*$/i.exec(semComando.trim());
  if (s?.[1] && !/^(?:respira|mim|ela|ele|eles|elas|todos|todas|geral)$/i.test(s[1])) return { nome: s[1].trim(), texto: "" };
  return { nome: "", texto: "" };
}

// "pacientes que faltaram ontem", "alunos que cancelaram essa semana", "pacientes que não confirmaram":
// vira "quem faltou ontem" etc. (antes abria o cartão de MARCAR FALTA ou de CANCELAR sem paciente)
const VERBO_QUEM: Record<string, string> = {
  faltaram: "faltou", faltou: "faltou", cancelaram: "cancelou", cancelou: "cancelou", desmarcaram: "cancelou", desmarcou: "cancelou",
  confirmaram: "confirmou", confirmou: "confirmou", vieram: "veio", veio: "veio", compareceram: "compareceu", compareceu: "compareceu",
  pagaram: "pagou", pagou: "pagou",
};
function quemFez(t: string): string {
  // "quantos confirmaram para amanhã?", "quantas pessoas pagaram hoje?": o substantivo depois de "quantos" é opcional
  // (antes abria o cartão de CONFIRMAR do paciente "quantos" e a agenda do dia, respectivamente)
  const m = /^(?:(?:quais|quant[oa]s) (?:sao )?(?:os |as )?(?:pacientes?|alun[oa]s?|pessoas) (?:que )?|quant[oa]s (?:ja |ainda )?|(?:quem sao )?(?:os |as )?(?:pacientes?|alun[oa]s?|pessoas) que )(nao )?(faltaram|faltou|cancelaram|cancelou|desmarcaram|desmarcou|confirmaram|confirmou|vieram|veio|compareceram|compareceu|pagaram|pagou)\b(.*)$/.exec(t);
  if (m) return `quem ${m[1] ?? ""}${VERBO_QUEM[m[2]]}${m[3]}`;
  // "faltou alguém hoje?", "alguém desmarcou ontem?", "teve falta hoje?": também viram "quem faltou…"
  // (antes abriam o cartão de MARCAR FALTA ou de CANCELAR para o paciente "alguem")
  const a = /^(?:(?:alguem|algum (?:paciente|aluno)|alguma (?:paciente|aluna)) (nao )?(faltou|cancelou|desmarcou|confirmou|veio|compareceu)|(faltou|cancelou|desmarcou|veio|compareceu) (?:alguem|algum (?:paciente|aluno)|alguma (?:paciente|aluna))|(?:teve|houve|tem|tivemos) (?:alguma |algum )?(falta|faltas|cancelamento|cancelamentos|desmarcacao|desmarcacoes))\b(.*)$/.exec(t);
  if (!a) return t;
  const verbo = a[2] ?? a[3] ?? (/^falta/.test(a[4] ?? "") ? "faltou" : "cancelou");
  return `quem ${a[1] ?? ""}${VERBO_QUEM[verbo] ?? verbo}${a[5]}`;
}

// "próximo feriado", "quando é o próximo feriado?", "quais os próximos feriados?", "feriados do ano", "feriados de
// janeiro", "tem feriado esse mês?", "lista de feriados": lista os feriados nacionais (só leitura). Antes "não entendi" ou
// procurava a paciente "feriado". "Vai ter feriado dia 1" / "feriado dia 1" continuam no aviso de bloquear a agenda.
function entenderFeriados(n: string, hoje: string): Intencao | null {
  const t = n.replace(/^(?:(?:me )?(?:diz|diga|fala|mostra|mostre|lista|liste|ver)(?: pra mim)? )(?!d[eo]s? )/, "");
  if (/^(?:(?:qual|quais|quando)(?: (?:e|sao|cai|caem|vai ser|sera|serao))? )?(?:(?:o|os) )?proxim(?:o|os) feriados?(?: nacionais?| prolongados?)?(?: (?:do ano|de \d{4}|que vem|vai ser|sera|cai))?$/.test(t)) {
    return { tipo: "feriados", data: hoje, ate: somaDias(hoje, 365), limite: /proximos feriados/.test(t) ? 5 : 1 };
  }
  if (/^(?:(?:quais|qual|quantos) (?:sao )?)?(?:(?:os|as) )?(?:(?:lista|calendario|datas)(?: dos?| de)? )?feriados(?: nacionais)?(?: (?:tem|temos|vai ter|vamos ter|teremos|ha|caem|cai))?$/.test(t)) {
    return { tipo: "feriados", data: hoje, ate: somaDias(hoje, 365) };
  }
  // "quando é o carnaval?", "que dia cai a Páscoa?", "quando vai ser o Natal?", "carnaval é quando?": a data
  // (a próxima, contando hoje) e se é feriado nacional. Antes "não entendi". "Agenda do carnaval" segue na agenda.
  const nomeado = /^(?:(?:quando|que dia|qual (?:o )?dia|em que dia|qual a data d[oae]) (?:(?:e|cai|vai ser|sera|vai cair) )?(?:o |a )?(.+?)(?: (?:esse ano|este ano|que vem))?|(?:o |a )?(.+?) (?:e|cai|vai ser|sera) (?:quando|que dia))$/.exec(t);
  const nomeFeriado = nomeado ? (nomeado[1] ?? nomeado[2] ?? "") : "";
  if (nomeFeriado && FERIADO_NOMES.some(([re]) => re.test(nomeFeriado))) {
    const d = extrairData(nomeFeriado, hoje);
    const chave = FERIADO_NOMES.find(([re]) => re.test(nomeFeriado))?.[1] ?? "";
    if (d) return { tipo: "feriados", data: d.data, ate: d.data, nome: NOME_DATA_FESTIVA[chave] ?? nomeFeriado };
  }
  // "amanhã é feriado?", "é feriado dia 25?", "sexta vai ser feriado?", "hoje é feriado?": diz se aquele dia é feriado
  // nacional (só leitura). "A clínica abre no carnaval?", "vai ter expediente na sexta santa?": a data do feriado e se
  // é nacional. Antes "não entendi". "Feriado dia 25" (sem o "é") segue no aviso de bloquear a agenda; "a clínica abre
  // amanhã?" (sem nome de feriado) continua como estava.
  const ehFeriado = /^(?:(?:e|sera|vai ser) (?:um )?feriado(?: nacional)? (.+)|(.+) (?:e|sera|vai ser) (?:um )?feriado(?: nacional)?)$/.exec(t);
  const abre = ehFeriado ? null : /^(?:(?:a clinica|voces|vcs|a gente|nos) )?(?:abre|abrem|vai abrir|vao abrir|vamos abrir|funciona|vai funcionar|vai ter expediente|tem expediente|tera expediente|vai ter atendimento|tera atendimento)(?: normal(?:mente)?)? (.+?)(?: normal(?:mente)?)?$/.exec(t);
  const diaPedido = ehFeriado ? (ehFeriado[1] ?? ehFeriado[2] ?? "") : (abre?.[1] ?? "");
  if (diaPedido) {
    const d = extrairData(diaPedido, hoje);
    const sobra = d ? diaPedido.replace(d.trecho, " ").replace(/\b(?:no|na|em|o|a|dia|de|do|da|esse ano|este ano|que vem)\b/g, " ").trim() : "x";
    const nomeDia = FERIADO_POR_NOME.exec(diaPedido)?.[1];
    const chave = nomeDia ? FERIADO_NOMES.find(([re]) => re.test(nomeDia))?.[1] : undefined;
    if (d && !d.semana && !sobra && (chave || ehFeriado)) {
      return chave ? { tipo: "feriados", data: d.data, ate: d.data, nome: NOME_DATA_FESTIVA[chave] ?? nomeDia } : { tipo: "feriados", data: d.data, ate: d.data };
    }
  }
  // "tem feriado semana que vem?", "feriados dessa semana", "tem feriado na próxima semana?": os da semana. Antes
  // "tem feriado semana que vem" caía no aviso de bloquear a agenda.
  const semana = /^(?:(?:quais|qual|quantos) (?:sao )?|(?:(?:tem|vai ter|teremos|ha) (?:algum )?))?(?:(?:os|as) )?feriados?(?: nacionais?)?(?: (?:tem|temos|vai ter|vamos ter|teremos|ha|caem|cai))? (?:(?:d[oae]|em|na|nesta|nessa|esta|essa|desta|dessa) )?((?:esta |essa |proxima )?semana(?: que vem)?)$/.exec(t);
  if (semana) {
    const d = extrairData(semana[1] ?? "", hoje);
    if (d?.semana) return { tipo: "feriados", data: d.data, ate: somaDias(d.data, 6) };
  }
  const m = /^(?:(?:quais|qual|quantos) (?:sao )?|(?:(?:tem|vai ter|teremos|ha) (?:algum )?))?(?:(?:os|as) )?(?:(?:lista|calendario|datas)(?: dos?| de)? )?feriados?(?: nacionais?)?(?: (?:tem|temos|vai ter|vamos ter|teremos|ha|caem|cai))? (?:(?:d[oe]|em|neste|nesse|este|esse|deste|desse) )?(ano(?: que vem| novo)?|proximo ano|\d{4}|mes(?: que vem)?|proximo mes|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)$/.exec(t);
  if (!m) return null;
  const quando = m[1] ?? "";
  const ano = Number(hoje.slice(0, 4)), mesAtual = Number(hoje.slice(5, 7));
  const fimMes = (a: number, ms: number) => somaDias(`${ms === 12 ? a + 1 : a}-${String((ms % 12) + 1).padStart(2, "0")}-01`, -1);
  const mesIso = (a: number, ms: number) => `${a}-${String(ms).padStart(2, "0")}-01`;
  if (/^(?:ano que vem|ano novo|proximo ano)$/.test(quando)) return { tipo: "feriados", data: `${ano + 1}-01-01`, ate: `${ano + 1}-12-31` };
  if (quando === "ano") return { tipo: "feriados", data: `${ano}-01-01`, ate: `${ano}-12-31` };
  if (/^\d{4}$/.test(quando)) return { tipo: "feriados", data: `${quando}-01-01`, ate: `${quando}-12-31` };
  if (quando === "mes") return { tipo: "feriados", data: mesIso(ano, mesAtual), ate: fimMes(ano, mesAtual) };
  const proxAno = mesAtual === 12 ? ano + 1 : ano, prox = (mesAtual % 12) + 1;
  if (/^(?:mes que vem|proximo mes)$/.test(quando)) return { tipo: "feriados", data: mesIso(proxAno, prox), ate: fimMes(proxAno, prox) };
  const ms = MESES[quando] ?? mesAtual;
  // mês que já passou neste ano: o do ano que vem ("feriados de janeiro" em dezembro)
  const a = ms < mesAtual ? ano + 1 : ano;
  return { tipo: "feriados", data: mesIso(a, ms), ate: fimMes(a, ms) };
}

export function entenderComando(texto: string, hoje: string, ctx: { servicos: string[]; profissionais: string[] }): Intencao {
  // "repor a aula da Ana amanhã 8h", "quero repor a sessão do Joaquim sexta": agendar (reposição), com o cartão de
  // Confirmar de sempre. Antes mostrava a agenda daquela hora ou "não entendi".
  texto = texto.replace(/^(\s*(?:respira[,!]?\s+)?)(?:(?:quero|queria|preciso|vamos|vou)\s+)?repor\s+(?:a\s+|uma\s+)?(?:aula|sess[ãa]o|falta|atendimento)\s+(d[ao]|pr[ao]|para(?:\s+[ao])?)\s+/i, "$1marcar reposição $2 ");
  const n = norm(texto).replace(/^respira /, "");
  const feriados = entenderFeriados(n, hoje);
  if (feriados) return feriados;
  // "quem vai ser atendido amanhã?", "quem será atendida pela Juliana hoje?": a agenda (só leitura). Antes abria o
  // cartão de MARCAR PRESENÇA para um paciente chamado "quem vai ser".
  const seraAtendido = /^(?:e )?quem (?:(?:vai|vao) ser|sera|serao) atendid[oa]s?\b(.*)$/.exec(n);
  if (seraAtendido) return entenderComando(`quem vem${seraAtendido[1].replace(/\bpel[ao]\b/g, "com")}`, hoje, ctx);
  // "agenda de segunda a quarta", "quem vem de segunda a sexta?", "agenda da Carla de 04/01 a 06/01", "atendimentos
  // de hoje até sexta": a agenda do intervalo inteiro (só leitura). Antes mostrava só o primeiro dia.
  const intervalo = /^(?:(?:ver|veja|mostra|mostrar|mostre|me mostra|abrir|abre|abra|quero ver) )?(?:a |os |as )?(?:agenda|atendimentos|consultas|sessoes|aulas|quem vem|quem tem|quem tenho|quem eu tenho)((?: d[aoe] [a-z]+(?: [a-z]+)?)?) (?:de|desde) (.+?) (?:a|ate) (.+?)((?: (?:com|d[aoe]|pr[ao]) [a-z]+(?: [a-z]+)?)?)$/.exec(n);
  if (intervalo) {
    const de = extrairData(intervalo[2], hoje);
    let ate = extrairData(intervalo[3], hoje);
    // "de segunda a sexta" dito numa sexta: a sexta depois da segunda, não hoje
    if (de && ate && ate.data <= de.data && /\b(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(intervalo[3])) {
      while (ate.data <= de.data) ate = { ...ate, data: somaDias(ate.data, 7) };
    }
    const sobra = (s: string, d: NonNullable<ReturnType<typeof extrairData>>) => s.replace(d.trecho, " ").replace(/\b(?:o|a|dia)\b/g, " ").trim();
    const prof = acharNaLista(`${intervalo[1]} ${intervalo[4]}`, ctx.profissionais);
    const extras = `${intervalo[1]} ${intervalo[4]}`.trim();
    if (de && ate && !de.semana && !ate.semana && !sobra(intervalo[2], de) && !sobra(intervalo[3], ate) && ate.data > de.data
      && ate.data <= somaDias(de.data, 31) && (!extras || prof)) {
      return { tipo: "agenda", data: de.data, ate: ate.data, profissional: prof };
    }
  }
  // "relatório de faltas", "relatório de cancelamentos da semana", "relatório de aniversariantes", "relatório de
  // frequência de ontem", "relatório de pacientes inativos": as listas que já existem (só leitura). Antes abria a aba
  // Documentos de uma paciente chamada "faltas"/"cancelamentos". Sem período, faltas/cancelamentos/aniversariantes
  // mostram o mês atual. "Relatório da Ana" e "relatório de evolução da Ana" continuam abrindo os documentos dela.
  const rel = /^(?:(?:gerar|gere|gera|ver|veja|mostra|mostrar|mostre|me mostra|abrir|abre|abra|quero ver|quero|emitir|tirar|tira|puxar|puxa|me da|me de) )?(?:o |um |os )?relatorios? (?:de |dos |das |do |da )?(faltas|faltosos|presencas?|frequencia|comparecimento|cancelamentos|desmarcacoes|aniversariantes|aniversarios|inativos|pacientes inativos|pacientes sumidos|pacientes novos|novos pacientes|cadastros novos)(?: (.+))?$/.exec(n);
  if (rel) {
    const alvo = ({ faltosos: "faltas", presencas: "presenca", frequencia: "presenca", comparecimento: "presenca", desmarcacoes: "cancelamentos", aniversarios: "aniversariantes", "pacientes sumidos": "inativos" } as Record<string, string>)[rel[1]] ?? rel[1];
    let resto = (rel[2] ?? "").trim();
    if (!resto && /^(?:faltas|cancelamentos|aniversariantes)$/.test(alvo)) resto = "do mes";
    if (alvo === "presenca" && resto) {
      // presença de um dia = agenda do dia; de um período ou de um paciente = faltas (nunca o cartão de marcar presença)
      const dia = PERIODO_CITADO.test(resto) ? null : entenderComando(`presenca ${resto}`, hoje, ctx);
      return dia?.tipo === "agenda" ? dia : entenderComando(`faltas ${resto}`, hoje, ctx);
    }
    return entenderComando(`${alvo} ${resto}`.trim(), hoje, ctx);
  }
  // "lista de presença", "presenças de hoje", "presença de ontem", "chamada de hoje", "presenças da semana": a agenda
  // do dia/período, que mostra quem veio e quem faltou (só leitura). Antes "lista de presença" abria o cartão de marcar
  // presença de um paciente chamado "lista" e as outras davam "não entendi". "presença da Ana" continua como antes.
  const presenca = /^(?:(?:ver|veja|mostra|mostrar|mostre|me mostra|abrir|abre|abra|quero ver) )?(?:a |as )?(?:lista de presencas?|presencas?|chamada)(?: (.+))?$/.exec(n);
  if (presenca) {
    const resto = presenca[1];
    if (!resto) return { tipo: "agenda", data: hoje, ate: hoje, profissional: null };
    const d = extrairData(resto, hoje);
    if (d && !resto.replace(d.trecho, " ").replace(/\b(?:de|do|da|dos|das|desta|dessa|deste|desse|nesta|nessa|neste|nesse)\b/g, " ").trim()) {
      return entenderComandoBase(`agenda ${resto}`, hoje, ctx);
    }
  }
  // "presença da Ana", "presença pro Joaquim hoje", "presença da Ana ontem": marca presença, como "check-in da Ana"
  // (sempre com o cartão de Confirmar). Antes "não entendi". "Presenças da Ana" (plural) segue mostrando a frequência.
  const presencaDe = /^presenca (?:d[aoe]|pra|para|pro|na|no) ((?:paciente )?[a-z][a-z ]*)$/.exec(n)?.[1];
  if (presencaDe && !/\b(?:semana|mes|turma|grupo|pilates|fisioterapia|todos?|todo mundo|pacientes|alunos|clinica|quem|lista|chamada)\b/.test(presencaDe)) {
    const r = entenderComandoBase(`marcar presenca da ${presencaDe}`, hoje, ctx);
    if (r.tipo === "status") return r;
  }
  // "histórico de evoluções da Ana", "histórico de avaliações do Joaquim", "histórico de documentos da Ana": abre
  // a aba do paciente (só leitura). Antes buscava a paciente "historico ana" ou dava "não entendi".
  const historicoAba = /^(?:(?:ver|veja|mostr(?:a|e|ar)|abr(?:a|e|ir)) )?(?:o )?historico (?:de |das |dos )?(evolucoes|evolucao|avaliacoes|avaliacao|documentos?) d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(n);
  // "histórico de evoluções de hoje/da semana" (sem paciente): o mesmo que "evoluções de hoje/da semana"
  if (historicoAba && historicoAba[1].startsWith("evolu") && /\b(?:hoje|ontem|amanha|semana|mes)\b/.test(historicoAba[2])) {
    return entenderComandoBase(n.replace(/^.*?historico (?:de |das |dos )?/, ""), hoje, ctx);
  }
  if (historicoAba && !/\b(?:hoje|ontem|amanha|semana|mes|clinica|todos?|pacientes|quem)\b/.test(historicoAba[2])) {
    const aba = historicoAba[1].startsWith("evolu") ? "evolucoes" : historicoAba[1].startsWith("doc") ? "documentos" : "avaliacoes";
    return { tipo: "abrir_aba_paciente", aba, nome: historicoAba[2].trim() };
  }
  // "alguém mandou mensagem?", "alguém me chamou no zap?", "alguém respondeu?", "chegou mensagem de alguém?": conversas
  // esperando resposta (só leitura). Antes abria o cartão de enviar mensagem sem nome, procurava o telefone de
  // "alguem chamou" ou abria o cartão de presença do paciente "alguem".
  if (/^(?:(?:tem|teve|ha) )?alguem (?:me |nos |te )?(?:mandou|mandaram|enviou|escreveu|chamou|respondeu|falou|ligou)\b|^(?:chegou|chegaram|tem|teve|ha) (?:alguma |nova )?(?:mensage(?:m|ns)|msgs?)(?: nova)? de alguem\b/.test(n)) {
    return { tipo: "crm_esperando" };
  }
  // "tem alguém no whatsapp esperando?", "alguém esperando no zap?", "tem mensagem pra responder?", "quem eu não
  // respondi?", "tem conversa pendente?": conversas esperando resposta (só leitura). Antes procurava o TELEFONE do
  // paciente "alguem esperando" ou dava "não entendi". Sem canal nem "resposta" ("quem tá esperando?") continua sem
  // palpite, porque pode ser a sala de espera.
  const CANAL = "(?:no|pelo|na) (?:whatsapp|whats|zap|crm|caixa de entrada)";
  if (
    new RegExp(`^(?:(?:tem|ha|existe) )?(?:alguem|gente|quem)(?: (?:ta|esta|ficou))?(?: ${CANAL})? (?:me |nos )?(?:esperando|aguardando)(?: (?:resposta|retorno))?(?: ${CANAL})?(?: (?:ainda|ai|agora))?$`).test(n) &&
    /\b(?:whatsapp|whats|zap|crm|caixa de entrada|resposta|retorno)\b/.test(n)
  ) return { tipo: "crm_esperando" };
  if (
    new RegExp(`^(?:(?:tem|ha|tenho|temos) )?(?:alguma |algum )?(?:mensage(?:m|ns)|msgs?|conversas?|leads?)(?: ${CANAL})? (?:pra|para|a|por) responder(?: ${CANAL})?(?: (?:ainda|ai|agora|hoje))?$`).test(n) ||
    /^quem (?:(?:eu|a gente|nos) )?(?:ainda )?nao (?:respondi|respondemos)(?: (?:no|pelo) (?:whatsapp|whats|zap|crm))?(?: (?:ainda|hoje))?$/.test(n) ||
    new RegExp(`^(?:(?:tem|ha|tenho|temos) )?(?:alguma |algum )?(?:conversas?|mensage(?:m|ns)|msgs?) pendentes?(?: ${CANAL})?$`).test(n)
  ) return { tipo: "crm_esperando" };
  // "manda parabéns pra Ana", "deseja feliz aniversário à Ana", "dá os parabéns pro Joaquim": mensagem de aniversário
  // pronta (sempre pelo cartão de Confirmar). Antes "não entendi" ou listava os aniversariantes da semana.
  const parabens = /^(?:mand\w*|envi\w*|desej\w*|da|de|dar|fal\w*|diz|diga) (?:os |um |uma |o )?(?:parabens|feliz aniversario|felicitac\w*|mensagem de (?:parabens|aniversario)) (?:pra|para|pro|a|ao|as) (?:(?:a|o) )?(?:paciente )?([a-z]+(?: [a-z]+){0,5})$/.exec(n)?.[1];
  if (parabens && !/\b(?:todos?|todas?|eles|elas|aniversariantes|quem|hoje|amanha|semana|mes|pacientes|alunos|alunas|turma|equipe)\b/.test(parabens)) {
    const primeiro = parabens.split(" ")[0] ?? parabens;
    return { tipo: "mensagem", nome: parabens, texto: `Feliz aniversário, ${primeiro.charAt(0).toUpperCase()}${primeiro.slice(1)}! 🎉 Toda a equipe da Respirando Movimento deseja um dia lindo, com muita saúde e movimento pra você! 💙💚` };
  }
  // "tem alguém pra pagar?", "tem alguém pendente de pagamento?", "algum aluno com mensalidade em aberto?": quem não
  // pagou (antes "não entendi")
  if (/^(?:(?:tem|ha|existe) )?(?:alguem|algum (?:paciente|aluno)|alguma (?:paciente|aluna)) (?:(?:pra|para|que (?:precisa|tem que)) pagar\b|pendente\b|com (?:pagamento|mensalidade|conta|parcela)s? (?:pendentes?|em aberto|atrasad[oa]s?)\b)/.test(n)) {
    return { tipo: "fin_nao_pagou" };
  }
  // "quem está sem agendamento?", "quem não tem horário marcado?", "pacientes sem nada marcado", "quem não remarcou?":
  // pacientes parados e sem nada marcado (só leitura). Antes abria o cartão de AGENDAR um paciente "quem sem"/"quem nao".
  if (/^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:(?:pacientes?|alun[oa]s?|clientes?) )?(?:(?:que )?(?:esta|estao|ta|tao|ficou|ficaram) )?(?:sem|(?:que )?nao (?:tem|tinha|esta com|ta com)) (?:nenhum |nada )?(?:agendamentos?|horarios?(?: marcados?)?|nada (?:marcado|agendado)|sessao marcada|sessoes marcadas|retorno marcado|proxima sessao)(?: ainda)?$/.test(n)
    || /^quem (?:ainda )?nao (?:marcou|agendou|remarcou)(?: (?:de novo|ainda|horario|o retorno|retorno|a proxima(?: sessao)?))?$/.test(n)
    // "quem está sem agendar?", "quem tá sem marcar horário?", "quem não agendou mais?", "alunos sem aula marcada":
    // idem (antes abria o cartão de AGENDAR para o paciente "quem sem"/"quem nao mais"/"sem")
    || /^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:(?:pacientes?|alun[oa]s?|clientes?) )?(?:(?:que )?(?:esta|estao|ta|tao|ficou|ficaram) )?sem (?:agendar|marcar|remarcar|voltar)(?: (?:horario|sessao|aula|retorno|de novo|ha (?:muito tempo|um tempo)))?$/.test(n)
    || /^(?:quem|quais (?:pacientes|alun[oa]s)) (?:ainda )?nao (?:marcou|agendou|remarcou|marcaram|agendaram|voltou|voltaram) mais(?: nada| horario| sessao| aula)?$/.test(n)
    || /^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:pacientes?|alun[oa]s?|clientes?) sem (?:nenhuma )?aulas? (?:marcadas?|agendadas?)$/.test(n)) {
    return { tipo: "inativos", dias: 30 };
  }
  // "quem não marcou presença?", "quem falta marcar presença ontem?", "presenças pendentes": abre a agenda do dia,
  // onde se marca a presença (só leitura). Antes abria o cartão de presença/falta de um paciente "quem nao"/"quem".
  if (/^quem (?:(?:ainda )?(?:nao (?:marcou|marquei|tem|teve|esta com)|falta (?:marcar|dar)|esta sem|ta sem|ficou sem) (?:a )?presencas?|(?:eu )?nao (?:marquei|dei) (?:a )?presenca)\b|^(?:(?:tem|ha|quais|quantas) )?presencas? (?:pendentes?|(?:pra|para|a) marcar|em aberto|sem marcar)\b/.test(n)) {
    const d = extrairData(n, hoje);
    // presença é do passado: "sexta" quer dizer a sexta que já passou
    let dia = d?.data ?? hoje;
    if (dia > hoje && /\b(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(n)) dia = somaDias(dia, -7);
    return { tipo: "agenda", data: dia, ate: dia, profissional: null };
  }
  // "quem falta chegar?", "quem ainda falta vir hoje?", "falta alguém chegar?", "quantos faltam hoje?": agenda do dia
  // (só leitura). Antes abria o cartão de MARCAR FALTA para o paciente "quem chegar"/"alguem chegar"/"quantos".
  // "quem falta atender?", "quantos faltam atender hoje?", "quem ainda vem hoje?": idem (antes MARCAR FALTA do paciente
  // "quem atender" ou a ficha do paciente "quem")
  if (/^(?:quem (?:ainda )?falta(?:m)?|(?:ainda )?falta alguem|quant[oa]s(?: pacientes)? (?:ainda )?falta(?:m)?) (?:vir|chegar|atender|ser atendid[oa]s?)\b/.test(n)
    || /^quem ainda (?:vem|chega|vai vir|vai chegar)(?: (?:hoje|agora|ai))?$/.test(n)
    || /^quant[oa]s(?: pacientes)? (?:ainda )?faltam(?: (?:hoje|agora|ainda|pra hoje|para hoje))?$/.test(n)) {
    const d = extrairData(n, hoje)?.data ?? hoje;
    return { tipo: "agenda", data: d, ate: d, profissional: null, ...(d === hoje ? { proximo: true as const } : {}) };
  }
  // "quem falta agendar?", "quem ainda falta marcar horário?": pacientes parados sem nada marcado (só leitura;
  // antes abria o cartão de MARCAR FALTA do paciente "quem agendar")
  if (/^quem (?:ainda )?falta (?:agendar|marcar|remarcar)(?: (?:horario|sessao|retorno|a proxima(?: sessao)?|de novo))?$/.test(n)) {
    return { tipo: "inativos", dias: 30 };
  }
  // "quem não marcou essa semana?", "quem não agendou esse mês?", "quem ainda não remarcou?": idem (só leitura).
  // Antes abria o cartão de AGENDAR para o paciente "quem nao". "Quem não marcou presença" segue acima.
  const naoMarcou = /^quem (?:ainda )?nao (?:marcou|agendou|remarcou|voltou a marcar)(?: (?:horario|sessao|retorno|nada|a proxima(?: sessao)?|de novo))?( (?:(?:n?essa|n?esta) semana|na semana|(?:n?esse|n?este) mes|no mes|ainda))?$/.exec(n);
  if (naoMarcou) return { tipo: "inativos", dias: /semana/.test(naoMarcou[1] ?? "") ? 7 : 30 };
  // "quem falta hoje?", "falta alguém hoje?", "quem faltou alguém ontem?": lista de faltas do dia (só leitura).
  // Antes abria o cartão de MARCAR FALTA para o paciente "quem"/"alguem".
  {
    const d = extrairData(n, hoje);
    const resto = (d ? n.replace(d.trecho, " ") : n).replace(/\s+/g, " ").trim();
    if (/^(?:quem falta|(?:tem |teve )?(?:falta|faltou) alguem|alguem falta)$/.test(resto)) {
      // dia que ainda vai chegar ("quem falta amanhã?") não tem falta: mostra a agenda do dia
      if (d && !d.semana && d.data > hoje) return { tipo: "agenda", data: d.data, ate: d.data, profissional: null };
      return { tipo: "faltas", ...periodoPassado(n, hoje, d) };
    }
  }
  // "o que tenho à tarde?", "o que tem depois do almoço?", "tenho algo de manhã?", "tem paciente à noite amanhã?":
  // agenda do dia (hoje se não disser o dia) só no turno citado (só leitura; antes "não entendi")
  {
    const turno = extrairTurno(n);
    if (turno) {
      const d = extrairData(n, hoje);
      const resto = (d ? n.replace(d.trecho, " ") : n)
        .replace(/\b(?:(?:depois|apos|antes) do almoco|(?:de|da|na|pela|a|parte da|periodo da|turno da) (?:manha|tarde|noite|manhazinha|noitinha)|(?:logo |bem |mais )?ced(?:o|inho))\b/g, " ")
        .replace(/\s+/g, " ").trim();
      if (/^(?:o que (?:eu )?(?:tenho|tem|temos|ha)|(?:eu )?(?:tenho|tem|temos|ha) (?:algo|alguma coisa|alguem|algum paciente|alguma paciente|pacientes?|atendimentos?|sessoes?|aulas?))(?: (?:marcad[oa]s?|agendad[oa]s?|pra|para))?$/.test(resto)) {
        const dia = d && !d.semana ? d.data : hoje;
        return { tipo: "agenda", data: dia, ate: dia, profissional: null, turno };
      }
    }
  }
  // "primeira semana de janeiro", "como vai ser a segunda semana de fevereiro?", "agenda da última semana de
  // janeiro": agenda daquela semana do mês (1ª = dias 1–7, 2ª = 8–14, 3ª = 15–21, 4ª = 22–28, última = 7 últimos
  // dias). Mês que já passou neste ano é o do ano que vem. Antes "não entendi" ou a agenda desta semana.
  {
    const nomesMes = Object.keys(MESES).join("|");
    const m = new RegExp(`\\b(?:(?:a|na|da|pra|para) )?(primeira|1a|segunda|2a|terceira|3a|quarta|4a|ultima) semana (?:de|do mes de) (${nomesMes})\\b`).exec(n);
    const resto = m ? n.replace(m[0], " ").replace(/\s+/g, " ").trim() : "";
    if (m && m[1] && m[2] && /^(?:e )?(?:(?:a |minha |nossa )?agenda(?: d[aeo])?|como (?:vai ser|vai ficar|esta|ta|fica|anda)|o que (?:tem|temos|tenho)(?: marcado)?|quem (?:vem|tem)|(?:tem|temos|tenho) (?:alguem|pacientes?|atendimentos?|horario livre|horarios livres)|pacientes|atendimentos)?$/.test(resto)) {
      const mes = MESES[m[2]] ?? 1;
      const anoAtual = Number(hoje.slice(0, 4));
      const ano = mes < Number(hoje.slice(5, 7)) ? anoAtual + 1 : anoAtual;
      const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
      const ord = m[1] === "ultima" ? 0 : ({ primeira: 1, "1a": 1, segunda: 2, "2a": 2, terceira: 3, "3a": 3, quarta: 4, "4a": 4 } as Record<string, number>)[m[1]] ?? 1;
      const ini = ord === 0 ? ultimo - 6 : (ord - 1) * 7 + 1;
      const base = `${ano}-${String(mes).padStart(2, "0")}-`;
      return { tipo: "agenda", data: `${base}${String(ini).padStart(2, "0")}`, ate: `${base}${String(ini + 6).padStart(2, "0")}`, profissional: null };
    }
  }
  // "tem alguém amanhã?", "tem paciente hoje?", "tem gente sábado?", "tem alguém agendado amanhã?", "tem atendimento
  // dia 2?": agenda do dia (só leitura). Antes "não entendi" ou o cartão de AGENDAR o paciente "alguem". Sem dia só
  // "tem paciente/atendimento hoje?" — "tem alguém?" sozinho pode ser a sala de espera e fica sem palpite.
  {
    const d = extrairData(n, hoje);
    const resto = (d ? n.replace(d.trecho, " ") : n).replace(/\s+/g, " ").trim();
    if (d && /^(?:e )?(?:eu )?(?:tem|temos|tenho|ha|vai ter|vem) (?:alguem|algum paciente|alguma paciente|pacientes?|gente|atendimentos?|sessoes?|aulas?|consultas?)(?: (?:marcad|agendad)[oa]s?)?(?: (?:pra|para|no|na|n[ao] dia|dia))?$/.test(resto)) {
      if (d.semana) return entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx);
      return { tipo: "agenda", data: d.data, ate: d.data, profissional: acharNaLista(n, ctx.profissionais) };
    }
    // "tem alguém agendado agora?", "alguém marcado agora?", "tem algum paciente marcado amanhã às 10h?", "tem alguém
    // agendado com a Ana amanhã?", "agendado amanhã?": pergunta sobre a agenda (só leitura). Antes abria o cartão de
    // AGENDAR um paciente chamado "alguem agora"/"algum". Exige "marcado/agendado" para não pegar "tem alguém?" solto.
    const h = extrairHora(n);
    const semHora = (h ? resto.replace(h.trecho, " ") : resto).replace(/\s+/g, " ").trim();
    const prof = acharNaLista(n, ctx.profissionais);
    const semProf = prof ? semHora.replace(new RegExp(`\\b(?:com |d[ao] |pr[ao] )?(?:(?:a|o|dr|dra) )?${norm(prof)}\\b`), " ").replace(/\s+/g, " ").trim() : semHora;
    const agora = /(?:^| )(?:agora|nesse momento|neste momento|agorinha)(?: |$)/.test(semProf);
    const base = semProf.replace(/(?:^| )(?:agora|nesse momento|neste momento|agorinha)(?= |$)/, " ").replace(/\s+/g, " ").trim().replace(/ (?:as|a|pra|para|no|na)$/, "");
    if ((d || h || agora) && /^(?:e )?(?:(?:eu )?(?:tem|temos|tenho|ha|vai ter) )?(?:(?:alguem|algum paciente|alguma paciente|algum aluno|alguma aluna|pacientes?|gente|ninguem) )?(?:marcad|agendad)[oa]s?$/.test(base)) {
      if (d?.semana) return entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx);
      const dia = d?.data ?? hoje;
      if (h) return { tipo: "agenda", data: dia, ate: dia, profissional: prof, hora: h.hora };
      return { tipo: "agenda", data: dia, ate: dia, profissional: prof, ...(agora && dia === hoje ? { proximo: true as const } : {}) };
    }
  }
  // "aulas de pilates amanhã", "pilates amanhã", "sessões de fisioterapia hoje", "turma de pilates de segunda": agenda
  // do dia só com aquele serviço (só leitura). Antes "não entendi". Precisa do dia; o serviço tem de ser um da clínica ou pilates/fisio/rpg.
  {
    const d = extrairData(n, hoje);
    // (espaços juntados antes de tirar o "pra" do fim: "tem avaliação pra sexta" deixava "pra" sobrando)
    const resto = (d ? n.replace(d.trecho, " ") : n).replace(/\s+/g, " ").trim().replace(/ (?:de|do|da|no|na|pra|para)$/, "");
    // "quem tem pilates hoje?", "quem faz fisioterapia amanhã?", "agenda de pilates da semana": também (antes a agenda
    // inteira, sem o filtro do serviço)
    // "lista os pilates de amanhã", "me mostra as fisioterapias de hoje", "quais as avaliações da semana?": idem, com o
    // verbo de listar na frente (antes "não entendi" ou abria a ficha de um paciente chamado "pilates")
    const m = /^((?:(?:me )?(?:lista|listar|liste|mostra|mostrar|mostre|ver|veja|quero ver|quais(?: sao)?) (?:as |os |a |o )?)?(?:(?:e )?(?:as |os |a |o )?(?:aulas?|sessoes?|atendimentos?|consultas?|turmas?|alunos?|alunas?|pacientes?|quem (?:tem|faz|vem (?:pr[ao]|para|pra)|vai (?:pr[ao]|para|pra|fazer))|(?:a )?agenda|tem|temos|vai ter) (?:de |do |da |no |na )?)?)([a-z ]{3,30})$/.exec(resto);
    const serv = m?.[2]?.trim().replace(/\s+(?:de|do|da|no|na)$/, "");
    // "avaliações da semana", "reavaliações de amanhã", "quem tem avaliação hoje?": agenda só com o serviço de
    // avaliação/reavaliação da clínica ("Avaliação fisioterapêutica", "Reavaliação"). Antes "não entendi".
    // "tem avaliação amanhã?", "vai ter reavaliação hoje?": idem
    const temAvaliacao = /^(?:e )?(?:tem|temos|vai ter|ha) (?:alguma |uma )?(re)?avaliac(oes|ao)(?: (?:marcad|agendad)[oa]s?)?$/.exec(resto);
    const avaliacao = temAvaliacao ?? (serv ? /^(re)?avaliac(oes|ao)$/.exec(serv) : null);
    if (d && avaliacao && (temAvaliacao || m?.[1] || avaliacao[2] === "oes")) {
      const prefixo = avaliacao[1] ? "reavaliac" : "avaliac";
      const servico = ctx.servicos.find((s) => norm(s).startsWith(prefixo));
      if (servico) {
        const base: Intencao = d.semana ? entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx) : { tipo: "agenda", data: d.data, ate: d.data, profissional: null };
        if (base.tipo === "agenda") return { ...base, servico };
      }
    }
    // "avaliação de hoje" sozinho é ambíguo (formulário de avaliação) e continua sem palpite
    if (d && serv && (m?.[1] || !/^avaliac/.test(serv)) && (/^(?:pilates|fisio|fisioterapia|rpg|reabilitacao)$/.test(serv) || ctx.servicos.some((s) => norm(s) === serv) || servicoPorPalavra(serv, ctx.servicos))) {
      // serviço cadastrado ("Pilates", "Fisioterapia" para "fisio"): a lista mostra só ele. "vestibular amanhã",
      // "acupunturas da semana": pelo plural ou pela palavra própria do nome (antes "não entendi")
      const servico = ctx.servicos.find((s) => norm(s) === serv) ?? ctx.servicos.find((s) => norm(s).startsWith(serv)) ?? servicoPorPalavra(serv, ctx.servicos);
      const base: Intencao = d.semana ? entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx) : { tipo: "agenda", data: d.data, ate: d.data, profissional: null };
      return base.tipo === "agenda" && servico ? { ...base, servico } : base;
    }
  }
  // "quantas avaliações essa semana?", "quantas reavaliações amanhã?", "quantas aulas de pilates amanhã?": a agenda do
  // período só com aquele serviço (que traz o total). Antes "não entendi" (avaliação) ou a agenda inteira (pilates).
  {
    const d = extrairData(n, hoje);
    const resto = (d ? n.replace(d.trecho, " ") : n).replace(/\s+/g, " ").trim().replace(/ (?:de|do|da|no|na|pra|para)$/, "");
    const q = /^(?:e )?quant[oa]s (?:(?:aulas?|sessoes?|atendimentos?|consultas?|turmas?|alunos?|alunas?|pacientes?) (?:de |do |da )?)?((?:re)?avaliac(?:oes|ao)|pilates|fisio|fisioterapia|rpg|[a-z]{3,20})(?: (?:tem|temos|tenho|teve|tivemos|vai ter|vao ter|ha|(?:marcad|agendad)[oa]s?))?$/.exec(resto);
    if (d && q) {
      const serv = q[1] ?? "";
      const prefixo = /^reavaliac/.test(serv) ? "reavaliac" : /^avaliac/.test(serv) ? "avaliac" : serv;
      // "quantas acupunturas essa semana?", "quantos vestibular amanhã?": plural/palavra própria (antes "não entendi")
      const porPalavra = servicoPorPalavra(serv, ctx.servicos);
      const servico = ctx.servicos.find((s) => norm(s) === serv) ?? ctx.servicos.find((s) => norm(s).startsWith(prefixo)) ?? porPalavra;
      if (servico && (/^(?:(?:re)?avaliac|pilates|fisio|rpg)/.test(serv) || norm(servico) === serv || servico === porPalavra)) {
        const base: Intencao = d.semana ? entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx) : { tipo: "agenda", data: d.data, ate: d.data, profissional: null };
        if (base.tipo === "agenda") return { ...base, servico };
      }
    }
  }
  // "horário de pico", "qual o horário mais cheio?", "dia mais movimentado da semana", "horário de pico do mês": a agenda
  // do período com o resumo de qual dia da semana e qual horário têm mais atendimentos (só leitura). Antes abria a
  // ficha do paciente "pico"/"mais cheio" ou "não entendi". Sem período: os últimos 30 dias.
  {
    const d = extrairData(n, hoje);
    let resto = (d ? n.replace(d.trecho, " ") : n).replace(/\s+/g, " ").trim();
    const mes = /(?: (?:d[oe]|dess?e|dest?e|nesse|neste|n[oe]|este|esse))? mes$/.exec(resto);
    if (mes) resto = resto.slice(0, mes.index).trim();
    const profPico = acharNaLista(n, ctx.profissionais);
    if (profPico) { const pn = norm(profPico).split(" ")[0]; resto = resto.replace(new RegExp(` (?:d[aeo]|com|pr[ao]|para) ${pn}(?: [a-z]+)?$`), ""); }
    resto = resto.replace(/ (?:d[aeo]|na|no|nessa|nesta|nesse|neste) (?:agenda|clinica)$/, "").replace(/ (?:d[aeo]|na|no|nessa|nesta|essa|esta)$/, "");
    // "qual dia é mais cheio?", "que dia da semana tem mais gente?", "qual horário costuma ser mais movimentado?"
    // também (antes buscava a paciente "mais cheio" ou "não entendi")
    if (/^(?:e )?(?:(?:qual|quais|que) (?:e |sao |foi |foram )?)?(?:o |a |os |as )?(?:horarios?|dias?(?: d[ae] semana)?|turnos?|periodos?) (?:(?:e|sao|fica|ficam|costuma ser|costumam ser|esta|ta) )?(?:de pico|de maior movimento|de mais movimento|(?:com|que tem|tem) mais (?:atendimentos|pacientes|gente|movimento|agendamentos)|mais (?:cheio|movimentado|lotado|procurado|concorrido|ocupado|agitado)s?)$/.test(resto)) {
      const prof = profPico;
      if (d?.semana) {
        const base = entenderComandoBase(`agenda ${d.trecho}`, hoje, ctx);
        if (base.tipo === "agenda") return { ...base, profissional: prof, pico: true };
      }
      if (d && !mes) return { tipo: "agenda", data: d.data, ate: d.data, profissional: prof, pico: true };
      if (mes) return { tipo: "agenda", data: `${hoje.slice(0, 8)}01`, ate: hoje, profissional: prof, pico: true };
      return { tipo: "agenda", data: somaDias(hoje, -29), ate: hoje, profissional: prof, pico: true };
    }
  }
  // "quantos atendimentos fiz este mês?", "quantas sessões eu tive hoje?", "quantas aulas demos na semana?": a agenda
  // do período (que traz o total). Antes procurava um paciente chamado "fiz"/"tive".
  const quantosFiz = /^(quant[oa]s (?:atendimentos|sessoes|consultas|aulas|pacientes)) (?:(?:eu|nos|a gente|voce) )?(?:fiz|fizemos|fez|tive|tivemos|teve|atendi|atendemos|atendeu|dei|demos|deu)\b(.*)$/.exec(n);
  // "quem é o seguinte?", "quem vem a seguir?", "quem vem depois?": próximo da agenda de hoje (antes abria a ficha do
  // paciente "seguinte")
  // "quem tá chegando?", "quem está vindo agora?", "quem tá pra chegar?": idem (antes "não entendi")
  if (/^(?:e )?quem (?:e|vem|entra|chega|eu atendo|atendo) (?:o seguinte|a seguinte|a seguir|em seguida|depois|logo depois|na sequencia)$/.test(n)
    || /^(?:e )?quem (?:ta|esta|vai estar) (?:chegando|vindo|pra chegar|para chegar)(?: (?:agora|ai|ja))?$/.test(n)
    // "quem é a próxima paciente?", "qual a próxima?", "qual o próximo atendimento de hoje?" (antes "não entendi")
    || /^(?:e )?(?:quem|qual) (?:e |sera |vai ser )?(?:o |a )?proxim[oa](?: (?:paciente|cliente|aluno|aluna|pessoa|sessao|atendimento|consulta|aula|horario|da agenda|da fila))?(?: (?:de hoje|hoje|agora|ai))?$/.test(n)) {
    return { tipo: "agenda", data: hoje, ate: hoje, profissional: acharNaLista(n, ctx.profissionais), proximo: true };
  }
  // "qual o próximo horário da Juliana?", "próximo atendimento da Carla", "que horas é a próxima sessão com a Juliana?":
  // quando o nome é de uma profissional, é o próximo da agenda dela hoje (antes procurava a paciente "Juliana").
  const proxProf = /^(?:e )?(?:(?:qual|quando|que horas) (?:e |sera |vai ser )?)?(?:o |a )?proxim[oa] (?:horario|atendimento|sessao|consulta|aula|paciente|cliente) (?:d[aeo]|com(?: [oa])?) (.+?)(?: (?:de hoje|hoje|agora))?$/.exec(n);
  const profProx = proxProf && !/\b(?:livre|vag[oa]|disponivel)\b/.test(n) ? acharNaLista(proxProf[1] ?? "", ctx.profissionais) : null;
  if (profProx) return { tipo: "agenda", data: hoje, ate: hoje, profissional: profProx, proximo: true };
  const r = entenderComandoBase(quantosFiz ? `${quantosFiz[1]}${quantosFiz[2]}` : texto, hoje, ctx);
  // "tenho vaga amanhã às 15h?", "tem horário livre sexta às 9h?": horários livres com a hora pedida, para a resposta
  // dizer se aquele horário está livre (antes ignorava a hora e listava o dia todo). Só com marcador claro de hora.
  if (r.tipo === "livres") {
    const h = extrairHora(norm(texto));
    if (h && /:|\dh\b|\bh\b|hora|manha|tarde|noite|meia|^as /.test(h.trecho)) return { ...r, hora: h.hora };
  }
  // turno só filtra a agenda quando não há hora exata ("agenda de amanhã à tarde" mostra só a tarde)
  if ((r.tipo === "agenda" && !r.hora) || r.tipo === "livres") {
    const turno = extrairTurno(norm(texto));
    if (turno) return { ...r, turno };
  }
  // "quem é o próximo?", "qual o próximo paciente?", "quem tenho agora?", "quem falta atender?": hoje, a resposta
  // destaca quem está agora e quem vem a seguir antes da lista do dia
  if (r.tipo === "agenda" && r.data === hoje && r.ate === hoje && !r.hora && !r.turno
    && (/\bproxim[oa]\b(?! (?:mes|semana|ano|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b)|\bagora\b|\bseguinte\b|\ba seguir\b|\bdepois\b(?! d[oa]\b)|\bfalta(?:m)? (?:vir|chegar|atender)\b|\bainda (?:vem|chega|falta)\b|\bquant[oa]s(?: pacientes)? (?:ainda )?faltam\b/.test(n))
    && !/\b(?:livre|vag[oa]|disponivel|vaga)\b/.test(n)) {
    return { ...r, proximo: true };
  }
  return r;
}

function entenderComandoBase(texto: string, hoje: string, ctx: { servicos: string[]; profissionais: string[] }): Intencao {
  // "cliente" é sinônimo de paciente na clínica ("próximo cliente", "clientes de amanhã")
  // "alunos/alunas" (Pilates) também: "alunos de amanhã" mostra a agenda. "Pacientes com sessão hoje" = agendados hoje.
  // "quantas pessoas vêm amanhã?", "quantas pessoas tem hoje?": o mesmo que "quantos pacientes…" (antes procurava o paciente "quantas pessoas")
  // "quantos hoje?", "tenho quantos amanhã?", "são quantos na sexta?", "quantos tem essa semana?": também (antes "não entendi")
  const t = quemFez(norm(texto).replace(/^(?:respira )?quant[oa]s pessoas\b/, "quantos pacientes")
    .replace(/^(?:respira )?(?:(?:eu |a gente |nos )?(?:tenho|temos|tem|sao|vou ter|vamos ter|teremos|vai ter|vem|vao vir) )?quant[oa]s(?: (?:tem|tenho|temos|sao|vem|vao vir|vou ter|vamos ter|teremos|vai ter|marcad[oa]s|agendad[oa]s))?(?: (?:pra|para))? ((?:hoje|amanha|depois de amanha|(?:n?essa|n?esta|na) semana|(?:na )?semana que vem|(?:na |no |nessa |nesse |nesta |neste )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:[ -]feira)?)(?: (?:de manha|a tarde|a noite))?)$/, "quantos pacientes $1").replace(/\bclientes\b/g, "pacientes").replace(/\bcliente\b/g, "paciente")
    .replace(/\balun[oa]s\b/g, "pacientes")
    // "abre o calendário", "calendário de amanhã", "o que tem no calendário hoje?": o mesmo que a agenda (antes
    // procurava um paciente chamado "calendario" ou dava "não entendi")
    .replace(/\bo calendario\b/g, "a agenda").replace(/\b(d|n)o calendario\b/g, "$1a agenda").replace(/\bcalendario\b/g, "agenda")
    // "nova aluna Júlia sexta 9h", "aluno novo Pedro amanhã": o mesmo que paciente novo (antes "não entendi")
    .replace(/\b(novo|nova) alun[oa]\b/g, "$1 paciente").replace(/\balun[oa] (novo|nova)\b/g, "paciente $1")
    .replace(/\bpacientes com (?:sessao|sessoes|atendimento|atendimentos|consulta|consultas|horario|horarios|aula|aulas)\b/g, "pacientes agendados")
    // "tira a Ana da agenda amanhã", "remover o Joaquim da agenda", "exclui o horário da Ana", "apaga o agendamento do
    // Joaquim": é desmarcar (passa pelo cartão de Confirmar). Antes mostrava a agenda do dia ou buscava "exclui ana".
    .replace(/^(?:tir|remov|retir)(?:a|e|ar|er) (?:a |o )?(?:paciente )?([a-z][a-z ]*?) d[oa] (?:agenda|horario)\b/, "desmarcar $1")
    // "tira a Ana de sexta", "retira o Joaquim de amanhã", "remove a Ana na segunda às 9": desmarcar aquele dia (cartão
    // de Confirmar; antes "não entendi"). Só com o dia logo depois do nome e sem "pra/para/e coloca…" (isso é remarcar).
    .replace(/^(?!.*\b(?:pra|para|e (?:coloca|poe|bota|passa|muda|marca|agenda))\b)(?:tir|remov|retir)(?:a|e|ar|er) (?!(?:(?:a|o|as|os) )?(?:falta|presenca|lembrete|mensagem|bloqueio|folga|ferias|horario|agendamento|consulta|sessao|aula|atendimento|foto|duvida)s?\b)(?:a |o )?(?:paciente )?([a-z][a-z ]*?) (?:de |d[oa] |n[oa] )?((?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia \d).*)$/, "desmarcar $1 $2")
    .replace(/^(?:exclu(?:i|a|ir)|apag(?:a|ue|ar)|remov(?:e|a|er)|tir(?:a|e|ar)) (?:o |a )?(?:horario|agendamento|consulta|sessao|aula|atendimento) d[aoe] (?:paciente )?/, "desmarcar ")
    // "a Ana deu bolo", "o Joaquim furou", "Ana ausente hoje": é falta (cartão de Confirmar). Antes "não entendi".
    // Perguntas ("quem está ausente?") não são reescritas.
    .replace(/^quem (?:esta|ta|ficou|estava|estavam|estao) ausentes?\b/, "quem faltou")
    .replace(/^(?!(?:quem|quais|quant\w*)\b)(.*?)\b(?:deu (?:o |um )?bolo|ausente|furou(?: a (?:sessao|aula|consulta))?)\b/, "$1faltou")
    // "a Ana não apareceu", "o Joaquim não apareceu hoje": falta daquele paciente (cartão de Confirmar; com "?" é só
    // leitura). Antes abria a lista de pacientes inativos. "Não apareceu mais/há um mês" continua nos inativos.
    .replace(/^(?!(?:quem|quais|quant\w*|ninguem|alguem|pacientes?|tem|ha)\b)((?:a |o )?(?:paciente )?[a-z][a-z ]*?) (?:ja )?nao apareceu\b(?! (?:mais|ha|faz|desde|nunca)\b)/, "$1 nao veio")
    // "quem não apareceu hoje?", "quem não apareceu ontem/essa semana?": lista de faltas (só leitura; antes abria os
    // inativos). Sem período ("quem não apareceu?") continua nos inativos.
    .replace(/^quem (?:ja )?nao apareceu(?= (?:hoje|ontem|anteontem|(?:n?essa|n?esta|na) semana|semana passada|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b)/, "quem nao veio")
    // "Ana tá aqui", "a Ana acabou de chegar", "a Ana chegou agora", "Ana está na recepção/esperando": presença
    // (cartão de Confirmar; com "?" é só leitura). Antes "não entendi" ou procurava a paciente "ana agora".
    .replace(/^(?!(?:quem|quais|quant\w*|ninguem|alguem|pacientes?|tem|ha|eu|voce)\b)((?:a |o )?(?:paciente )?[a-z][a-z ]*?) (?:ja )?(?:acabou de chegar|chegou (?:agora(?: mesmo)?|agorinha)|(?:esta|ta) (?:aqui|na recepcao|esperando|aguardando|na sala de espera))(?: (?:hoje|ja))?$/, "$1 chegou")
    // "a Ana desistiu", "o Joaquim desistiu da sessão de amanhã": é desmarcar (cartão de Confirmar; antes "não entendi").
    // "desistiu do tratamento/pacote/pilates" não é reescrito (não é só um horário).
    .replace(/^(?!(?:quem|quais|quant\w*)\b|(?:o |a )?lead\b)(.*?)\bdesistiu(?! d[aoe] (?:tratamento|pacote|plano|pilates|fisioterapia|rpg|clinica|mensalidade|contrato)\b)(?: d[aoe] (?:sessao|aula|consulta|horario|atendimento|agendamento))?\b/, "$1cancelou")
    // "troca a Ana das 10 pras 11", "muda o Joaquim das 9h para as 10:30": remarcar para a nova hora (cartão de
    // Confirmar). Antes "não entendi" ("pras" não era reconhecido como "para").
    .replace(/^(?:troc|mud|pass)(?:a|e|ar) (?:a |o )?(?:paciente )?([a-z][a-z ]*?) (?:das|de|do horario das) \d{1,2}(?:h\d{0,2}|:\d{2})? ?(?:horas? )?(?:pras|para as|pra|para) (\d{1,2})(?:h(\d{2})?|:(\d{2}))?(?: ?horas?)?\b/,
      (_m: string, nome: string, h: string, m1?: string, m2?: string) => `remarcar ${nome} para ${h}:${m1 || m2 || "00"}`)
    // "quem atende hoje?", "quem trabalha amanhã?": a agenda do dia (antes "não entendi")
    // "quais profissionais atendem amanhã?", "qual fisioterapeuta trabalha sexta?": idem (antes "não entendi")
    // Só com dia depois ("qual profissional atende a Ana?" segue sem palpite).
    .replace(/^quem (?:atende|trabalha|(?:esta|ta) atendendo|vai atender)\b(?! agora\b)/, "agenda")
    .replace(/^(?:quais|qual) (?:(?:sao|e) )?(?:os |as |o |a )?(?:profissionais|profissional|fisioterapeutas?|fisios?|instrutor(?:a|es|as)?|terapeutas?)(?: que)? (?:atende|atendem|trabalha|trabalham|(?:esta|ta|estao|tao) atendendo|vai atender|vao atender)(?= (?:hoje|amanha|depois|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia|essa|esta|nesta|nessa|semana|proxim\w*|\d)\b|$)/, "agenda")
    // "bota a Ana amanhã às 15h", "coloca o Joaquim sexta 9h", "põe a Ana segunda 10h": é agendar (com Confirmar).
    // Só com hora no texto e sem falta/presença/lembrete/mensagem (esses seguem como antes).
    // "coloca a Ana às 10 amanhã", "põe a Ana amanhã às 10", "inclui a Ana sexta às 9": hora escrita só com "às"
    // também vale (antes "não entendi"). "coloca a Ana sexta", "põe o Joaquim amanhã de manhã": com dia e sem hora
    // também vira agendar, como "marca a Ana amanhã" (o cartão de Confirmar pede a hora).
    // "adiciona a Ana na agenda amanhã 9h": idem, só com "na agenda" logo após o nome (antes mostrava a agenda do dia)
    .replace(/^(?:(?:bot|coloc)(?:a|e|ar)|poe|ponha|inclu(?:i|a|ir)|adicion(?:a|e|ar)(?= (?:a |o )?(?:paciente )?[a-z]+(?: [a-z]+){0,3} na agenda\b)) /, (m: string, _i: number, str: string) =>
      (/\b\d{1,2}(?:h\d{0,2}|:\d{2}| ?horas?)\b/.test(str) || /\bas \d{1,2}\b(?! (?:pacientes|sessoes|aulas|vezes|semanas|dias|reais)\b)/.test(str)
        || /\b(?:hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(str)) &&
      !/\b(?:ficha|prontuario|nota|observacao|evolucao|espera)\b/.test(str) && !/\b(?:falta|presenca|lembretes?|mensagens?|msg|etapa|lead|crm)\b/.test(str) ? "agendar " : m));
  // "agendamentos online", "agendamentos pendentes", "marcações pelo site", "tem agendamento online?": pedidos de
  // agendamento online aguardando aprovação (antes abria o cartão de AGENDAR um paciente chamado "online pendentes")
  // "a Ana vai se atrasar", "o Joaquim avisou que vai atrasar 15 minutos", "a Ana tá atrasada": mostra o próximo
  // horário do paciente (antes "não entendi"). Não grava nada. Perguntas e pagamentos atrasados não entram.
  // "Como foi o ano?", "Balanço de 2026", "Retrospectiva do ano", "Quantos atendimentos fiz esse ano?", "Atendimentos
  // do ano passado": a agenda do ano inteiro com os totais (antes "não entendi", resumo só de hoje ou paciente "ano")
  if (/^(?:e )?(?:como (?:foi|foram|esta|ta|anda|andou|fechou) (?:o |esse |este )?(?:ano(?: (?:de )?20\d\d| passado)?|20\d\d)|(?:o |um |a )?(?:balanco|fechamento|relatorio|panorama|resumo|retrospectiva)(?: geral)? (?:(?:d[aoe]|n[ao]|deste|desse) )?(?:(?:esse|este) )?(?:ano(?: (?:de )?20\d\d| passado| anterior)?|20\d\d)|(?:quant[oa]s|total de|numero de) (?:atendimentos|sessoes|consultas|aulas|agendamentos|pacientes)(?: (?:a gente |nos )?(?:fizemos|tivemos|fez|teve|foram|houve|realizad[oa]s))?(?: (?:da |na )?clinica)? (?:n[oa]|d[oa]|neste|nesse|deste|desse|este|esse|em) (?:ano(?: passado| anterior)?|20\d\d)|(?:os )?atendimentos (?:d[oa]|deste|desse|neste|nesse|em|de) (?:ano(?: passado| anterior)?|20\d\d))$/.test(t)) {
    const ano = anoCitado(t, hoje);
    if (ano) return { tipo: "agenda", data: ano.data, ate: ano.ate, profissional: null };
  }
  const atraso = /^(?!(?:o que|que|quem|alguem|algum|alguma|tem|ha|quais|quant\w*|pagamentos?|mensalidades?|parcelas?|boletos?|contas?|pacotes?|planos?)\b)(?:o |a )?(?:paciente )?([a-z]+(?: [a-z]+)?) (?:(?:avisou|disse|falou|mandou)(?: que)? )?(?:vai (?:se )?atrasar|vai chegar atrasad[oa]|(?:ta|esta) atrasad[oa]|(?:se )?atrasou|vai atrasar)\b/.exec(t);
  if (atraso && !/\b(?:avisou|disse|falou|mandou)$/.test(atraso[1])) return { tipo: "consultar_paciente", nome: atraso[1] };
  const semPrefixo = t.replace(/^(?:respira )?(?:por favor )?(?:(?:voce )?pode |quero )?(?:ver |mostr(?:a|e|ar) |abr(?:a|e|ir) )?(?:os |as )?/, "");
  // "passa o lead Ana para agendado", "marca o lead Ana como perdido", "põe o lead Joaquim em avaliação": com a palavra
  // "lead" é sempre mudar a etapa no CRM (com Confirmar). Antes "passa" virava REMARCAR a Ana e "marca ... como perdido"
  // abria o cartão de AGENDAR o paciente "ana perdido".
  // "mudar o status do lead João para agendado", "trocar a etapa da lead Ana pra perdido": idem (antes abria o cartão de
  // AGENDAR o paciente "mudar status joao").
  const leadEtapa = /^(?:(?:pass(?:ar|e|a)|marc(?:ar|e|a)|mov(?:er|e|a)|mud(?:ar|e|a)|troc(?:ar|a)|troque|alter(?:ar|a|e)|atualiz(?:ar|a|e)|lev(?:ar|e|a)|coloc(?:ar|a)|coloque|bot(?:ar|a|e)|p(?:or|oe|onha)|joga|jogue|jogar) )?(?:(?:o |a )?(?:status|etapa|situacao|fase|coluna) d[oa] )?(?:o |a )?lead (?:d[oa] )?([a-z][a-z ]*?) (?:para|pra|como|em|na etapa|na coluna) (?:a |o |etapa |coluna )?([a-z][a-z ]*)$/.exec(semPrefixo);
  if (leadEtapa && !extrairHora(t) && !/\b(?:hoje|amanha|ontem|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(leadEtapa[2])) {
    const nomeLead = limparNome(leadEtapa[1], []);
    if (nomeLead) return { tipo: "mover_lead", nome: nomeLead, etapa: leadEtapa[2].trim() };
  }
  // "passa a Maria para a etapa agendado", "muda a Maria para convertido no funil", "coloca a Maria em agendado no CRM":
  // sem a palavra "lead", mas com "etapa"/"coluna" ou terminando em "no CRM"/"no funil", também é mudar a etapa (com
  // Confirmar). Antes viravam REMARCAR a Maria, "não entendi" ou o cartão de AGENDAR "coloca maria crm".
  const etapaSemLead = /^(?:pass(?:ar|e|a)|mov(?:er|e|a)|mud(?:ar|e|a)|lev(?:ar|e|a)|coloc(?:ar|a)|coloque|bot(?:ar|a|e)|p(?:or|oe|onha)|joga|jogue|jogar) (?:o |a )?(?:paciente |contato )?(?:d[oa] )?([a-z][a-z ]*?) (?:para|pra|em|na|como) (?:a |o )?(?:(etapa|coluna) )?([a-z][a-z ]*?)( (?:no|do|na) (?:crm|funil|kanban))?$/.exec(semPrefixo);
  if (etapaSemLead && (etapaSemLead[2] || etapaSemLead[4]) && !extrairHora(t) && !extrairData(t, hoje)) {
    const nomeLead = limparNome(etapaSemLead[1], []);
    if (nomeLead && etapaSemLead[3]) return { tipo: "mover_lead", nome: nomeLead, etapa: etapaSemLead[3].trim() };
  }
  // "o lead Maria fechou", "lead Joaquim fechou o pacote", "a lead Ana virou paciente", "a Maria virou paciente",
  // "o lead Pedro desistiu": contar o desfecho do lead é mudar a etapa no CRM (cartão de Confirmar; perdido pede o motivo
  // no CRM). Antes respondia "não entendi".
  const desfecho = /^(?:o |a )?(lead )?(?:d[oa] )?([a-z]+(?: [a-z]+)?) (fechou|converteu|matriculou|se matriculou|virou (?:paciente|alun[oa])|desistiu|nao quis|nao vai fechar)(?: (?:o |um |a )?(?:pacote|plano|pilates|fisio\w*|tratamento)(?: d[eo] [a-z]+)?)?$/.exec(semPrefixo);
  if (desfecho && (desfecho[1] || /^virou/.test(desfecho[3])) && !/^(?:quem|que|qual|quantos?|algum|alguem|ninguem|nenhum)\b/.test(desfecho[2])) {
    const nomeLead = limparNome(desfecho[2], []);
    if (nomeLead) return { tipo: "mover_lead", nome: nomeLead, etapa: /^(?:desist|nao)/.test(desfecho[3]) ? "perdido" : "fechou" };
  }
  if (/^(?:(?:tem|temos|ha|chegou|chegaram|algum|alguma) )?(?:(?:novos?|novas?) )?(?:agendamentos?|marcac\w*|solicitac\w*|reservas?)\b/.test(semPrefixo)
    && /\b(?:online|site|internet|pendentes?|aguardando|esperando aprovacao)\b/.test(semPrefixo)
    && !/\b(?:agend(?:ar|e|a)|marc(?:ar|e|a)|aprov(?:ar|e|a))\b/.test(semPrefixo)) {
    return { tipo: "pedidos" };
  }
  // "Ana pagou?", "a Ana já pagou?", "pagamentos da Ana", "financeiro do Joaquim": abre a aba Financeiro do
  // paciente (só leitura; antes não entendia). "Quem pagou hoje?", "Ana não pagou" e "pagamento da Ana 200" seguem como antes.
  // "quanto a Ana deve?", "a Ana está devendo?", "quanto falta o Joaquim pagar?", "pendências financeiras da Ana", "pacote da Ana",
  // "qual a mensalidade do Joaquim?": também a aba Financeiro DESSE paciente (antes "quanto a Ana deve" listava todos
  // que não pagaram, e "pacote/mensalidade da Ana" dava "não entendi"). "Quem está devendo?" continua listando todos.
  // "quando acaba o pacote da Ana?", "quando vence a mensalidade do Joaquim?", "pacote da Ana acaba quando?":
  // aba Financeiro da paciente (antes procurava um paciente chamado "acaba ana" / "ana acaba").
  // "quando vence a mensalidade do pilates?" (sem paciente): abre a aba Mensalidades.
  const vencePacote = /^quando (?:acaba|termina|vence|expira|renova|finaliza|vai acabar|vai vencer) (?:o |a )?(?:pacote|mensalidade|plano|contrato)(?: de (?:sessoes|aulas|pilates|fisioterapia))? d[aoe]s? (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1]
    ?? /^(?:o |a )?(?:pacote|mensalidade|plano|contrato) d[aoe] (?:paciente )?([a-z][a-z ]*?) (?:acaba|termina|vence|expira|renova|finaliza|vai acabar|vai vencer)(?: quando| em que dia| que dia)?$/.exec(semPrefixo)?.[1]
    // "o pacote da Ana acabou?", "a mensalidade do Joaquim já venceu?", "o plano da Ana terminou?": também a aba
    // Financeiro da paciente (antes procurava a paciente "ana acabou")
    ?? /^(?:o |a )?(?:pacote|mensalidade|plano|contrato) d[aoe] (?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:acabou|terminou|venceu|expirou|finalizou|esta vencid[oa]|ta vencid[oa]|esta acabando|ta acabando|esta no fim|ta no fim)$/.exec(semPrefixo)?.[1];
  if (vencePacote && (/\b(?:pilates|fisioterapia|rpg|clinica|todos?|pacientes|alunos|alunas|mes|semana)\b/.test(vencePacote) || acharNaLista(vencePacote, ctx.servicos))) {
    return { tipo: "navegar", pagina: "mensalidades" };
  }
  // "a Ana pagou a mensalidade?", "o Joaquim já pagou o pacote?", "a Ana já pagou esse mês?", "a Ana pagou a sessão
  // de hoje?", "a Ana está em dia (com a mensalidade)?": também a aba Financeiro da paciente (antes "não entendi").
  const finPaciente = vencePacote ??
    // "quanto a Ana já pagou?", "quanto o Joaquim pagou até agora?": aba Financeiro (antes procurava "quanto ana")
    /^quanto (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:pagou|gastou|investiu)(?: (?:ate agora|ate hoje|no total|ao todo))?$/.exec(semPrefixo)?.[1] ??
    /^(?:(?:a|o) )?([a-z][a-z ]*?) (?:ja )?(?:pagou|quitou|acertou)(?: tudo| (?:a |o )?(?:mensalidade|pacote|sessao|aula|consulta|parcela|boleto|pix)(?: d[aeo] (?:hoje|mes|semana))?)?(?: (?:esse|este|nesse|neste|desse|deste|n?[oa]) mes| hoje| (?:n?essa|esta) semana)?$/.exec(semPrefixo)?.[1]
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:esta|ta) em dia(?: com (?:a |o |os |as )?(?:mensalidades?|pacotes?|pagamentos?|financeiro|clinica))?$/.exec(semPrefixo)?.[1]
    ?? /^(?:(?:qual|quais) (?:e |sao )?|como (?:esta|ta|estao|tao) )?(?:o |os |a |as )?(?:ultim[oa]s? |historico (?:de |dos |das )?)?(?:financeiro|pagamentos?|situacao financeira|extrato(?: financeiro)?|pendencias? financeiras?|saldo(?: devedor| financeiro| em aberto)?|valores? em aberto|pacotes?|mensalidades?|debitos?|dividas?|cobrancas?(?: pendentes| em aberto)?|contas? (?:em aberto|pendentes?|a pagar)) d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1]
    // "a Ana tem crédito?", "o Joaquim tem saldo de aulas?", "a Ana tem aula sobrando?": idem (antes "não entendi")
    // "débitos da Ana", "dívida do Joaquim", "a Ana tem débito?", "o Joaquim tem alguma dívida com a clínica?": aba
    // Financeiro da paciente (antes listava todos que não pagaram). "Quem tem débito?" lista todos (regra mais abaixo).
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?tem (?:algum |alguma |algo |)(?:debitos?|dividas?|creditos?(?: (?:de aulas?|de sessoes?|sobrando))?|saldo(?: de aulas?| de sessoes?)?|aulas? sobrando|sessoes? sobrando|pendencias? financeiras?|valor(?:es)? em aberto|contas? em aberto|pagamentos? pendentes?|pagamentos? em aberto)(?: (?:com a clinica|na clinica|pendentes?|em aberto|pra pagar|para pagar))?$/.exec(semPrefixo)?.[1]
    // "quantos créditos a Ana tem?", "quantas aulas a Ana tem sobrando?": crédito/sobra é do pacote, então aba Financeiro
    // da paciente, igual a "a Ana tem aula sobrando?" (antes "não entendi" ou a agenda de hoje). "Quantas sessões a Ana
    // ainda tem?" continua mostrando os próximos atendimentos.
    ?? /^quant[oa]s creditos(?: de (?:aulas?|sessoes?|pilates|fisioterapia))? (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?(?:tem|possui)(?: sobrando| no pacote| no plano)?$/.exec(semPrefixo)?.[1]
    ?? /^quant[oa]s (?:sessoes|aulas)(?: de (?:pilates|fisioterapia|rpg))? (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?tem sobrando(?: no pacote| no plano)?$/.exec(semPrefixo)?.[1]
    // "plano da Ana", "qual o plano do Joaquim?", "contrato da Ana", "qual plano a Ana tem?": aba Financeiro da paciente
    // (antes "não entendi"). "Plano de tratamento/exercícios da Ana" usa "de" e segue para as abas clínicas.
    ?? /^(?:(?:qual|quais) (?:e |sao )?)?(?:o |os )?(?:planos?|contratos?) d[ao]s? (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1]
    ?? /^(?:qual|que) (?:plano|pacote|contrato) (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:tem|faz|fechou|esta|ta|usa)$/.exec(semPrefixo)?.[1]
    ?? /^quanto (?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?(?:deve|esta devendo|ta devendo|tem (?:pra|para|que|a) pagar|precisa pagar)$/.exec(semPrefixo)?.[1]
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?(?:deve|esta devendo|ta devendo)(?: (?:alguma coisa|algo|algum valor|dinheiro|pra clinica|para a clinica|a clinica))?$/.exec(semPrefixo)?.[1]
    ?? /^quanto falta (?:(?:pr[ao]|para) (?:a |o )?|(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) pagar$/.exec(semPrefixo)?.[1]
    // "a Ana precisa renovar", "o Joaquim tem que renovar o pacote", "a Ana vai renovar o plano?": aba Financeiro da
    // paciente (antes "não entendi"; nada é gravado). "Quem precisa renovar?" continua abrindo as Mensalidades.
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:precisa|tem que|tem de|vai|quer) renovar(?: (?:o |a )?(?:pacote|plano|mensalidade|contrato))?$/.exec(semPrefixo)?.[1]
    // "renovar o pacote da Ana", "renovação da mensalidade do Joaquim", "novo pacote da Ana", "fechar outro plano do
    // Joaquim": abre a aba Financeiro da paciente para lançar a renovação (antes "não entendi"; nada é gravado aqui)
    ?? /^(?:(?:renov(?:ar|e|a)|fech(?:ar|e|a)|vend(?:er|e|a)|lanc(?:ar|e|a)|cri(?:ar|e|a)) (?:o |a |um |uma )?(?:(?:novo|nova|outro|outra) )?|(?:a )?renovacao (?:d[oa] )?|(?:um |o )?(?:novo|nova|outro|outra) )(?:pacote|mensalidade|plano|contrato)(?: de (?:sessoes|aulas|pilates|fisioterapia))? (?:d[aoe]|para|pra|pro) (?:a |o )?(?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1];
  if (finPaciente && !/\b(?:quem|ninguem|alguem|nao|todos?|todo mundo|hoje|ontem|amanha|semana|mes|ano|clinica|caixa|dia|empresa|consultorio|studio|estudio|gente|eu|voce|nos|pacientes|alunos|alunas|pilates|fisioterapia|rpg|sessoes|aulas|vencid\w*|atrasad\w*|pendentes?|abert[oa]s?)\b/.test(finPaciente)) {
    const n = limparNome(finPaciente, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "financeiro", nome: n };
  }
  // "anamnese da Ana", "abrir a anamnese do Joaquim": a anamnese fica nas Fichas de avaliação do paciente
  // (antes "abrir anamnese da Ana" abria a ficha de um paciente chamado "anamnese ana")
  const anamnese = /^(?:a |o )?(?:ficha de )?anamnese(?: completa)? d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1];
  if (anamnese) {
    const n = limparNome(anamnese, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: n };
  }
  // "prescrever exercícios para a Ana", "passar exercícios pro Joaquim", "montar treino da Ana", "exercícios de casa
  // da Ana", "nova prescrição para o Joaquim": abre a Prescrição de exercícios do paciente (só abre; nada é gravado
  // nem enviado). Antes "passar exercícios pra Ana" abria o cartão de MOVER um lead "exercicios" para a etapa "ana",
  // e o resto dava "não entendi". "Exercícios para lombar" continua buscando na biblioteca.
  const prescrever = /^(?:(?:prescrever|prescreva|prescreve|passar|passe|passa|montar|monte|monta|criar|crie|cria|fazer|faca|faz|mandar|mande|manda|enviar|envie|envia|preparar|prepare|nova|novo)(?: (?:um|uma|o|a|os|as|uns|umas))?(?: nov[oa]s?)? (?:exercicios?|treinos?|plano de exercicios|prescricao(?: de exercicios)?|programa de exercicios|serie de exercicios)|(?:os |as )?(?:exercicios?|treinos?) (?:de casa|pra casa|para casa|domiciliares)|(?:a |o )?(?:prescricao(?: de exercicios)?|treino))(?: (?:de casa|pra casa|para casa|domiciliares|em casa))? (?:d[aoe]|para|pra|pro|ao) (?:a |o )?(?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1];
  // "prescrever exercícios para lombar", "passar exercícios para gestantes": tema clínico, busca na biblioteca
  if (prescrever && TEMA_CLINICO.test(prescrever)) return { tipo: "buscar_biblioteca", modulo: "Exercícios", busca: prescrever.trim() };
  if (prescrever && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|todos?|quem|pacientes|turma|grupo|casa)\b/.test(prescrever)) {
    const n = limparNome(prescrever, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: n };
  }
  // "fazer avaliação do Joaquim", "nova avaliação da Ana", "avaliar a Ana", "reavaliar o Joaquim": abre as Fichas de
  // avaliação do paciente (só abre; antes "não entendi"). "Evoluir a Ana": abre as Evoluções (antes "não entendi").
  const avaliar = /^(?:fazer|faca|faz|nova|novo|criar|crie|iniciar|inicie|comecar|preencher|preencha|registrar|registre|lancar|lance)(?: uma| a)?(?: nova)? (?:avaliacao|reavaliacao|ficha de avaliacao)(?: inicial| fisioterapeutica| postural| funcional)? (?:d[aoe]|para|pra|pro|n[ao]) (?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1]
    // "avaliação nova da Ana", "reavaliação do Joaquim": também (antes "não entendi")
    ?? /^(?:uma )?(?:avaliacao|reavaliacao) (?:nova |inicial )?(?:d[aoe]|para|pra|pro) (?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1]
    ?? /^(?:avaliar|avalie|avalia|reavaliar|reavalie|reavalia) (?:a |o )?(?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1];
  const evoluir = /^(?:evoluir|evolua|evolui) (?:a |o )?(?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1];
  const abaClinica = avaliar ?? evoluir;
  if (abaClinica && !TEMA_CLINICO.test(abaClinica) && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|todos?|quem|pacientes|turma|grupo|postura\w*|marcha|forca)\b/.test(abaClinica)) {
    const n = limparNome(abaClinica, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: avaliar ? "avaliacoes" : "evolucoes", nome: n };
  }
  // "quando foi a última avaliação da Ana?", "a Ana precisa de reavaliação?", "tá na hora de reavaliar o Joaquim?":
  // abre as Fichas de avaliação do paciente (só abre). Antes procurava o paciente "foi avaliacao ana" ou "não entendi".
  const ultimaAvaliacao = /^(?:quando (?:foi|e) )?(?:a )?(?:ultima|proxima) (?:avaliacao|reavaliacao) d[aoe] (?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1]
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:precisa|ja precisa|tem que|deve|ja pode|pode) (?:fazer )?(?:de )?(?:uma )?(?:nova )?(?:reavaliacao|reavaliar|avaliacao|ser reavaliad[oa])$/.exec(semPrefixo)?.[1]
    ?? /^(?:(?:ja )?(?:esta|ta) na hora|e hora|ja e hora) de reavaliar (?:a |o )?(?:paciente )?([a-z][a-z ]+)$/.exec(semPrefixo)?.[1];
  if (ultimaAvaliacao && !/^(?:quem|quant\w*|quais|pacientes?|todos?|alguem|ninguem|eu|voce)\b/.test(ultimaAvaliacao)) {
    const n = limparNome(ultimaAvaliacao, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: n };
  }
  // "a Ana não vem mais", "o Joaquim parou", "a Ana desistiu do tratamento", "a Alice saiu da clínica": mostra o
  // resumo do paciente (próximos horários e mensalidade) para decidir o que fazer. Só leitura. Antes abria a lista de
  // inativos ou "não entendi". "Quem não vem mais?" continua nos inativos.
  const saiu = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:nao (?:vem|vai vir|quer vir|volta|vai voltar) mais|parou(?: de vir| o tratamento| o pilates| a fisioterapia)?|desistiu d[aoe] (?:tratamento|pacote|plano|pilates|fisioterapia|rpg|clinica)|saiu d[aoe] (?:clinica|pilates|studio|estudio))$/.exec(semPrefixo)?.[1];
  if (saiu && !/^(?:quem|quant\w*|quais|pacientes?|todos?|alguem|ninguem|gente|eu|voce|ele|ela|eles|elas)\b/.test(saiu)) {
    const n = limparNome(saiu, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "dá baixa na sessão da Ana", "dar baixa no atendimento do João": marcar presença (passa pelo cartão de
  // Confirmar; antes "não entendi"). "Baixa no pagamento/mensalidade" não entra aqui.
  const baixa = /^(?:(?:pode |preciso |vou |quero )?(?:dar|da|de|faz|fazer|faca) )?(?:a )?baixa (?:n[ao]s? |d[ao]s? )?(?:sessao|sessoes|atendimento|consulta|horario|agendamento|presenca|aula)(?: de hoje)? (?:d[aoe]|pra|para|pro) (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1];
  if (baixa && !/\b(?:quem|todos?|todo mundo)\b/.test(baixa)) {
    const n = limparNome(baixa.replace(/\b(?:hoje|ontem)\b/g, " "), []);
    if (n) return { tipo: "status", status: "compareceu", nome: n, data: null };
  }
  // "tem alguém atrasado hoje?", "quem está atrasado?": mostra a agenda de hoje (só leitura; antes "não entendi")
  if (/^(?:(?:tem|ha) )?(?:alguem|algum paciente|algum aluno|quem|paciente) (?:esta |ta )?atrasad[oa]s?(?: (?:hoje|agora|ai))?$/.test(semPrefixo)) {
    return { tipo: "agenda", data: hoje, ate: hoje, profissional: null };
  }
  // "quem está na clínica agora?", "tem paciente na clínica?", "quem está sendo atendido?": a agenda de hoje (só leitura;
  // antes "não entendi")
  if (/^(?:(?:quem|quais pacientes|que pacientes) (?:esta|estao|ta|tao)|(?:tem|ha) (?:alguem|algum paciente|algum aluno|paciente|pacientes)) (?:na clinica|no studio|no estudio|no consultorio|aqui|sendo atendid[oa]s?|em atendimento)(?: (?:agora|hoje|ai|nesse momento|neste momento))?$/.test(semPrefixo)) {
    return { tipo: "agenda", data: hoje, ate: hoje, profissional: null };
  }
  // "check-in da Ana", "fazer check-in do Joaquim": marcar presença (passa pelo cartão de Confirmar; antes "não entendi")
  const checkin = /^(?:(?:fazer|faz|faca|dar|da|registrar|registre) )?(?:o )?check ?in(?: d[aoe]| pra| para| pro| n[ao])? (?:paciente )?([a-z][a-z ]*)$/.exec(semPrefixo)?.[1];
  if (checkin && !/\b(?:hoje|amanha|ontem|semana|quem|todos?)\b/.test(checkin)) {
    const n = limparNome(checkin, []);
    if (n) return { tipo: "status", status: "compareceu", nome: n, data: null };
  }
  // "quem tem pacote vencido?", "quem está com a mensalidade atrasada?", "quais pacientes têm plano vencido?": lista as
  // mensalidades vencidas (antes abria a agenda de hoje). Só leitura.
  if (/^(?:quem|quais (?:os |as )?(?:pacientes|alunos|alunas)(?: que)?) (?:tem|teem|esta com|ta com|estao com|tao com) (?:o |a |os |as |um |uma )?(?:pacotes?|planos?|mensalidades?|parcelas?) (?:ja )?(?:vencid[oa]s?|atrasad[oa]s?|em atraso)$/.test(semPrefixo)
    // "pacientes com pacote vencido", "alunas que estão com o plano vencido" (antes "não entendi")
    || /^(?:(?:os|as|quais|ver|mostrar|mostra) )?(?:os |as )?(?:pacientes|alunos|alunas)(?: que (?:estao|tao|tem|teem|ficaram))? com (?:o |a |os |as )?(?:pacotes?|planos?|mensalidades?|parcelas?) (?:ja )?(?:vencid[oa]s?|atrasad[oa]s?|em atraso)$/.test(semPrefixo)) {
    return { tipo: "fin_vencidas" };
  }
  // "o que está atrasado no financeiro?", "tem algo vencido no financeiro?", "atrasados do financeiro": mensalidades
  // vencidas (só leitura; antes "não entendi")
  if (/^(?:e )?(?:o )?que (?:mais )?(?:tem|esta|ta|ficou|estao|tao) (?:atrasad[oa]s?|vencid[oa]s?|em atraso) n[oa] financeiro$|^(?:tem )?(?:algo|alguma coisa|algum pagamento|alguma mensalidade) (?:atrasad[oa]|vencid[oa]|em atraso) n[oa] financeiro$|^(?:os )?(?:atrasados|vencidos) (?:do|no) financeiro$/.test(semPrefixo)) {
    return { tipo: "fin_vencidas" };
  }
  // "mensalidades vencendo", "pacotes vencendo", "quem tem pacote acabando?", "quem renova esse mês?": abre a aba
  // Mensalidades do Financeiro (só navegação; antes "não entendi" ou mostrava a agenda de hoje).
  // "Mensalidades vencidas/atrasadas" continuam listando as vencidas.
  if (/^(?:(?:quais|quem tem|tem|temos|ha|os|as) )?(?:(?:algum|alguma|alguns|algumas) )?(?:mensalidades?|pacotes?|planos?)(?: (?:que )?(?:esta|estao|ta|tao|vao|vai)?)? ?(?:vencendo|acabando|terminando|pra vencer|para vencer|a vencer|pra acabar|para acabar|no fim|no final|perto de (?:vencer|acabar))(?: .*)?$/.test(semPrefixo)
    || /^quem (?:renova|vai renovar|precisa renovar|tem que renovar)(?: (?:o |a )?(?:pacote|plano|mensalidade))?(?: (?:esse|este|neste|nesse|no|do) mes| (?:essa|esta|nessa|nesta) semana)?$/.test(semPrefixo)
    // "quem vence o plano essa semana?", "de quem acaba o pacote amanhã?", "quem está com o plano vencendo?",
    // "plano de quem vence hoje?", "quem tem plano pra renovar?" (antes "não entendi" ou abria a agenda de hoje)
    || /^(?:de )?quem (?:vence|vai vencer|acaba|vai acabar|termina|vai terminar|expira)(?: (?:o |a )?(?:pacote|plano|mensalidade|contrato))(?: .*)?$/.test(semPrefixo)
    // "quais pacientes estão com o pacote acabando?", "quais alunos têm plano vencendo?" (antes abria a agenda de hoje)
    || /^(?:quem|quais (?:os |as )?(?:pacientes|alunos|alunas)(?: que)?) (?:esta|ta|estao|tao|tem|teem) (?:com )?(?:o |a |os |as )?(?:pacotes?|planos?|mensalidades?) (?:vencendo|acabando|terminando|pra vencer|para vencer|a vencer|pra acabar|para acabar|no fim|no final|perto de (?:vencer|acabar))(?: .*)?$/.test(semPrefixo)
    || /^(?:o |a )?(?:pacote|plano|mensalidade) de quem (?:vence|vai vencer|acaba|vai acabar|termina|expira)(?: .*)?$/.test(semPrefixo)
    // "quem tem sessões acabando?", "quem está com poucas aulas?", "alunos com poucas sessões restantes", "sessões
    // acabando" (antes mostrava a agenda de hoje)
    || /^(?:quem|quais (?:os |as )?(?:pacientes|alunos|alunas)(?: que)?) (?:tem|teem|esta com|ta com|estao com|tao com) (?:poucas |as )?(?:sessoes|aulas)(?: d[oa] (?:pacote|plano))? (?:acabando|terminando|no fim|no final|pra acabar|para acabar|restantes?|sobrando)(?: .*)?$/.test(semPrefixo)
    || /^(?:quem|quais (?:os |as )?(?:pacientes|alunos|alunas)(?: que)?) (?:tem|teem|esta com|ta com|estao com|tao com) poucas (?:sessoes|aulas)(?: restantes| sobrando| no pacote| no plano)?(?: .*)?$/.test(semPrefixo)
    || /^(?:(?:os|as|ver|mostrar|mostra) )?(?:os |as )?(?:pacientes|alunos|alunas) com poucas (?:sessoes|aulas)(?: restantes| sobrando| no pacote| no plano)?(?: .*)?$/.test(semPrefixo)
    || /^(?:as )?(?:sessoes|aulas) (?:d[oa]s? (?:pacotes?|planos?) )?(?:acabando|terminando|no fim)(?: .*)?$/.test(semPrefixo)
    || /^quem (?:tem|esta com|ta com) (?:o |a |um |uma )?(?:pacotes?|planos?|mensalidades?) (?:pra|para|a) renovar(?: .*)?$/.test(semPrefixo)
    // "renovações do mês", "renovações pendentes", "renovações da semana" (antes "não entendi")
    || /^(?:(?:ver|mostrar|mostra|quais|as) )?(?:as )?renovacoes(?: de (?:pacotes?|planos?|mensalidades?))?(?: pendentes| (?:d[oa]|dess[ea]|dest[ea]|nest[ea]|ness[ea]|n[oa]) (?:mes|semana)| de hoje| de amanha| (?:do )?mes que vem)?$/.test(semPrefixo)
    // "quem está acabando o pacote?", "quem tá terminando o plano?", "quem vai terminar o pacote essa semana?"
    // (antes "não entendi")
    || /^quem (?:esta|ta|estao|tao|vai|vao) (?:acabando|terminando|vencendo|finalizando|acabar|terminar|finalizar) (?:o |a |os |as )?(?:pacotes?|planos?|mensalidades?)(?: .*)?$/.test(semPrefixo)
    // "pacientes com pacote acabando", "alunos com plano vencendo essa semana", "pacientes que estão com o pacote
    // terminando" (antes "não entendi")
    || /^(?:(?:os|as|quais|ver|mostrar|mostra) )?(?:os |as )?(?:pacientes|alunos|alunas)(?: que (?:estao|tao|tem|teem))? com (?:o |a |os |as )?(?:pacotes?|planos?|mensalidades?) (?:vencendo|acabando|terminando|pra vencer|para vencer|a vencer|pra acabar|para acabar|no fim|no final|perto de (?:vencer|acabar))(?: .*)?$/.test(semPrefixo)) {
    return { tipo: "navegar", pagina: "mensalidades" };
  }
  // "o que vence hoje?", "vencimentos da semana", "mensalidades que vencem amanhã", "quem paga hoje?", "cobranças de hoje",
  // "o que tenho pra receber hoje?": abre a aba Mensalidades (só navegação; antes "não entendi"). "Quem tem que pagar essa
  // semana?" mostrava a AGENDA da semana. Sem data, "quem tem que pagar?" e "o que tenho pra receber?" listam quem não pagou.
  // "Contas/boletos que vencem amanhã" (contas da clínica) abrem as Despesas.
  const quandoVence = /(?: (?:hoje|amanha|depois de amanha|(?:d?essa|d?esta|nessa|nesta|da) semana|semana que vem|(?:da )?proxima semana|(?:d?esse|d?este|neste|nesse|do|no) mes|mes que vem|de hoje|de amanha|do dia))?$/.source;
  const venceVerbo = "(?:vence|vencem|vai vencer|vao vencer)";
  if (new RegExp(`^(?:(?:as|os) )?(?:contas?|boletos?|despesas?)(?: (?:da clinica|a pagar))? (?:que )?${venceVerbo}${quandoVence}`).test(semPrefixo)) {
    return { tipo: "navegar", pagina: "despesas" };
  }
  const vencComData = new RegExp(`^(?:(?:o que|quem|que|quais|qual) ${venceVerbo}|(?:os )?vencimentos?|(?:(?:as|os|quais|que|quais as|quais os) )?(?:mensalidades?|pacotes?|planos?|cobrancas?) (?:que )?${venceVerbo}|quem (?:paga|pagam|vai pagar|vao pagar|tem que pagar|tem (?:pra|para) pagar|precisa pagar)|(?:as )?cobrancas?|(?:o que|quanto) (?:eu )?(?:tenho|temos|tem|vou ter|vamos ter) (?:pra|para|a) receber|quanto (?:eu )?(?:vou|vamos|vai|a gente vai) (?:receber|entrar))${quandoVence}`).exec(semPrefixo);
  if (vencComData) {
    const semData = !/ (?:hoje|amanha|semana|mes|dia)$/.test(semPrefixo);
    if (semData && /^(?:quem (?:tem que|tem (?:pra|para)|precisa) pagar|(?:o que|quanto) .* (?:receber|entrar))$/.test(semPrefixo)) return { tipo: "fin_nao_pagou" };
    if (!(semData && /^(?:as )?cobrancas?$/.test(semPrefixo))) return { tipo: "navegar", pagina: "mensalidades" };
  }
  // "tem encaixe hoje?", "dá pra encaixar alguém na sexta?": PERGUNTA por horário livre (antes abria o cartão de
  // AGENDAR sem paciente). "Encaixe hoje à tarde" e "Encaixar a Ana amanhã" continuam sendo AGENDAR.
  // "Consigo encaixar alguém às 15h?", "posso encaixar alguém hoje?" também (antes abriam AGENDAR do paciente "consigo alguem").
  // "Onde encaixo alguém na segunda?", "que horas posso encaixar alguém amanhã?", "preciso encaixar um paciente
  // amanhã", "encaixo alguém amanhã?" também (antes abriam AGENDAR do paciente "onde alguem"/"preciso" ou buscavam "alguem").
  const depoisEncaixe = "(?: (?:hoje|amanha|depois de amanha|essa|esta|nessa|nesta|na|no|dia|de|pra|para|a (?:tarde|noite)|com|ainda|semana)\\b.*| (?:as |a )?\\d.*)?$";
  const alguemEncaixe = "(?:alguem|algum paciente|algum aluno|alguma aluna|mais (?:um|uma|alguem)(?: paciente)?|um paciente|uma paciente|um aluno|uma aluna)";
  const modalEncaixe = "(?:tem como|temos como|consigo|consegue|conseguimos|posso|podemos|da (?:pra|para)|daria (?:pra|para)|vou|vamos|devo)";
  const encaixeComPergunta = new RegExp(`^(?:onde|quando|em que (?:horarios?|horas?|dias?)|(?:a )?que horas?|qual (?:o )?(?:melhor )?(?:horario|dia)) (?:(?:eu|a gente) )?(?:(?:pra|para) )?(?:${modalEncaixe} )?(?:encaixar|encaixo|encaixamos|encaixa|encaixe)(?: (?:${alguemEncaixe}|(?:o|a) ([a-z]+)))?${depoisEncaixe}`);
  const encaixeAlguem = new RegExp(`^(?:(?:eu )?(?:preciso|precisamos|quero|queria|tenho que|temos que|vou|vamos) (?:de )?)?(?:encaixar|encaixo|encaixamos) ${alguemEncaixe}${depoisEncaixe}`);
  if (/^(?:eu )?(?:tem|temos|ha|teria|existe|tem como|temos como|consigo|consegue|conseguimos|posso|podemos|da (?:pra|para)|daria (?:pra|para)) (?:(?:fazer |ter )?(?:algum |um |uma )?)?(?:encaixes?|encaixar(?: (?:alguem|algum paciente|mais (?:um|uma|alguem)|um paciente|uma paciente))?)(?: (?:hoje|amanha|depois de amanha|essa|esta|nessa|nesta|na|no|dia|de|pra|para|a (?:tarde|noite)|com|ainda|semana)\b.*| (?:as |a )?\d.*)?$/.test(semPrefixo)
    || encaixeComPergunta.test(semPrefixo) || encaixeAlguem.test(semPrefixo)) {
    const livres: Intencao = { tipo: "livres", data: extrairData(t, hoje)?.data ?? hoje, profissional: acharNaLista(t, ctx.profissionais), servico: acharNaLista(t, ctx.servicos) };
    // "onde encaixo a Ana amanhã?": guarda o nome para a resposta oferecer "Agendar Ana" no primeiro horário livre
    const nomeEncaixe = encaixeComPergunta.exec(semPrefixo)?.[1];
    if (nomeEncaixe && !PALAVRAS_VAZIAS.has(nomeEncaixe) && !acharNaLista(nomeEncaixe, ctx.profissionais)) livres.nome = nomeEncaixe;
    // "encaixar alguém às 15h?": mostra só os livres do turno daquela hora (à tarde), em vez do dia inteiro
    const h = Number(extrairHora(t)?.hora.slice(0, 2) ?? NaN);
    if (!Number.isNaN(h) && !extrairTurno(t)) return { ...livres, turno: h < 12 ? "manha" : h < 18 ? "tarde" : "noite" };
    return livres;
  }
  // "agendamentos de amanhã", "marcações da sexta": ver a agenda do dia (antes abria o cartão de AGENDAR sem paciente).
  // Também "aulas de hoje", "turmas de amanhã", "quais aulas tem hoje?", "compromissos de amanhã", "programação de
  // sexta" e só o turno: "sessões da tarde", "aulas de hoje à noite" (antes "não entendi")
  const palavrasAgenda = "agendamentos|marcacoes|horarios marcados|consultas|sessoes|atendimentos|aulas|turmas|compromissos|programacao";
  const semQuais = semPrefixo.replace(/^(?:quais (?:sao )?|qual (?:e )?)?(?:(?:as|os|a) )?/, "");
  if (new RegExp(`^(?:${palavrasAgenda})\\b`).test(semQuais)) {
    const d = extrairData(semQuais, hoje);
    const turno = extrairTurno(semQuais);
    const resto = (d ? semQuais.replace(d.trecho, " ") : semQuais)
      .replace(/\b(?:de|da|na|pela|a|parte da|periodo da|turno da) (?:manha|tarde|noite)\b/g, turno ? " " : "$&")
      .replace(/\s+/g, " ").trim();
    if ((d || turno) && new RegExp(`^(?:${palavrasAgenda})(?: (?:de|d[ao]|pra|para|marcad[oa]s|agendad[oa]s|realizad[oa]s|concluid[oa]s|feit[oa]s|finalizad[oa]s|tem|temos|tenho|ha))*$`).test(resto)) {
      const dia = d ? d.data : hoje;
      const ate = d?.semana ? somaDias(d.data, 6 - dow(d.data) || 6) : dia;
      return turno && !d?.semana ? { tipo: "agenda", data: dia, ate, profissional: null, turno } : { tipo: "agenda", data: dia, ate, profissional: null };
    }
  }
  // "sessões restantes da Ana", "saldo de sessões do Joaquim", "aulas que faltam da Ana": os próximos atendimentos
  // da paciente, igual a "quantas sessões a Ana ainda tem?" (só leitura; antes "não entendi")
  const restantes = /^(?:(?:o|os|as) )?(?:(?:sessoes|aulas|atendimentos|consultas) (?:restantes|que faltam|que restam|que sobram|em aberto)|saldo de (?:sessoes|aulas|atendimentos)) d[aoe] (?:paciente )?([a-z][a-z ]*)$/.exec(t)?.[1];
  if (restantes && !/\b(?:hoje|amanha|ontem|semana|mes|dia|clinica|pilates|fisioterapia|pacote|mensalidade|todos?|quem)\b/.test(restantes) && !acharNaLista(restantes, ctx.profissionais)) {
    const n = limparNome(restantes, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "quantas sessões a Alice tem?", "quantas sessões faltam pra Alice?": próximos atendimentos do paciente
  // (antes mostrava a agenda de hoje ou abria cartão de marcar falta)
  const qtdPaciente = /^quant[oa]s (?:sessoes|consultas|atendimentos|aulas|horarios) (?:(?:ainda )?(?:tem|faltam|restam|sobram)(?: (?:pra|para|pro|no pacote d[aoe]|do pacote d[aoe]|d[aoe]))? )?(?:(?:a|o|d[aoe]) )?(?:paciente )?([a-z][a-z ]*?)(?: (?:ainda )?(?:tem|tera|vai ter|marcad[oa]s|agendad[oa]s|ja fez|fez|ja teve|teve|fez ate agora|ja fez ate agora))*(?: (?:n[oa]|neste|nesse|nesta|nessa|este|esse|esta|essa) (?:semana|mes|ano))?$/.exec(t)?.[1];
  // "quantos horários livres/vagos essa semana?" não é paciente (antes buscava a paciente "livres"/"vagos")
  if (qtdPaciente && !/\b(?:livres?|vagos?|vazios?|disponiveis?|abertos?|sobrando)\b/.test(qtdPaciente) && !/\b(?:eu|voce|nos|gente|tenho|temos|tivemos|fizemos|tiveram|fizeram|foram|houve|hoje|amanha|ontem|semana|mes|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(qtdPaciente) && !acharNaLista(qtdPaciente, ctx.profissionais)) {
    const n = limparNome(qtdPaciente, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "a Ana tem quantas sessões?", "o Joaquim ainda tem quantas aulas marcadas?": mesma coisa com o nome antes
  // (antes mostrava a agenda de hoje)
  const pacienteQtd = /^(?:(?:e )?(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ainda )?(?:tem|tera|vai ter) quant[oa]s (?:sessoes|consultas|atendimentos|aulas|horarios)(?: (?:ainda|marcad[oa]s|agendad[oa]s|restantes|pela frente|no pacote))*$/.exec(t)?.[1];
  if (pacienteQtd && !/\b(?:eu|voce|nos|gente|quem|clinica|hoje|amanha|ontem|semana|mes|dia|agenda|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(pacienteQtd) && !acharNaLista(pacienteQtd, ctx.profissionais)) {
    const n = limparNome(pacienteQtd, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "horários da Alice", "agendamentos do Joaquim", "consultas da Alice": próximos atendimentos (só leitura;
  // antes "agendamentos da Alice" abria o cartão de AGENDAR)
  const horariosDe = /^(?:quais (?:sao )?)?(?:os |as )?(?:horarios|agendamentos|consultas|sessoes|aulas|atendimentos) (?:marcad[oa]s |agendad[oa]s )?(?:d[aoe]) (?:paciente )?([a-z][a-z ]+)$/.exec(t)?.[1];
  if (horariosDe && !/\b(?:hoje|amanha|ontem|semana|mes|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo|manha|tarde|noite|clinica|pilates|fisioterapia)\b/.test(horariosDe) && !acharNaLista(horariosDe, ctx.profissionais) && !acharNaLista(horariosDe, ctx.servicos)) {
    const n = limparNome(horariosDe, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "horários da Carla", "consultas do Gabriel": quando o nome é de um profissional, mostra a agenda dele
  // (antes caía em "não entendi")
  if (horariosDe && !/\b(?:hoje|amanha|ontem|semana|mes|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo|manha|tarde|noite)\b/.test(horariosDe)) {
    const prof = acharNaLista(horariosDe, ctx.profissionais);
    if (prof) return { tipo: "agenda", data: hoje, ate: hoje, profissional: prof };
  }
  // "horários da Carla sexta", "atendimentos do Bruno amanhã", "consultas da Carla semana que vem": agenda do
  // profissional no dia pedido (antes caía em "não entendi")
  if (horariosDe) {
    const prof = acharNaLista(horariosDe, ctx.profissionais);
    const d = extrairData(t, hoje);
    if (prof && d) return { tipo: "agenda", data: d.data, ate: d.semana ? somaDias(d.data, 6 - dow(d.data) || 6) : d.data, profissional: prof };
  }
  // "a Ana tem horário marcado?", "o Joaquim tem consulta agendada?": pergunta (só leitura);
  // antes abria o cartão de AGENDAR
  // "a Ana tem horário amanhã?", "o Joaquim tem sessão hoje?", "a Ana tem aula sexta?": a mesma pergunta com o dia
  // (antes "não entendi")
  const temMarcado = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?tem (?:algum |alguma |um |uma )?(?:horario|consulta|sessao|atendimento|aula|agendamento)s? (?:(?:marcad|agendad)[oa]s?(?: .*)?|(?:(?:pra |para )?(?:hoje|amanha|depois de amanha|essa semana|esta semana|semana que vem|na semana que vem|(?:na |no |nessa |nesse |nesta |neste )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:[ -]feira)?)))$/.exec(t)?.[1];
  if (temMarcado && !/\b(?:eu|voce|nos|gente|quem|alguem|ninguem|clinica)\b/.test(temMarcado)) {
    const prof = acharNaLista(temMarcado, ctx.profissionais);
    const dia = extrairData(t, hoje)?.data ?? hoje;
    if (prof) return { tipo: "agenda", data: dia, ate: dia, profissional: prof };
    const n = limparNome(temMarcado, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "que dias a Ana vem?", "em que dias o Joaquim faz pilates?", "qual dia da semana a Ana vem?": próximos
  // atendimentos do paciente (só leitura; antes "não entendi")
  const diasQueVem = /^(?:em )?(?:que|quais|qual|quais sao os) (?:dias?|dias? da semana|horarios?) (?:que )?(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:vem|vai vir|costuma vir|faz|tem|treina|volta|vai voltar|retorna|vem de novo)(?: (?:pilates|fisioterapia|fisio|rpg|aula|aulas|sessao|sessoes|consulta|atendimento|aqui|na clinica))?$/.exec(t)?.[1];
  if (diasQueVem && !/\b(?:eu|voce|nos|gente|quem|alguem|ninguem|clinica|todos?|pacientes|alunos)\b/.test(diasQueVem)) {
    const prof = acharNaLista(diasQueVem, ctx.profissionais);
    const n = prof ? null : limparNome(diasQueVem, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "a Ana vem que dia?", "o Joaquim volta em qual dia?", "que dia é a Ana?", "qual dia é a consulta do Joaquim?":
  // a mesma pergunta em outra ordem (só leitura; antes "não entendi"). "que dia é hoje?" e afins ficam de fora.
  const diaDoPaciente = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:vem|vai vir|volta|vai voltar|retorna|e|eh|esta marcad[oa]|ta marcad[oa]) (?:em |no |na )?(?:que|qual) dias?(?: da semana)?$/.exec(t)?.[1]
    ?? /^(?:em )?(?:que|qual) dias? (?:e|eh|vai ser|sera|fica) (?:o horario |a consulta |a sessao |a aula |o atendimento )?(?:d[aeo] )?(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?)$/.exec(t)?.[1];
  if (diaDoPaciente && !/\b(?:eu|voce|nos|gente|quem|alguem|ninguem|clinica|todos?|pacientes|alunos|hoje|amanha|ontem|depois|feriado|natal|ano|pascoa|carnaval|aniversario|vencimento|pagamento|mensalidade|agenda|semana|mes|isso|ele|ela|proxim[oa])\b/.test(diaDoPaciente)
    && !acharNaLista(diaDoPaciente, ctx.profissionais)) {
    const n = limparNome(diaDoPaciente, []);
    if (n) return { tipo: "consultar_paciente", nome: n };
  }
  // "quantos pacientes atendi esse mês?", "quantos pacientes em dezembro?": o mesmo (antes só a agenda de hoje)
  // "quantos atendimentos fizemos esse mês?", "agenda deste mês", "atendimentos do mês passado": o mês inteiro
  // (a resposta vira um resumo com totais). Antes mostrava só a agenda de hoje, e "agenda deste mês" abria o
  // cartão de AGENDAR um paciente chamado "deste mes".
  if (/^(?:(?:quant[oa]s|total de|numero de) (?:atendimentos|sessoes|consultas|aulas|agendamentos|pacientes)(?: (?:a gente |nos )?(?:fizemos|tivemos|fez|teve|foram|houve|temos|tem|realizad[oa]s))?|(?:(?:a|minha|nossa) )?agenda|(?:os )?atendimentos)(?: (?:da |na )?clinica)? (?:n[oa]|d[oa]|neste|nesse|deste|desse|este|esse|pro|para o) mes(?: (?:atual|passado|anterior))?$/.test(t)) {
    if (MES_PASSADO.test(t)) return { tipo: "agenda", ...mesPassado(hoje), profissional: null };
    const fim = mesPassado(somaDias(`${hoje.slice(0, 8)}01`, 32)).ate;
    return { tipo: "agenda", data: `${hoje.slice(0, 8)}01`, ate: fim, profissional: null };
  }
  // "agenda do mês que vem", "agenda do próximo mês", "agenda de janeiro", "agendamentos de fevereiro",
  // "quantas sessões em janeiro?": o mês inteiro (antes mostrava só hoje, e "agendamentos de janeiro" abria o
  // cartão de AGENDAR sem paciente). Mês pelo nome: o mais próximo (até 6 meses à frente é o que vem; senão o que passou).
  const mesAg = /^(?:(?:quant[oa]s|total de|numero de) (?:atendimentos|sessoes|consultas|aulas|agendamentos|pacientes)(?: (?:temos|tem|teremos|vamos ter|tivemos|teve|fizemos|marcad[oa]s|agendad[oa]s))?|(?:(?:a|minha|nossa) )?agenda|(?:os )?(?:atendimentos|agendamentos))(?: (?:da |na )?clinica)? (?:n[oa] |d[oa] |em |de |pr[oa] |para o )?(mes que vem|proximo mes|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: (?:de )?(20\d\d))?$/.exec(t);
  if (mesAg) {
    const anoAt = Number(hoje.slice(0, 4));
    const mesAt = Number(hoje.slice(5, 7));
    let m: number;
    let ano: number;
    const qual = mesAg[1] ?? "";
    if (/mes/.test(qual)) {
      [m, ano] = mesAt === 12 ? [1, anoAt + 1] : [mesAt + 1, anoAt];
    } else {
      m = MESES[qual] ?? mesAt;
      const frente = (m - mesAt + 12) % 12;
      ano = mesAg[2] ? Number(mesAg[2]) : frente <= 6 ? (m < mesAt ? anoAt + 1 : anoAt) : (m > mesAt ? anoAt - 1 : anoAt);
    }
    const base = `${ano}-${String(m).padStart(2, "0")}-`;
    const ultimo = String(new Date(Date.UTC(ano, m, 0)).getUTCDate()).padStart(2, "0");
    return { tipo: "agenda", data: `${base}01`, ate: `${base}${ultimo}`, profissional: null };
  }
  // "Como está a semana?", "Como fica a semana que vem?", "Como tá a próxima semana?": agenda da semana
  // (antes "não entendi")
  // "A semana que vem tá como?", "E a próxima semana?", "Essa semana fica como?": a mesma pergunta em outra ordem
  // (antes "não entendi")
  if (/^(?:e )?como (?:esta|ta|vai|fica|ficou|anda) (?:a )?(?:(?:minha|nossa) )?(?:agenda (?:d[aeo] |pra |para )?)?(?:essa |esta |a )?(?:semana(?: que vem)?|proxima semana)$/.test(t)
    || /^(?:e )?(?:(?:a|minha|nossa) )?(?:agenda (?:d[aeo] |pra |para )?)?(?:essa |esta |a )?(?:semana(?: que vem)?|proxima semana)(?: (?:esta|ta|fica|vai ficar|vai|anda) como| como (?:esta|ta|fica|vai ficar|anda))?$/.test(t) && /\b(?:semana que vem|proxima semana|como)\b|^e /.test(t)) {
    const d = extrairData(t, hoje) ?? { data: hoje };
    return { tipo: "agenda", data: d.data, ate: somaDias(d.data, 6 - dow(d.data) || 6), profissional: null };
  }
  // "Como foi ontem?": resumo daquele dia. "Como foi a semana?", "Balanço da semana": atendimentos dos últimos
  // 7 dias. "Como foi o mês?", "Fechamento do mês (passado)": o mês com totais (antes tudo caía em "não entendi").
  // "Resumo do mês/da semana (passada)" segue o mesmo caminho (antes mostrava só o resumo de hoje ou de um único dia)
  // "Me dá um resumo do mês", "me mostra o balanço da semana", "quero o fechamento do mês", "faz um resumo da semana
  // passada": o mesmo pedido com um verbo na frente (antes "não entendi", abria um paciente "balanço" ou mostrava o
  // resumo de um único dia). "Mostra o relatório do mês" continua abrindo o Relatório financeiro
  const tResumo = t.replace(/^(?:me )?(?:da|de|mostra|mostre|manda|mande|faz|faca|gera|gere|traz|traga|quero|queria|preciso d[oe])(?: (?:me|pra mim|para mim))?(?: (?:um|uma|o|a))? (?=(?:balanco|fechamento|panorama|resumo)\b)/, "");
  const comoFoi = /^(?:e )?(?:como (?:foi|foram|esta|ta|anda|andou|fechou) (?:o |a |os )?(?:dia (?:de )?)?|(?:o |um )?(?:balanco|fechamento|relatorio|panorama|resumo) (?:d[aoe] |n[ao] )?)(ontem|anteontem|(?:essa |esta |nessa |nesta |a |ultima )?semana(?: passada)?|(?:esse |este |o )?mes(?: (?:passado|anterior|atual))?)$/.exec(tResumo)?.[1];
  if (comoFoi) {
    if (/ontem$/.test(comoFoi)) return { tipo: "resumo", data: somaDias(hoje, comoFoi === "anteontem" ? -2 : -1) };
    if (/semana/.test(comoFoi)) {
      const fim = /passada/.test(comoFoi) ? somaDias(hoje, -dow(hoje) - 1) : hoje;
      return { tipo: "agenda", data: somaDias(fim, -6), ate: fim, profissional: null };
    }
    if (MES_PASSADO.test(comoFoi)) return { tipo: "agenda", ...mesPassado(hoje), profissional: null };
    // "como está o mês?" olha o mês inteiro (inclui o que ainda vem); "como foi o mês?" vai até hoje
    const ate = /^(?:e )?como (?:esta|ta|anda)\b/.test(t) ? mesPassado(somaDias(`${hoje.slice(0, 8)}01`, 32)).ate : hoje;
    return { tipo: "agenda", data: `${hoje.slice(0, 8)}01`, ate, profissional: null };
  }
  // "Como foi novembro?", "Balanço de dezembro", "Fechamento de novembro de 2025": a agenda daquele mês com os totais,
  // como "balanço do mês" (antes "não entendi")
  const comoFoiMes = /^(?:e )?(?:como (?:foi|foram|fechou|andou) (?:o mes de |o )?|(?:o |um )?(?:balanco|fechamento|relatorio|panorama|resumo) (?:geral )?(?:d[aoe] |n[ao] )?(?:mes de )?)(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: (?:de )?20\d\d)?$/.test(tResumo)
    ? mesCitado(t, hoje) : null;
  if (comoFoiMes) return { tipo: "agenda", data: comoFoiMes.data, ate: comoFoiMes.ate, profissional: null };
  const extra = comandoInterno(texto, t, hoje) ?? entenderExtra(texto, t, hoje, ctx);
  // "a Juliana vai folgar amanhã", "férias da Carla", "bloquear a agenda da Juliana sexta" com o nome de uma profissional
  // cadastrada: a resposta fala dela e oferece a agenda dela (antes o nome se perdia e a sugestão era a agenda geral)
  if (extra?.tipo === "bloquear_agenda" && !extra.profissional) {
    const prof = acharNaLista(t, ctx.profissionais, "");
    if (prof) return { ...extra, profissional: prof };
  }
  if (extra) return extra;
  const data = extrairData(t, hoje);
  const hora = extrairHora(data ? t.replace(data.trecho, " ") : t);
  const servico = acharNaLista(t, ctx.servicos);
  const profTrecho = /\bcom (?:a |o |dra |dr |fisio )?([a-z ]+?)(?= dia | as | na | no | hoje| amanha| para |$)/.exec(t);
  const profissional = profTrecho?.[1] ? acharNaLista(profTrecho[1], ctx.profissionais) : null;
  // "agenda do Gabriel", "pacientes da Ana amanhã": profissional citado sem "com"
  const profAgenda = profissional ?? acharNaLista(t, ctx.profissionais, "") ;
  const telefone = /(\(?\d{2}\)?\s?9?\d{4}[ -]?\d{4})/.exec(texto)?.[1] ?? null;
  const remover = [data?.trecho ?? "", hora?.trecho ?? "", servico ? trechoDaLista(t, servico) : "", profTrecho && profissional ? profTrecho[0].trim() : ""];
  // "agenda dia 2 de janeiro", "agenda 02/01": só a data depois de "agenda" é pedido de VER a agenda
  // (antes abria o cartão de AGENDAR sem paciente)
  if (data && /^(?:(?:a|minha|nossa) )?agenda(?: d[aeo]| pra| para| no| na)?$/.test(t.replace(data.trecho, " ").replace(/\s+/g, " ").trim())) {
    const ate = data.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : data.data;
    return { tipo: "agenda", data: data.data, ate, profissional: null };
  }
  const nomeLimpo = (palavrasIntencao: RegExp) => limparNome(t.replace(palavrasIntencao, " ").replace(/\s+/g, " ").trim(), remover);

  if (hora && /\b(quem|quantos?|quantas?|grupo|turma|aula|alunos?|alguem)\b/.test(t) && !/\b(agendar|agende|marcar|marque|encaix\w*|remarc\w*|adi(?:a|e|ar)|antecip\w*|adiant\w*|posterg\w*|prorrog\w*|atras(?:a|e|ar)|cancel\w*|desmarc\w*|livres?|vagas?|falt\w*|compareceu|veio|confirm\w*|pag\w*|mand\w*|envi\w*|mensagem)\b/.test(t)) {
    return { tipo: "agenda", data: data?.data ?? hoje, ate: data?.data ?? hoje, profissional: profAgenda, hora: hora.hora };
  }
  // "trocar o horário da Alice", "alterar horário do Joaquim": remarcar (antes buscava o paciente "trocar alice")
  // "passa a Ana para quinta às 10h", "joga o Joaquim pra sexta": jeito falado de remarcar (passa pelo cartão de Confirmar)
  // "quem remarcou?", "quantos reagendaram hoje?": pergunta, não pedido (antes abria o cartão de remarcar o paciente "quem")
  // "Ana pediu pra remarcar pra sexta às 9", "a Ana quer mudar pra segunda": o "pra" do pedido sai antes de achar a
  // nova data (antes a data se perdia, e "pediu para mudar pra segunda" dava "não entendi")
  const tPedido = t.replace(/\b(pediu|pede|pedindo|quer|querem|queria|precisa|precisou|gostaria|deseja) (?:pra|para|de) (?=remarc|reagend|mud|troc|alter|transfer)/, "$1 ");
  if (!/^(?:quem|quant[oa]s|quais|qual)\b/.test(t) && /\b(remarc\w*|reagend\w*|(?:mud|troc|alter)\w* (?:o |a |de )?(?:horario|dia|data)|transfer\w*|passar|passe)\b/.test(t) || /^(?:passa|joga|jogue|jogar|empurra|empurre|empurrar) (?:a |o )?[a-z].* (?:para|pra|pro) /.test(t)
    // "adiar a sessão da Ana", "adia a Ana pra segunda", "antecipar a consulta do Joaquim para às 9": também remarcar
    // (antes "não entendi"); "adiantar o pagamento" e "adia a reunião" não entram (sem sessão nem "para" não é remarcar)
    || (/^(?:adi(?:a|e|ar)|posterg(?:a|ue|ar)|prorrog(?:a|ue|ar)|adiant(?:a|e|ar)|antecip(?:a|e|ar)|atras(?:a|e|ar)) (?:(?:a|o) )?(?:(?:sessao|consulta|aula|horario|atendimento|agendamento|retorno) d[aoe] [a-z]|(?:paciente |aluna? )?[a-z].* (?:para|pra|pro) )/.test(t)
      && !/\b(?:pag\w*|mensalidades?|pacotes?|parcelas?|lembretes?|mensage\w*|conta|contas|boleto|pix|reuni\w*)\b/.test(t))
    || mudarPara(t, hoje) || (/\b(?:pediu|pede|pedindo|quer|querem|queria|precisa|precisou|gostaria|deseja) mudar (?:para|pra|pro) /.test(tPedido) && mudarPara(tPedido.replace(/^.*?\b(?:pediu|pede|pedindo|quer|querem|queria|precisa|precisou|gostaria|deseja) mudar/, "muda a x"), hoje))) {
    // "remarcar Alice para sexta às 10": a nova data/hora vem depois de "para"
    const [antes = "", depois] = tPedido.split(/\b(?:para|pra|pro)\b/, 2);
    const nd = depois ? extrairData(depois, hoje) : null;
    const nh = depois ? extrairHora(nd ? depois.replace(nd.trecho, " ") : depois) : null;
    return { tipo: "remarcar", nome: limparNome(antes.replace(/\b(remarc\w*|reagend\w*|mud\w*|troc\w*|alter\w*|transfer\w*|passar|passe|passa|jog(?:a|ue|ar)|empurr(?:a|e|ar)|adiant(?:a|e|ar)|antecip(?:a|e|ar)|atras(?:a|e|ar)|adi(?:a|e|ar)|posterg(?:a|ue|ar)|prorrog(?:a|ue|ar)|mov(?:e|a|er)|quer|querem|queria|pediu|pede|precisa|precisou|gostaria|deseja)\b/g, " ").replace(/^\s*(?:(?:o|a|de) )*(?:horario|dia|data|sessao|consulta|aula|atendimento|agendamento|retorno)\b/, " "), [data?.trecho ?? ""]), data: nd?.data ?? (depois ? null : (data?.data ?? null)), hora: nh?.hora ?? (depois ? null : (hora?.hora ?? null)) };
  }
  if (/\b(cancel\w*|desmarc\w*|excluir|apagar)\b/.test(t)) {
    // "desmarca todo mundo de amanhã", "cancela todos de sexta", "cancelar a agenda de hoje", "cancela tudo amanhã":
    // a Respira não desmarca em massa. Antes abria o cartão de desmarcar um paciente chamado "mundo"/"agenda"/"tudo"
    // (ou sem nome). Agora explica e oferece mostrar quem está marcado.
    if (/^(?:(?:pode|preciso|quero|vou) )?(?:cancel\w*|desmarc\w*) (?:(?:a |o )?(?:agenda|dia)(?: toda| inteira| inteiro)?|todo mundo|todos|todas|tudo|geral|os pacientes|as sessoes|os atendimentos|os horarios)\b/.test(t)
      && !/\b(?:quem|quant\w*|quais)\b/.test(t)
      // "cancela todos os horários da Ana": é de UM paciente, segue para o cartão de desmarcar a Ana
      // (antes respondia que não desmarca em massa)
      && !/\b(?:todos|todas|tudo|os horarios|as sessoes|os atendimentos) d[aoe] (?!(?:hoje|amanha|semana|mes|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b)[a-z]/.test(t)) {
      return data ? { tipo: "bloquear_agenda", data: data.data } : { tipo: "bloquear_agenda" };
    }
    // "Ana pediu pra desmarcar", "Ana quer cancelar", "Ana vai desmarcar": o verbo do pedido não entra no nome
    // (antes procurava a paciente "ana pediu"/"ana quer")
    return { tipo: "cancelar", nome: nomeLimpo(/\b(cancel\w*|desmarc\w*|excluir|apagar|pediu|pede|pedindo|quer|querem|queria|precisa|precisou|deseja|vai|vou)\b/g), data: data?.data ?? null };
  }
  // "primeiro horário disponível com a Carla", "primeiro horário livre": sem dia, é o PRÓXIMO livre (antes mostrava
  // só os livres de hoje). Com dia ("primeiro horário livre amanhã") continua listando os livres daquele dia.
  if (!data && /\bprimeir[oa] (?:horario |vaga )?(?:livre|vago|vaga|disponivel)\b/.test(t)) {
    const prof = /\b(?:do|da|de|com) ([a-z ]+)$/.exec(t);
    return { tipo: "proximo_livre", profissional: prof?.[1] ? acharNaLista(prof[1], ctx.profissionais) : acharNaLista(t, ctx.profissionais), servico };
  }
  // "tem horário amanhã de manhã?", "temos horário na sexta?": horários livres (a pergunta começa por "tem")
  // "agenda vazia amanhã?", "buracos na agenda", "janela na agenda da Carla": horários livres
  // (antes "agenda vazia amanhã" abria o cartão de AGENDAR um paciente chamado "vazia")
  // "a agenda tá cheia amanhã?", "a tarde de sexta está lotada?", "a agenda da Carla está livre?": horários livres
  // (antes "a agenda tá cheia amanhã?" abria o cartão de AGENDAR um paciente chamado "cheia")
  // "que horas acaba/termina meu dia?", "que horas começa amanhã?", "quem é o último de hoje?": mostra a agenda do
  // dia (antes buscava a paciente "acaba meu"/"comeca" ou dava "não entendi"). Só leitura.
  if (/^(?:a )?(?:que horas|quando) (?:acaba|termina|comeca|encerra|fecha|abre)(?: (?:o |a )?(?:meu|minha|nosso|nossa)?(?: ?(?:dia|agenda|expediente|atendimento|trabalho)))?(?: (?:de |d[ao] )?(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado))?$/.test(t)
    || /^quem (?:e|vai ser|sera) (?:o |a )?(?:ultim|primeir)[oa](?: (?:de |d[ao] )?(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado))?$/.test(t)) {
    return { tipo: "agenda", data: data?.data ?? hoje, ate: data?.data ?? hoje, profissional: profAgenda };
  }
  // "quais horários tem a Ana na sexta?", "que horários a Carla tem amanhã?", "quais horários tem pilates quinta?":
  // horários livres daquela profissional ou serviço cadastrado (antes "não entendi"). "quais horários a Ana tem
  // marcados?" continua na agenda dela; sem dia nem turno, "quais horários tem a Ana?" segue como antes (pode ser paciente).
  if (/^(?:e )?(?:quais|que) (?:os |as )?horarios (?:(?:ainda )?(?:tem|temos|ha)\b|(?:a |o )?[a-z]+(?: [a-z]+)? (?:tem|ainda tem)\b)/.test(t)
    && !/\b(?:marcad|agendad|ocupad|atend|cheg)\w*/.test(t)) {
    const prof = acharNaLista(t, ctx.profissionais, "");
    const serv = acharNaLista(t, ctx.servicos);
    const turno = extrairTurno(t);
    if (serv || (prof && (data || turno))) {
      return { tipo: "livres", data: data?.data ?? hoje, profissional: prof, servico: serv, ...(turno ? { turno } : {}) };
    }
  }
  if (/\b(livre|livres|vaga|vagas|disponive\w*|horarios? (?:vagos?|abertos?|vazios?)|(?:agenda|dia|tarde|manha|noite)(?: d[aeo] [a-z]+)?(?: (?:de )?(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado))? (?:(?:esta|ta|fica|vai estar|estara) )?(?:muito |bem |toda |tao )?(?:vazi[oa]|cheia|cheio|lotad[ao]|apertad[ao]|tomad[ao]|limp[ao]|folgad[ao]|tranquil[ao]|corrid[ao])|(?:buracos?|janelas?|brechas?) na agenda)\b/.test(t) || /^(?:tem|temos|ha|teria|tera) (?:algum |um )?horarios?\b/.test(t)
    // "quais horários tem amanhã de manhã?", "que horários temos na sexta?", "quais horários sobram hoje à tarde?":
    // horários livres (antes "não entendi"). Só com dia/turno depois; "quais horários tem a Ana?" não entra aqui.
    // "sobrou horário hoje?", "ainda resta vaga amanhã?", "sobra algum horário sexta à tarde?": horários livres
    // (antes "não entendi")
    || /^(?:e )?(?:ainda )?(?:sobrou|sobra|sobram|sobraram|resta|restou|restam) (?:algum |alguma |um |uma )?(?:horarios?|vagas?|espacos?)(?: (?:livres?|vag[oa]s?))?(?: (?:pra|para|na|no|de|em|nesta|nessa|esta|essa|a|à|e|dia|semana|feira|hoje|amanha|depois|segunda|terca|quarta|quinta|sexta|sabado|manha|tarde|noite|cedo|com|d[ao]|\d{1,2}\/\d{1,2}|\d{1,2}(?::\d{2}|h)?|[a-z]+))*$/.test(t)
    || /^(?:quais|que) (?:os |as )?horarios (?:ainda )?(?:tem|temos|tenho|ha|sobram|sobrando|restam|sobrou)(?: (?:disponiveis|livres|vagos|abertos|ainda))?(?: (?:pra|para|na|no|de|em|nesta|nessa|esta|essa|a|à|e|dia|semana|feira|hoje|amanha|depois|segunda|terca|quarta|quinta|sexta|sabado|manha|tarde|noite|cedo|\d{1,2}\/\d{1,2}))*$/.test(t)) {
    return { tipo: "livres", data: data?.data ?? hoje, profissional: profAgenda, servico };
  }
  if (/\bagenda\b|\bpacientes (?:de|d[ao])\b|\bquem (?:vem|tem|volta|retorna)\b|\bquant[oa]s (?:pacientes|atendimentos|alunos|sessoes|agendamentos|consultas|aulas)\b|\bproximo paciente\b|^(?:qual (?:e )?|quando e )?(?:o |a )?proxim[oa] (?:atendimento|sessao|consulta|aula|horario)(?: d[aeo] (?:hoje|dia))?$|\bquem (eu )?atend[io]\b|\bquais (?:os |as )?(?:pacientes|alunos) (?:vem|tem|tenho|temos|estao|chegam)\b|\bpacientes atendidos\b|\batendimentos d[aeo] (hoje|ontem|amanha|semana)\b|\bquem e o proximo\b|^(?:a )?que horas (?:e|vai ser|sera|chega|vem|comeca) (?:o |a )?proxim[oa]\b|\bhorario d[oa] proxim[oa] (?:paciente|sessao|atendimento|consulta|aula)\b|^(?:qual (?:e |a )?|como (?:esta|ta) )?(?:a )?(?:taxa de )?(?:ocupacao|lotacao)(?: d[aeo] agenda)?(?: (?:d[aeo] |pra |para |dessa |desta |nesta |nessa )?(?:hoje|amanha|depois de amanha|semana|mes|segunda|terca|quarta|quinta|sexta|sabado))?$|\bquem (?:esta|ta|estao|tao) (?:agendad|marcad)\w*|\b(?:agendad|marcad)[oa]s (?:d[aeo] |pra |para )?(?:hoje|amanha|depois de amanha|ontem|semana|segunda|terca|quarta|quinta|sexta|sabado)\b|\b(?:primeir|ultim)[oa] (?:paciente|atendimento|horario)\b|\bquem (?:chega|vem|entra) primeiro\b|\bquem e (?:o |a )?primeir[oa]\b|^(?:(?:quem sao )?(?:os )?)?proxim[oa]s (?:pacientes|atendimentos|horarios)(?: d[aeo] (?:hoje|amanha))?$|^(?:os |meus |nossos )?horarios (?:d[eo] |pra |para )?(?:hoje|amanha|depois de amanha|(?:na |no |essa |esta |da )?(?:semana|segunda|terca|quarta|quinta|sexta|sabado))\b|^o que (?:tem|temos|tenho|eu tenho|ficou|ficaram)(?: (?:marcad|agendad)[oa]s?)? (?:pra |para )?(?:hoje|amanha|depois de amanha|ontem|(?:na |no |essa |esta )?(?:semana|segunda|terca|quarta|quinta|sexta|sabado|domingo)|(?:dia )?\d{1,2}\/)/.test(t) && !/\b(agendar|agende|agenda[rs]?\b (?!d[aoe]\b)|marcar|marque|marca)\b/.test(t.replace(/\b(?:(?:na|da|minha|nossa) agenda|agenda (?:de|do|da))\b/g, ""))) {
    // "quem vem esse mês?", "quantos pacientes vieram esse mês?", "quem vem no mês passado?": o mês inteiro
    // (antes mostrava só a agenda de hoje). Só leitura.
    if (!data && /\bmes\b/.test(t) && !/\b(?:mes que vem|proximo mes)\b/.test(t)) return { tipo: "agenda", ...intervaloPadrao(t, hoje, 0), profissional: profAgenda };
    const ate = data?.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : (data?.data ?? hoje);
    return { tipo: "agenda", data: data?.data ?? hoje, ate, profissional: profAgenda };
  }
  // "nova paciente Maria", "novo paciente Pedro Souza" (sem data nem hora): a Respira não cria cadastro; leva ao
  // botão "Novo paciente" e sugere já marcar o horário com o nome (antes "não entendi")
  const novoSoNome = /^(?:(?:um|uma) )?(?:novo paciente|nova paciente|paciente novo|paciente nova) ((?:[a-z]+ ?){1,4})$/.exec(t);
  if (novoSoNome && !data && !hora && !/\b(?:agend\w*|marc\w*|encaix\w*|hoje|amanha|semana|mes)\b/.test(t)) {
    // "novo aluno de pilates Pedro": o serviço dito antes do nome não entra no nome (antes "de pilates pedro")
    return { tipo: "cadastrar_paciente", nome: (novoSoNome[1] ?? "").replace(/^(?:(?:de|do|da|pra|pro|para) )?(?:pilates|fisioterapia|fisio|rpg|avaliacao|reabilitacao|acupuntura|drenagem|massagem|hidroterapia)\b/, "").trim() };
  }
  // "paciente novo Pedro amanhã às 10h": agendar paciente novo sem o verbo (passa pelo cartão de Confirmar)
  const novoSemVerbo = /^(?:novo paciente|nova paciente|paciente novo|paciente nova) /.test(t) && Boolean(data || hora);
  if ((novoSemVerbo || /\b(agend\w*|marc\w*|encaix\w*)\b/.test(t)) && !/\b(quando|que horas|qual horario|em que horario|(?:esta|ta|tao|estao) (?:agendad|marcad)\w*)\b/.test(t)) {
    const novo = /\b(novo|nova) paciente\b|\bpaciente (novo|nova)\b/.test(t);
    // "marcar reavaliação da Ana", "agendar retorno do Joaquim": o tipo de consulta não entra no nome (antes o cartão
    // procurava a paciente "reavaliacao ana"); o serviço é escolhido no cartão
    const nome = limparNome(t.replace(/\b(agend\w*|marc\w*|encaix\w*|novo paciente|nova paciente|paciente novo|paciente nova|reavaliacao|retorno|revisao)\b/g, " ").replace(/\(?\d{2}\)?\s?9?\d{4}[ -]?\d{4}/g, " "), remover);
    // "Como está a agenda amanhã?", "Ver agenda amanhã", "Agenda amanhã à tarde": "agenda" é o substantivo, sem
    // paciente nem verbo de marcar; mostra a agenda (antes abria o cartão de AGENDAR sem paciente)
    if (!nome && !novo && /\bagenda\b/.test(t) && !/\b(?:agend(?:ar|e|em|amos)|marc\w*|encaix\w*)\b/.test(t)) {
      const ate = data?.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : (data?.data ?? hoje);
      return { tipo: "agenda", data: data?.data ?? hoje, ate, profissional: profAgenda };
    }
    return { tipo: "agendar", nome, novo, data: data?.data ?? null, hora: hora?.hora ?? null, servico, profissional, telefone: novo ? telefone : null };
  }
  if (/\b(agenda|atendimentos|pacientes de|quem (?:vem|tem))\b/.test(t)) {
    const ate = data?.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : (data?.data ?? hoje);
    return { tipo: "agenda", data: data?.data ?? hoje, ate, profissional: profAgenda };
  }
  if (/\b(quando|que horas|qual (?:o )?horario|em que (?:horario|dia)|horario d[aoe]|(?:vem|volta|retorna) (?:hoje|amanha|depois de amanha|essa semana|esta semana|quando)|proxim\w* (?:sessao|consulta|atendimento)|(?:esta|ta) (?:agendad|marcad)\w*)\b/.test(t)) {
    // "a Carla está agendada amanhã?": quando o nome é de um profissional, mostra a agenda dele
    const profPergunta = /^(?:(?:a|o) )?([a-z]+) (?:esta|ta) (?:agendad|marcad)\w*/.exec(t)?.[1];
    const profAchado = profPergunta ? acharNaLista(profPergunta, ctx.profissionais) : null;
    if (profAchado) return { tipo: "agenda", data: data?.data ?? hoje, ate: data?.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : (data?.data ?? hoje), profissional: profAchado };
    const nome = nomeLimpo(/\b(quando|que|horas|qual|horario|em|dia|proxim\w*|sessao|consulta|atendimento|esta|ta|agendad\w*|marcad\w*|vem|volta|retorna)\b/g);
    if (nome) return { tipo: "consultar_paciente", nome };
  }
  // "Como tá amanhã?", "Como vai ser sexta?", "Como fica o próximo dia útil?", "amanhã": só uma data (com ou sem
  // "como tá/fica/vai ser") é pedido de ver a agenda daquele dia (antes "não entendi")
  if (data && !hora && /^(?:como (?:ta|esta|fica|vai ser|vai ficar|sera|que ta|que esta))?(?: (?:o|a|no|na|pra|para|de|do|da|dia))*$/.test(t.replace(data.trecho, " ").replace(/\s+/g, " ").trim())) {
    const ate = data.semana ? somaDias(data.data, 6 - dow(data.data) || 6) : data.data;
    return { tipo: "agenda", data: data.data, ate, profissional: null };
  }
  // "mostrar a Alice", "ver o Joaquim": sem outro pedido reconhecido, abre a ficha (só leitura)
  // "me mostra a Ana", "me abre o João": com "me" na frente também (antes caía na ajuda)
  const verPaciente = /^(?:me )?(?:abr(?:a|e|ir)|mostr(?:a|e|ar)|ver|veja) (?:a |o )?(?:paciente )?([a-z][a-z ]+)$/.exec(t)?.[1];
  if (verPaciente && !/^(?:(?:os|as) )?(?:dados|informac\w*|infos?|historico|situacao|lembretes?|mensagens?|conversas?|leads?|relatorios?|configurac\w*|ajustes|equipe|meus?|minhas?|perfil|profissionais|servicos|pacotes|planos|contas|despesas|tarefas|notificac\w*)\b/.test(verPaciente) && limparNome(verPaciente, [])) return { tipo: "abrir", nome: limparNome(verPaciente, []) };
  return { tipo: "ajuda" };
}

// "atestado da Ana" → "Atestado": o tipo de documento pedido, com o nome usado em "+ Emitir documento…"
// (aba Documentos do paciente). null quando o texto não cita um tipo.
// Acha a etapa do CRM pelo que foi dito: "agendado" acha "Avaliação agendada", "fechado"/"ganho"/"virou paciente"
// acham "Fechou (paciente)", "perdida"/"desistiu" acham "Perdido", "conversando" acha "Em conversa". Antes só aceitava
// o nome quase exato, e "mover o lead Ana para agendado" (até o exemplo sugerido) respondia "Não achei a etapa".
export function acharEtapaCrm<E extends { nome: string; tipo: string; chave?: string | null }>(etapa: string, etapas: E[]): E | undefined {
  const alvo = norm(etapa).replace(/^(?:a|o|etapa|coluna) /, "");
  if (!alvo) return undefined;
  const nomes = etapas.map((e) => ({ e, n: norm(e.nome) }));
  const direto = nomes.find((x) => x.n === alvo) ?? nomes.find((x) => x.n.includes(alvo) || alvo.includes(x.n));
  if (direto) return direto.e;
  // a chave interna da etapa ("proposta", "qualificacao") também vale
  const porChave = etapas.find((e) => e.chave && norm(e.chave.replace(/_/g, " ")) === alvo);
  if (porChave) return porChave;
  if (/^(?:ganh\w*|fech\w*|conclu\w*|convert\w*|(?:virou )?paciente|matricul\w*)$/.test(alvo)) return etapas.find((e) => e.tipo === "ganho");
  if (/^(?:perd\w*|desist\w*)$/.test(alvo)) return etapas.find((e) => e.tipo === "perdido");
  const radical = (w: string) => w.slice(0, Math.min(w.length, 5));
  const palavras = alvo.split(" ").filter((w) => w.length >= 3 && !/^(?:de|da|do|em|na|no|para|pra)$/.test(w));
  if (!palavras.length) return undefined;
  return nomes.find((x) => palavras.every((w) => x.n.split(" ").some((p) => p.startsWith(radical(w)))))?.e;
}

export function tipoDocumentoPedido(texto: string): string | null {
  const t = norm(texto);
  if (/\bdeclaracao\b|\batestado de comparecimento\b/.test(t)) return "Declaração de comparecimento";
  if (/\batestado\b/.test(t)) return "Atestado";
  if (/\bencaminhamento\b/.test(t)) return "Encaminhamento";
  if (/\b(?:solicitacao|pedido) de exames?\b/.test(t)) return "Solicitação de exames";
  if (/\bparecer\b/.test(t)) return "Parecer fisioterapêutico";
  // "alta da Ana", "relatório de alta do Joaquim": o relatório de alta sai do modelo "Relatório fisioterapêutico"
  if (/\brelatorio fisioterapeutico\b|\blaudo\b|\balta\b/.test(t)) return "Relatório fisioterapêutico";
  if (/\btermo de uso de imagem\b/.test(t)) return "Termo de uso de imagem";
  if (/\btermo de consentimento\b/.test(t)) return "Termo de consentimento";
  if (/\borientacoes domiciliares\b/.test(t)) return "Orientações domiciliares";
  return null;
}

export const EXEMPLOS = [
  "O que você consegue fazer?",
  "Abra o Assistente Clínico",
  "Procure testes de ombro",
  "Abra as evoluções de Ana Silva",
  "Abra o acompanhamento de Ana Silva",
  "Atualizar telefone de Ana Silva",
  "Resumo do dia",
  "Mensagens agendadas",
  "Cadastrar lead",
  "Quais serviços?",
  "Agenda do próximo dia útil",
  "Check-in da Ana Silva",
  "Dar baixa na sessão da Ana",
  "Tem alguém atrasado hoje?",
  "Avisa a Ana que a aula de amanhã foi cancelada",
  "Quem está na clínica agora?",
  "Mensalidades vencendo",
  "Anamnese da Ana Silva",
  "Plano de tratamento da Ana Silva",
  "Lançar despesa",
  "Despesas do mês",
  "Gastei 80 com material",
  "Recibo da Ana Silva",
  "Gera o relatório financeiro",
  "Previsão de faturamento",
  "Sessões concluídas hoje",
  "Agenda de hoje",
  "Agenda de amanhã com Gabriel",
  "Agenda de amanhã à tarde",
  "Aulas de pilates amanhã",
  "Agenda do ano novo",
  "Agenda do carnaval",
  "Quem faltou no Natal?",
  "Horários livres na sexta",
  "Tenho vaga amanhã às 15h?",
  "Onde encaixo alguém amanhã?",
  "Qual dia é mais cheio?",
  "A agenda está folgada amanhã?",
  "A Ana Silva desistiu",
  "Quem está às 17h hoje?",
  "Em que horário está a Alice Silva?",
  "Agendar Joaquim Vilela quarta às 15h pilates",
  "Remarcar Alice Silva para sexta às 10h",
  "Marcar reposição da Alice amanhã às 10h",
  "A Alice tem crédito?",
  "A Alice pediu pra remarcar pra segunda às 9",
  "Cancelar Joaquim Vilela amanhã",
  "Tirar Ana Silva da agenda amanhã",
  "Adiar Ana Silva para segunda",
  "Bota a Ana amanhã às 15h",
  "Coloca a Ana às 10 amanhã",
  "Que dias a Ana vem?",
  "A Ana vem que dia?",
  "Quantos hoje?",
  "Onde fica o CRM?",
  "Confirmar presença da Alice amanhã",
  "Marcar falta do Joaquim hoje",
  "A Ana deu bolo",
  "Marcar presença da Alice hoje",
  "O que tem pra amanhã?",
  "Quem não confirmou amanhã?",
  "Quem faltou ontem?",
  "Pacientes faltosos",
  "Relatório de faltas do mês",
  "Recebi 150 da Alice no pix",
  "Agendar Joaquim toda quarta às 15h pilates por 4 semanas",
  "Telefone da Alice Silva",
  "Aniversariantes da semana",
  "Aniversariantes de janeiro",
  "Lembretes de amanhã",
  "Mandar lembrete pra Ana",
  "Abrir meu perfil",
  "Mandar mensagem para Alice: chego 10 min atrasado",
  "Quem está esperando resposta?",
  "Quem entrou em contato hoje?",
  "Leads da semana",
  "Mensalidades vencidas",
  "Como está o caixa hoje?",
  "Quem pagou hoje?",
  "Quem confirmou amanhã?",
  "Quanto falta receber?",
  "O que vence hoje?",
  "Quem desmarcou essa semana?",
  "Quanto recebemos no mês passado?",
  "Pacientes em atraso",
  "Quanto a clínica faturou ontem?",
  "Quem pediu horário?",
  "Pacientes sem retorno",
  "Quando a Alice veio pela última vez?",
  "Que dia a Alice volta?",
  "A Alice está agendada?",
  "Quem volta amanhã?",
  "Mudar a Alice pra quinta às 10h",
  "Mudar o lead Joaquim para agendado",
  "Próximo cliente",
  "Mostrar a Alice",
  "Quantas sessões a Alice tem?",
  "Lista de pacientes",
  "Quem chegou hoje?",
  "Próximos pacientes",
  "Paciente novo Pedro amanhã às 10h",
  "A Alice veio hoje?",
  "Quem tenho agora?",
  "Dados da Alice",
  "Fechamento do dia",
  "Horários da Alice",
  "Pagamentos de hoje",
  "Quais pacientes vêm amanhã?",
  "Documentos da Alice",
  "Atestado da Ana",
  "Declaração de comparecimento do Joaquim",
  "Frequência da Ana",
  "Tem horário amanhã de manhã?",
  "Mensagens para responder",
  "Pagamentos pendentes",
  "Histórico da Alice",
  "Escrever evolução da Alice",
  "Anota a evolução do Joaquim",
  "Quem falta chegar hoje?",
  "O que tenho à tarde?",
  "A Alice acabou de chegar",
  "Manda parabéns pra Alice",
  "Prescrever exercícios para a Alice",
  "Fazer avaliação do Joaquim",
  "Endereço da Alice",
  "Abrir conversa com a Alice",
  "Quem marcou pelo site?",
  "Evoluções pendentes",
  "A Alice já pagou?",
  "Alunos de amanhã",
  "Quantos atendimentos fizemos esse mês?",
  "Como foi o ano?",
  "Quem mais faltou esse ano?",
  "Quando é o próximo feriado?",
  "Feriados de janeiro",
  "Pacientes novos este mês",
  "Quantos pacientes ativos?",
  "Quanto custa o pilates?",
  "Tabela de preços",
  "Confirmar amanhã",
  "Voltar ao início",
  "Cadastrar paciente",
  "Qual o lucro do mês?",
  "Tem alguém atrasado no pagamento?",
  "Quais leads estão atrasados?",
  "O pacote da Alice acabou?",
  "Quais pacientes estão com o pacote acabando?",
  "Quanto caiu no pix hoje?",
  "Confirmar presenças de amanhã",
  "Qual paciente mais faltou?",
  "Quantos pacientes atendi esse mês?",
  "Mudar o número da Ana para 31 99999-0000",
  "Qual o plano da Ana?",
  "Quantos anos tem a Ana?",
  "Pacientes sem telefone",
  "Mudar o status do lead Ana para agendado",
  "Quem tem pacote vencido?",
  "Renovações do mês",
  "Pix de hoje",
  "Lotação de amanhã",
  "Débitos da Ana",
  "Quem tem pilates hoje?",
  "Presença da Ana",
  "Histórico de pagamentos da Ana",
  "Pagamento da Ana 200 pix",
  "Funil do CRM",
  "Saldo de hoje",
  "Alta da Ana",
];

const PALAVRAS_EXEMPLO = new Set(["a", "o", "as", "os", "de", "da", "do", "das", "dos", "e", "em", "na", "no", "pra", "para", "com", "que", "um", "uma", "me", "eu", "voce", "quem", "qual", "quais", "esta", "ta", "alice", "silva", "joaquim", "vilela", "pedro", "ana"]);

/** Exemplos mais parecidos com o pedido que a Respira não entendeu (por palavras em comum), para a resposta não virar uma lista enorme no celular. */
export function exemplosParecidos(texto: string, n = 6): string[] {
  const palavras = (s: string) => norm(s).split(" ").filter((p) => p.length > 2 && !PALAVRAS_EXEMPLO.has(p));
  const pedido = palavras(texto);
  const pontuados = EXEMPLOS.map((e, idx) => {
    const ex = palavras(e);
    const pontos = pedido.reduce((acc, p) => acc + (ex.some((w) => w === p) ? 2 : ex.some((w) => p.length > 3 && (w.startsWith(p.slice(0, 4)) || p.startsWith(w.slice(0, 4)))) ? 1 : 0), 0);
    return { e, idx, pontos };
  });
  const comPontos = pontuados.filter((x) => x.pontos > 0).sort((x, y) => y.pontos - x.pontos || x.idx - y.idx).map((x) => x.e);
  const base = ["Resumo do dia", "Agenda de hoje", "Horários livres na sexta", "Quem está esperando resposta?", "Quem pagou hoje?", "Mostrar a Alice"];
  return [...new Set([...comPontos, ...base])].slice(0, n);
}

/** "mês passado" / "mês anterior": do dia 1 ao último dia do mês anterior. */
function mesPassado(hoje: string): { data: string; ate: string } {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  const [a, m] = mes === 1 ? [ano - 1, 12] : [ano, mes - 1];
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const base = `${a}-${String(m).padStart(2, "0")}-`;
  return { data: `${base}01`, ate: `${base}${String(ultimo).padStart(2, "0")}` };
}
const MES_PASSADO = /\bmes (passado|anterior|retrasado)\b/;
/** "semana passada", "semana anterior": a semana de segunda a domingo antes desta (antes eram os últimos 7 dias). */
const SEMANA_PASSADA = /\bsemana (passada|anterior)\b/;
function semanaPassada(hoje: string): { data: string; ate: string } {
  const seg = somaDias(hoje, -((dow(hoje) + 6) % 7) - 7);
  return { data: seg, ate: somaDias(seg, 6) };
}
const ddmm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const rotuloSemanaPassada = (hoje: string) => { const s = semanaPassada(hoje); return `na semana passada (${ddmm(s.data)} a ${ddmm(s.ate)})`; };

/** "faturamento do ano", "quanto entrou em 2025", "receita do ano passado": o ano inteiro (o atual vai até hoje). */
function anoCitado(t: string, hoje: string): { data: string; ate: string; rotulo: string } | null {
  const atual = Number(hoje.slice(0, 4));
  const num = /\b(20\d\d)\b/.exec(t)?.[1];
  const ano = /\bano (passado|anterior)\b/.test(t) ? atual - 1
    : num && Number(num) <= atual ? Number(num)
    : /\b(?:ano|anual)\b/.test(t) && !/\bano que vem\b/.test(t) ? atual
    : null;
  if (ano === null) return null;
  const rotulo = ano === atual ? "este ano" : ano === atual - 1 && !num ? "no ano passado" : `em ${ano}`;
  return { data: `${ano}-01-01`, ate: ano === atual ? hoje : `${ano}-12-31`, rotulo };
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Recebimentos são sempre no passado: "dia 5 de dezembro" já passou não vira o ano que vem. */
function diaPassado(d: string, hoje: string, trecho = ""): string {
  if (d <= hoje) return d;
  // "quem faltou dia 2?" no fim do mês: o dia 2 DESTE mês (extrairData pulou para o mês que vem)
  if (/^dia \d{1,2}$/.test(trecho)) {
    const ant = `${d.slice(5, 7) === "01" ? Number(d.slice(0, 4)) - 1 : d.slice(0, 4)}-${d.slice(5, 7) === "01" ? "12" : String(Number(d.slice(5, 7)) - 1).padStart(2, "0")}${d.slice(7)}`;
    if (ant <= hoje) return ant;
  }
  // "quem faltou no carnaval?", "quanto recebi na sexta-feira santa?": a do ano anterior (a data muda a cada ano;
  // e "sexta-feira santa" não pode cair na regra de "a última sexta")
  const movel = MOVEIS[FERIADO_NOMES.find(([re]) => re.test(FERIADO_POR_NOME.exec(trecho)?.[1] ?? ""))?.[1] ?? ""];
  if (movel !== undefined) return somaDias(pascoa(Number(d.slice(0, 4)) - 1), movel);
  // "quem faltou sexta?", "quanto recebi segunda?": a última sexta/segunda (antes a do ano passado ou a próxima)
  if (/\b(?:domingo|segunda|terca|quarta|quinta|sexta|sabado)\b/.test(trecho) && !/\bproxim/.test(trecho) && somaDias(d, -7) <= hoje) return somaDias(d, -7);
  // "quem faltou no Natal?" em junho: o Natal passado
  if (FERIADO_POR_NOME.test(trecho)) return `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;
  if (d.slice(0, 4) === hoje.slice(0, 4)) return d;
  const antes = `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;
  return antes <= hoje ? antes : d;
}

/** "quanto faturamos em novembro?": o mês citado inteiro, no passado (um mês depois do atual é do ano anterior). */
function mesCitado(t: string, hoje: string): { data: string; ate: string; rotulo: string } | null {
  const nome = Object.keys(MESES).find((m) => new RegExp(`\\b${m}\\b`).test(t));
  if (!nome) return null;
  const m = MESES[nome];
  const anoAtual = Number(hoje.slice(0, 4));
  const ano = /\b(?:20\d\d)\b/.exec(t) ? Number(/\b(20\d\d)\b/.exec(t)![1]) : m > Number(hoje.slice(5, 7)) ? anoAtual - 1 : anoAtual;
  const base = `${ano}-${String(m).padStart(2, "0")}-`;
  const ultimo = String(new Date(Date.UTC(ano, m, 0)).getUTCDate()).padStart(2, "0");
  return { data: `${base}01`, ate: `${base}${ultimo}`, rotulo: `em ${NOMES_MES[m - 1]}${ano !== anoAtual ? ` de ${ano}` : ""}` };
}

function intervaloPadrao(t: string, hoje: string, padraoDias: number): { data: string; ate: string } {
  const d = extrairData(t, hoje);
  if (MES_PASSADO.test(t)) return mesPassado(hoje);
  if (/\bmes\b/.test(t)) {
    const ano = Number(hoje.slice(0, 4));
    const mes = Number(hoje.slice(5, 7));
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return { data: `${hoje.slice(0, 8)}01`, ate: `${hoje.slice(0, 8)}${String(ultimo).padStart(2, "0")}` };
  }
  if (d?.semana) return { data: hoje, ate: somaDias(hoje, 6) };
  if (d) return { data: d.data, ate: d.data };
  return { data: hoje, ate: somaDias(hoje, padraoDias) };
}

/** Palavras que pedem um período em vez do padrão: semana, mês (pelo nome também) ou ano. */
const PERIODO_CITADO = /\b(?:semana|mes|ano(?! que vem)|20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/;

/** Período olhando para trás: semana = últimos 7 dias, mês = do dia 1 até hoje, mês passado inteiro, ou o dia citado. */
function periodoPassado(t: string, hoje: string, data: ReturnType<typeof extrairData>): { data: string; ate: string } {
  if (MES_PASSADO.test(t)) return mesPassado(hoje);
  if (SEMANA_PASSADA.test(t)) return semanaPassada(hoje);
  if (data?.semana && data.data > hoje) return { data: data.data, ate: somaDias(data.data, 6) };
  if (data?.semana || /\bsemana\b/.test(t)) return { data: somaDias(hoje, -6), ate: hoje };
  // "quem faltou em novembro?", "cancelamentos de outubro": o mês citado (até hoje, se for o atual)
  const mes = data ? null : mesCitado(t, hoje);
  if (mes) return { data: mes.data, ate: mes.ate < hoje ? mes.ate : hoje };
  if (/\bmes\b/.test(t)) return { data: `${hoje.slice(0, 8)}01`, ate: hoje };
  // "quem mais faltou esse ano?", "faltas de 2025": o ano citado (o atual até hoje)
  const ano = data ? null : anoCitado(t, hoje);
  if (ano) return { data: ano.data, ate: ano.ate };
  // "quem faltou no Natal?", "quem cancelou dia 25/12?": a data já passada (antes ia para o ano que vem)
  // "desmarcações de amanhã" continua sendo amanhã
  const d = data && /\b(?:amanha|proxim\w*|que vem)\b/.test(data.trecho) ? data.data : diaPassado(data?.data ?? hoje, hoje, data?.trecho);
  return { data: d, ate: d };
}

/** Comandos de pacientes, WhatsApp, CRM, financeiro, presença e resumo. null = seguir para agenda/agendar. */
function entenderExtra(original: string, t: string, hoje: string, ctx: { servicos: string[]; profissionais: string[] }): Intencao | null {
  const data = extrairData(t, hoje);
  const nome = (re: RegExp) => limparNome(t.replace(re, " ").replace(/\s+/g, " "), [data?.trecho ?? ""]);

  // "quanto custa o pilates?", "preço da fisioterapia", "tabela de preços", "valores dos serviços": mostra os serviços
  // ativos com valor e duração (só leitura; antes "não entendi"). Com complemento, ele precisa ser um serviço
  // cadastrado ou uma palavra genérica (sessão, aula, avaliação…); "valor recebido hoje" e "valor da sessão da Ana"
  // seguem para os outros comandos.
  // "quais serviços?", "serviços da clínica", "que serviços vocês oferecem?": a tabela de serviços e preços
  // (antes "não entendi"; "quais os serviços" já funcionava)
  if (/^(?:e )?(?:(?:quais|que) (?:sao )?(?:os )?servicos|(?:os )?servicos (?:d[ae]|da|na) clinica|(?:os )?servicos (?:cadastrados|disponiveis|oferecidos))(?: (?:temos|tem|tenho|a gente tem|oferecemos|fazemos|(?:voces|a clinica) (?:tem|oferece|oferecem|faz|fazem)|cadastrados|disponiveis|oferecidos|existem|ha))?(?: (?:aqui|na clinica|hoje))?$/.test(t)) {
    return { tipo: "precos", servico: null };
  }
  const preco = /^(?:(?:me )?(?:mostr(?:a|e|ar)|diga|diz|fala|passa|ver|quero ver|abr(?:e|a|ir)) )?(?:(?:a |os |as )?(?:tabela|lista) de (?:precos|valores|servicos)|(?:os |as )?(?:precos|valores)|quais (?:sao )?os (?:precos|valores|servicos)(?: (?:da clinica|que (?:voces|a clinica) (?:tem|oferece|oferecem)))?|quanto (?:custa|custam|sai|fica|e)|qual (?:e )?o (?:valor|preco)|(?:o )?(?:valor|preco))(?: (?:d[oa]s?|de|um|uma|o|a|os|as))?(?: (.+?))?$/.exec(t);
  if (preco) {
    const resto = (preco[1] ?? "").replace(/^(?:d[oa]s?|de|um|uma|o|a|os|as) /, "").trim();
    const generico = /^(?:(?:cada |uma |a )?(?:sessao|sessoes|aula|aulas|avaliacao|consulta|atendimento|atendimentos|servicos?|clinica)(?: (?:de|do|da|na clinica|aqui))?)$/;
    const servico = resto ? acharNaLista(resto, ctx.servicos) : null;
    const so = resto.replace(/^(?:(?:a |uma )?(?:sessao|aula|avaliacao|consulta|atendimento) (?:de|do|da) )/, "");
    const bateServico = servico && norm(so).split(" ").every((w) => norm(servico).split(" ").includes(w) || ["de", "do", "da"].includes(w) || w === palavraChave(servico));
    // "quanto custa a avaliação?" com um serviço cadastrado chamado "Avaliação": mostra esse serviço (antes a
    // palavra genérica "avaliação" escondia o serviço e abria a tabela inteira).
    if (servico && norm(resto).replace(/^(?:a|uma|o|um) /, "") === norm(servico)) return { tipo: "precos", servico };
    if (!resto || generico.test(resto)) return { tipo: "precos", servico: null };
    if (servico && bateServico) return { tipo: "precos", servico };
  }

  // "quantos pacientes ativos?", "total de pacientes ativos": contagem de cadastros ativos (só leitura; antes
  // "quantos pacientes ativos" caía na agenda do dia e "pacientes ativos" em "não entendi").
  if (/^(?:(?:me )?mostr(?:a|e|ar) (?:os |as )?|(?:quero )?ver (?:os |as )?)?(?:quant[oa]s |total de |numero de |(?:a )?(?:lista|relacao) (?:de |dos |das )?)?(?:pacientes|alunos|alunas|cadastros) ativ[oa]s\b|^quant[oa]s (?:pacientes|alunos|alunas) (?:estao|tao|sao|temos|tenho|a clinica tem|tem a clinica)(?: ativ[oa]s)?(?: (?:na clinica|ao todo|no total|cadastrad[oa]s))?$|^quant[oa]s (?:pacientes|alunos|alunas) (?:a gente tem|nos temos|eu tenho)\b|^(?:(?:o )?total|(?:o )?numero|quantidade) de (?:pacientes|alunos|alunas|cadastros)(?: (?:cadastrad[oa]s|da clinica|no sistema|ao todo))?$|^quant[oa]s (?:pacientes|alunos|alunas|cadastros) (?:cadastrad[oa]s|no sistema|ao todo|na clinica)$/.test(t)
    && !/\b(?:agend\w*|marc\w*|vem|veio|atend\w*|hoje|amanha|ontem|semana)\b/.test(t)) return { tipo: "pacientes_ativos" };
  // "quantos pacientes tem?", "quantos alunos a gente atende?", "quantos pacientes eu atendo?": total de cadastros
  // ativos (antes mostrava a agenda de hoje). Com dia ("quantos pacientes tem hoje?") segue sendo a agenda.
  if (/^quant[oa]s (?:pacientes|alunos|alunas) (?:tem|ha|existem|a gente atende|nos atendemos|atendemos|eu atendo|a clinica atende)(?: (?:na clinica|ao todo|no total|no momento|atualmente))?$/.test(t)) return { tipo: "pacientes_ativos" };

  // "pacientes sem telefone", "quem não tem telefone?", "alunos sem whatsapp cadastrado": lista os cadastros ativos sem
  // telefone (só leitura). Antes abriam o cartão de telefone de uma paciente "sem" ou "quem nao".
  if (/^(?:(?:me )?mostr(?:a|e|ar) |(?:quero )?ver |lista(?:r)? (?:de |dos |das )?)?(?:(?:os |as )?(?:pacientes|alunos|alunas|cadastros|fichas)(?: ativ[oa]s)? (?:sem|que nao tem|que estao sem|que tao sem)|quem (?:nao tem|esta sem|ta sem)|quais (?:pacientes|alunos|cadastros) (?:nao tem|estao sem))(?: (?:o |um |nenhum ))?(?: ?(?:telefone|celular|numero|whatsapp|whats|zap|contato))(?: (?:cadastrad[oa]|preenchid[oa]|no cadastro))?$/.test(t)) return { tipo: "sem_telefone" };

  // "pacientes novos esse mês", "quem começou essa semana?", "cadastros novos": pacientes cadastrados no período
  // (só leitura; antes "não entendi"). Sem período: o mês atual.
  if ((/\b(?:pacientes|alunos|alunas) nov[oa]s\b|\bnov[oa]s (?:pacientes|alunos|alunas|cadastros)\b|\bcadastros? (?:nov[oa]s?|recentes)\b|^quem (?:comecou|comecaram|se cadastrou|foi cadastrad[oa]|foram cadastrad[oa]s)\b|^quant[oa]s (?:pacientes )?(?:comecaram|se cadastraram|foram cadastrad[oa]s)\b/.test(t)
    // "tem paciente novo?", "chegou aluno novo essa semana?", "entrou paciente nova?" (antes "não entendi"/cartão de presença vazio)
    || /^(?:tem|teve|chegou|chegaram|entrou|entraram|ha|houve) (?:algum |alguma )?(?:pacientes?|alunos?|alunas?) nov[oa]s?(?: (?:hoje|ontem|(?:essa|esta|nessa|nesta|na) semana|(?:esse|este|nesse|neste|no) mes))?$/.test(t)
    // "quem é novo esse mês?", "quem são os novos?", "quem entrou/chegou essa semana?" (antes "não entendi" ou a
    // agenda de hoje)
    || /^(?:e )?quem (?:e|sao) (?:o |a |os |as )?nov[oa]s?(?: (?:aqui|na clinica|no pilates|na fisio))?(?: (?:hoje|ontem|(?:essa|esta|nessa|nesta|na) semana|(?:esse|este|nesse|neste|no) mes))?$/.test(t)
    || /^(?:e )?quem (?:chegou|chegaram|entrou|entraram) (?:de novo |novo |nova )?(?:(?:essa|esta|nessa|nesta|na) semana|(?:esse|este|nesse|neste|no) mes)$/.test(t)
    // "último paciente cadastrado", "quem foi o último cadastro?", "últimos alunos que entraram" (antes a agenda de hoje)
    || /^(?:(?:qual|quem) (?:foi |e |foram |sao )?)?(?:o |a |os |as )?(?:ultim[oa]s?|mais recentes?) (?:cadastros?|(?:pacientes?|alunos?|alunas?) (?:cadastrad[oa]s?|que (?:entrou|entraram|se cadastrou|se cadastraram|chegou|chegaram|foi cadastrad[oa]|foram cadastrad[oa]s)))$/.test(t))
    && !/\b(?:agend\w*|marc\w*|encaix\w*|cadastr(?:ar|e|a))\b/.test(t)) {
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: `${hoje.slice(0, 8)}01`, ate: hoje };
    return { tipo: "pacientes_novos", ...p };
  }

  // "tem buraco na agenda amanhã?", "brechas na agenda da Ana": horários livres (só leitura; antes abria o
  // cartão de AGENDAR um paciente chamado "buraco")
  // "qual o horário mais vazio?", "qual horário tem vaga amanhã?", "tem horário vago hoje?" (antes buscava o paciente
  // "mais vazio"/"não entendi")
  if (/^(?:qual|quais) (?:e )?(?:o |os )?(?:horarios?|periodos?|turnos?) (?:(?:mais )?(?:vazios?|livres?|tranquilos?|folgados?)|(?:tem|com|que tem|que tao|que estao|que esta|ta|esta) (?:vagas?|livres?|vazios?))\b|^(?:tem|ainda tem|sobrou|sobraram) (?:algum |alguns )?horarios? (?:vagos?|vazios?|disponiveis?)\b/.test(t)) {
    return { tipo: "livres", data: data?.data ?? hoje, profissional: acharNaLista(t, ctx.profissionais, ""), servico: acharNaLista(t, ctx.servicos) };
  }
  // "amanhã tá cheio?", "a semana que vem está lotada?", "sexta à tarde tá tranquila?": horários livres do dia
  // (só leitura; antes "não entendi"). Igual a "a agenda tá cheia amanhã?".
  if (data && /^(?:e )?(?:(?:o|a) )?(?:dia )?(?:de )?(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|semana(?: que vem)?|proxima semana|essa semana|esta semana)(?: feira)?(?: (?:de manha|a tarde|a noite))? (?:(?:esta|ta|fica|vai estar|estara|vai ficar|tah) )?(?:muito |bem |tao )?(?:vazi[oa]|cheia|cheio|lotad[ao]|apertad[ao]|tomad[ao]|folgad[ao]|tranquil[ao]|corrid[ao]|puxad[ao]|livre)$/.test(t)) {
    const turno = extrairTurno(t);
    return { tipo: "livres", data: data.data, profissional: null, servico: null, ...(turno ? { turno } : {}) };
  }
  if (/\b(?:buracos?|brechas?|janelas?|espacos?|horarios? sobrando) (?:na|da|de) agenda\b|\bagenda (?:tem|com) (?:algum |alguma )?(?:buraco|brecha|espaco|janela)\b/.test(t)) {
    return { tipo: "livres", data: data?.data ?? hoje, profissional: acharNaLista(t, ctx.profissionais, ""), servico: acharNaLista(t, ctx.servicos) };
  }

  // "pendências", "o que tenho pendente?", "o que falta resolver hoje?": o resumo do dia já lista pedidos,
  // conversas esperando, tarefas do CRM atrasadas e mensalidades vencidas (antes caía em "não entendi")
  // "o que tenho pra fazer hoje?", "o que temos pra resolver?" também (antes "não entendi")
  // "ver pendências", "me mostra as pendências", "tarefas de hoje", "minhas tarefas do dia" também (antes "ver
  // pendências" procurava uma paciente chamada "pendencias" e "tarefas de hoje" dava "não entendi")
  if (/^(?:(?:ver|veja|mostra|mostrar|mostre|me mostra|abrir|abre|abra|quero ver|checar|conferir|confere) )?(?:quais (?:sao )?(?:as )?|minhas |nossas |as |tem )?pendencias(?: d[eo] (?:hoje|dia|amanha))?$|^(?:(?:ver|veja|mostra|me mostra|quais (?:sao )?) )?(?:as |minhas |nossas )?tarefas (?:de hoje|do dia|de amanha|pra hoje|para hoje|pra amanha|para amanha)$|^(?:(?:ver|veja|mostra|me mostra|quais (?:sao )?) )?(?:as )?(?:minhas|nossas) tarefas$|^o que (?:eu )?(?:tenho|temos|tem|esta|ta|ficou) (?:de )?pendente\b|^o que (?:ainda )?falta (?:fazer|resolver)\b|^o que (?:eu )?(?:tenho|temos|tem|preciso|precisamos) (?:pra|para|de|a)? ?(?:fazer|resolver)(?: (?:hoje|agora|ainda|amanha))?$/.test(t)) {
    return { tipo: "resumo", data: data?.data ?? hoje };
  }
  // "meu dia", "como vai ser meu dia?", "como fica o meu dia amanhã?", "meu dia de hoje": o resumo do dia (antes "meu
  // dia" abria a ajuda e "como vai ser meu dia?" caía em "não entendi")
  if (/^(?:e )?(?:(?:como (?:vai ser|vai ficar|fica|sera|esta|ta) )?(?:o )?meu dia|como (?:vai ser|vai ficar|fica|sera) (?:o )?dia)(?: (?:de )?(?:hoje|amanha|depois de amanha))?$/.test(t)) {
    return { tipo: "resumo", data: data?.data ?? hoje };
  }
  // "como vai ser amanhã?", "como fica sexta?", "e amanhã, como vai ser?": a agenda daquele dia (só leitura;
  // antes "não entendi")
  if (/^(?:e )?como (?:vai ser|vai ficar|fica|sera) (?:o dia )?(?:de )?(?:amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)(?: feira)?$|^(?:e )?(?:amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)(?: feira)? como (?:vai ser|vai ficar|fica)$/.test(t) && data) {
    return { tipo: "agenda", data: data.data, ate: data.data, profissional: null };
  }

  // Resumo
  if (/^(bom dia|boa tarde|boa noite|ola|oi|feliz natal|boas festas|feliz ano novo|bom ano|feliz pascoa|boa pascoa|bom carnaval)\b|\bresumo\b|\bcomo (esta|ta|foi) (o |meu )?dia\b|^como (?:foi|esta|ta|estamos|vai|anda) (?:o dia )?(?:de )?hoje$|\bpanorama\b|\b(?:fechamento|relatorio|balanco) d[oa] dia\b|^(?:o )?(?:fechamento|relatorio|balanco) (?:de )?(?:hoje|ontem|anteontem)$/.test(t)) return { tipo: "resumo", data: data?.data ?? hoje };

  // WhatsApp
  // "link do portal da Ana", "gerar acesso ao portal do Joaquim": o link do portal de exercícios é gerado na
  // prescrição do paciente; abre lá (antes mandava o link de AGENDAMENTO para um paciente chamado "portal ana")
  // "mandar link de exercícios para a Alice": o link dos exercícios é o do portal (antes mandava o link de
  // AGENDAMENTO para um paciente chamado "exercicios alice")
  if ((/\bportal\b/.test(t) || (/\blink\b/.test(t) && /\bexercicios?\b/.test(t))) && /\b(link|acesso|mand\w*|envi\w*|ger\w*|liber\w*)\b/.test(t)) {
    const n = nome(/\b(link|portal|acesso|ao|exercicios?|mand\w*|envi\w*|ger\w*|liber\w*|cri\w*)\b/g);
    if (n) return { tipo: "abrir_aba_paciente", aba: "assistente", painel: "exercicios", nome: n };
  }
  // "manda o link da anamnese para a Ana", "link da ficha de avaliação do João": não existe formulário para o
  // paciente preencher; abre a aba Avaliações do paciente (só navegação). Antes preparava o envio do link de
  // AGENDAMENTO para um paciente chamado "anamnese ana".
  if (/\blink\b/.test(t) && /\b(?:anamnese|ficha|avaliacao|questionario)\b/.test(t)) {
    const n = nome(/\b(link|anamnese|ficha|fichas|avaliacao|questionario|inicial|mand\w*|envi\w*|pass\w*|ger\w*|cri\w*)\b/g);
    if (n) return { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: n };
  }
  // "link da Ana", "passa o link pra Ana", "link de agendamento do João": mesmo cartão de Confirmar do envio do link
  // (antes "link da Ana" caía em "não entendi" e "passa o link pra Ana" abria o cartão de REMARCAR sem paciente)
  if (/\blink\b/.test(t) && (/\b(agend\w*|mand\w*|envi\w*|pass\w*)\b/.test(t) || /^(?:o )?link (?:de agendamento )?(?:d[ao]|pr[ao]|para(?: a| o)?) \w/.test(t) && !/^(?:o )?link (?:de agendamento )?(?:d[ao]|pr[ao]|para(?: a| o)?) (?:site|agenda|sistema|clinica|instagram|whatsapp|zap|pagina|app|aplicativo|formulario|google|maps|endereco|pix)\b/.test(t))) {
    const n = nome(/\b(link|agendamento|agendar|agenda|online|mand\w*|envi\w*|pass\w*)\b/g);
    if (n || /\b(agend\w*|mand\w*|envi\w*)\b/.test(t)) return { tipo: "link", nome: n };
  }
  // "me lembra de ligar pra Ana amanhã", "lembrete pra amanhã ligar pra Ana", "lembrar de retornar o Joaquim": a Respira
  // não guarda lembretes pessoais; mostra o contato com o botão Ligar (só leitura). Antes preparava o lembrete de
  // WhatsApp para um paciente "ligar ana" ou para todos os pacientes de amanhã.
  const lembrarLigar = /^(?:(?:me |nos )?(?:lembr(?:ar|a|e)|lembretes?)(?: (?:me|pra mim|para mim))?(?: (?:pra|para) (?:hoje|amanha|depois de amanha))?(?: (?:de|pra|para|que (?:tenho|preciso) (?:de )?))? )(?:ligar|telefonar|retornar(?: a ligacao)?) (?:(?:pra|para|pro|ao|a|o|à) )?(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?)(?: (?:hoje|amanha|depois de amanha|(?:de |a |à )?(?:manha|tarde|noite)|mais tarde|(?:na |no )?(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?: feira)?))*$/.exec(t)?.[1];
  if (lembrarLigar && !/\b(?:todos|todas|todo mundo|pacientes|alunos|leads?|clinica|eu|mim|voce|quem)\b/.test(lembrarLigar)) {
    const n = limparNome(lembrarLigar, []);
    if (n) return { tipo: "telefone", nome: n };
  }
  // "lembretes de amanhã", "quem recebe lembrete amanhã?": prepara o envio (sempre pelo cartão de Confirmar,
  // que mostra quem recebe e quem fica de fora); antes não era entendido
  // "mandar lembrete pra Ana", "lembrar o Joaquim do horário": lembrete só do próximo horário desse paciente
  // (antes preparava o lembrete para TODOS os pacientes de amanhã); passa pelo cartão de Confirmar
  // "lembrete da Ana", "o lembrete do Joaquim": o mesmo lembrete do próximo horário desse paciente (antes "não entendi")
  const lembreteDe = /^(?:(?:(?:envi|mand|dispar)\w* (?:o |um |uns )?)?lembretes? (?:para|pra|pro|ao) (?:(?:a|o) )?|lembr(?:ar|a|e) (?:a|o) |(?:o )?lembretes? d[ao] )(?:paciente )?([a-z][a-z ]*?)(?: (?:do|da|de|sobre|que tem|que ela tem|que ele tem) (?:o |a |seu |sua )?(?:horario|consulta|sessao|atendimento|aula|pilates|fisio\w*)\b.*| (?:de |do )?(?:hoje|amanha|depois de amanha))?$/.exec(data ? t.replace(data.trecho, " ").replace(/\s+/g, " ").trim() : t)?.[1];
  if (lembreteDe && !/\b(?:todos|todas|todo mundo|mundo|pacientes|alunos|geral|galera|pessoal|turma|hoje|amanha|semana|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo|mim|me|eu|gente|nos|voce|pilates|fisioterapia|rpg|clinica|grupo|whatsapp|zap)\b/.test(lembreteDe)) {
    const n = limparNome(lembreteDe, []);
    if (n) return { tipo: "lembretes", data: data?.data ?? hoje, nome: n };
  }
  if (/\b(envi\w*|mand\w*|dispar\w*)\b.*\blembretes?\b/.test(t) || /^(?:os )?lembretes? (?:d[eo]|para|pra) /.test(t) || /^quem (?:recebe|vai receber|recebera) (?:o )?lembretes?\b/.test(t)
    // "quais lembretes saem amanhã?", "lembretes que vão sair amanhã": mesma prévia (antes "não entendi")
    || /^(?:quais |que )?(?:os )?lembretes? (?:que )?(?:saem|sai|vao sair|vai sair|serao enviados|vao ser enviados)\b/.test(t)) {
    return { tipo: "lembretes", data: data?.data ?? somaDias(hoje, 1) };
  }
  // "quem mandou mensagem?", "quem mandou mensagem e não respondemos?": conversas esperando resposta (só leitura;
  // antes abria o cartão de ENVIAR mensagem sem destinatário)
  if (/^quem (?:me |nos |te )?(?:mandou|enviou|escreveu|mandaram|enviaram|escreveram)\b/.test(t)) return { tipo: "crm_esperando" };
  // "quem respondeu no WhatsApp?", "quem chamou no zap?", "quem falou com a gente hoje?": conversas esperando resposta
  // (antes procurava o telefone de um paciente chamado "quem respondeu")
  if (/^quem (?:me |nos |te )?(?:respondeu|responderam|chamou|chamaram|falou|falaram|ligou|ligaram)(?: (?:com a gente|com a clinica|com voce|comigo))?(?: (?:no|pelo) (?:whatsapp|whats|zap|crm))?(?: (?:hoje|agora|ai|ainda))?$/.test(t)) return { tipo: "crm_esperando" };
  // "avisa a Ana que a aula foi cancelada", "fala pro João que amanhã não tem aula", "diga à Maria que chego 10 min
  // atrasada": mensagem com Confirmar (antes abria o cartão de DESMARCAR o paciente "avisa ana foi" ou "não entendi")
  const avisoQue = /^(?:respira[, ]*)?(?:por favor[, ]*)?(?:avis(?:a|e|ar)\s+(?:(?:a|o|à|ao|para|pra|pro)\s+)?|(?:fal(?:a|e|ar)|diz|diga|dizer)\s+(?:para|pra|pro|ao|à)\s+(?:(?:a|o)\s+)?)(?!(?:todos|todas|todo mundo|geral|eles|elas|mim)\b)([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,3}?)\s+que\s+([\s\S]+)$/i.exec(original.trim());
  if (avisoQue?.[1] && avisoQue[2] && !/^(?:quem|alguem|ninguem|paciente|pacientes)$/i.test(norm(avisoQue[1]))) {
    return { tipo: "mensagem", nome: norm(avisoQue[1]).replace(/^(?:a|o) /, ""), texto: avisoQue[2].trim() };
  }
  // "avisa a Ana" (sem o recado): abre a mensagem para a Ana e a Respira pergunta o que escrever, como em
  // "mandar mensagem pra Ana" (antes "não entendi")
  const avisoSo = avisoSemRecado(t);
  if (avisoSo) return { tipo: "mensagem", nome: avisoSo, texto: "" };
  if (/\b(mand\w*|envi\w*|escrev\w*)\b.*\b(mensagem|msg|whats\w*|zap)\b/.test(t) || /^(mand\w*|envi\w*) (para|pra|pro) /.test(t)
    // "mensagem pra Ana: chego em 10 min" (sem o verbo): mesmo cartão de Confirmar (antes "não entendi")
    || /^(?:uma )?(?:mensagem|msg) (para|pra|pro) (?!(?:a )?respira\b)[a-z]/.test(t)) {
    const m = separarMensagem(original);
    return { tipo: "mensagem", nome: norm(m.nome), texto: m.texto };
  }

  // Financeiro
  // "receber da Ana 200 em dinheiro", "receba 150 da Ana": também registra pagamento (cartão de Confirmar)
  // "anota um pagamento da Ana de 100": também (antes "não entendi")
  if (/\b(registr\w*|lanc\w*|anot\w*) (o |um )?pagamento\b|\b(recebi|recebemos) (de|da|do)\b|^(?:receber|receba|recebe)\b.*\d|\b(recebi|recebemos) (r )?\d|\bpagou\b.*\d/.test(t)
    // "lança 150 da Ana no pix", "anota 80 reais do João", "a Ana acertou 200 no cartão", "a Ana fez um pix de 150",
    // "caiu o pix da Ana de 150": também registra pagamento com Confirmar (antes "não entendi")
    || /^(?:lanc\w*|anot\w*|registr\w*) (?:r )?\d{1,5}(?:[., ]\d{1,2})? (?:(?:reais|real) )?(?:da|do|de)\b/.test(t)
    || /\bacert(?:ou|aram) (?:(?:mais|uns|com a gente|comigo) )?(?:r )?\d+(?![\dh:])|\bfez (?:um )?pix\b.*\d|\bcaiu (?:o )?pix\b.*\d/.test(t)
    // "pagamento da Ana 200 pix", "pagamento do Joaquim de 150 no cartão": também (antes "não entendi")
    || /^(?:o |um )?pagamento (?:d[aoe]) [a-z][a-z ]*?(?: de)? (?:r )?\d{1,5}(?:[., ]\d{1,2})?\b/.test(t)
    // "pix da Ana 150", "pix de 150 da Ana", "dinheiro do Joaquim 80": também registra pagamento com Confirmar (antes "não entendi")
    || /^(?:o |um )?(?:pix|dinheiro) (?:d[aoe]) [a-z][a-z ]*?(?: de)? (?:r )?\d{1,5}(?:[., ]\d{1,2})?(?: reais)?$/.test(t)
    || /^(?:um )?pix de (?:r )?\d{1,5}(?:[., ]\d{1,2})?(?: reais)? (?:d[aoe]) [a-z][a-z ]*$/.test(t)) {
    // valor lido do texto original para manter os centavos ("R$ 80,50")
    const v = /(?:r\$ ?)?(\d{1,5}(?:[.,]\d{1,2})?)(?: ?(?:reais|real|r\$))?/i.exec(original.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " "));
    const forma = FORMAS.find(([re]) => re.test(t))?.[1] ?? null;
    return {
      tipo: "pagamento",
      nome: limparNome(t.replace(/\b(registr\w*|lanc\w*|anot\w*|pagamento|recebi|recebemos|receber|receba|recebe|pagou|acertou|acertaram|fez|caiu|reais|real|r)\b/g, " ").replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " ").replace(/\d+([.,]\d+)?/g, " "), []),
      valor: v?.[1] ? Number(v[1].replace(",", ".")) : null,
      forma,
    };
  }
  // "quem pagou hoje", "quem já pagou ontem": recebido do dia, com a lista de quem pagou
  if (/\bquem (ja )?pag(ou|aram)\b/.test(t) && !/\bnao\b/.test(t)) {
    // "quem pagou essa semana / este mês / mês passado": o período inteiro (antes mostrava só hoje)
    if (MES_PASSADO.test(t)) return { tipo: "fin_recebido", ...mesPassado(hoje), rotulo: "no mês passado" };
    const porMes = data ? null : mesCitado(t, hoje);
    if (porMes) return { tipo: "fin_recebido", ...porMes };
    // "quem pagou esse ano", "faturamento do ano", "quanto entrou em 2025": o ano todo (antes mostrava só hoje)
    const porAno = data ? null : anoCitado(t, hoje);
    if (porAno) return { tipo: "fin_recebido", ...porAno };
    if (/\bmes\b/.test(t)) return { tipo: "fin_recebido", ...intervaloPadrao(t, hoje, 0), rotulo: "este mês" };
    if (SEMANA_PASSADA.test(t)) return { tipo: "fin_recebido", ...semanaPassada(hoje), rotulo: rotuloSemanaPassada(hoje) };
    if (data?.semana) return { tipo: "fin_recebido", data: somaDias(hoje, -6), ate: hoje, rotulo: "nos últimos 7 dias" };
    const d = diaPassado(data?.data ?? hoje, hoje, data?.trecho);
    return { tipo: "fin_recebido", data: d, ate: d, rotulo: d === hoje ? "hoje" : d === somaDias(hoje, -1) ? "ontem" : `em ${d.slice(8)}/${d.slice(5, 7)}` };
  }
  // "pagamentos pendentes", "cobranças pendentes": quem ainda não pagou
  // "quem tem débito?", "quem está em débito?", "alguém em débito?": quem não pagou (antes a agenda de hoje ou "não
  // entendi"). "Cartão de débito" e "pagou no débito" continuam fora.
  if (/^(?:quem|alguem|algum paciente|alguma paciente|pacientes?|alunos?) (?:(?:ainda )?(?:tem|esta|ta|estao|tao|com) )?(?:algum |em )?debito(?: (?:com a clinica|na clinica|pendente|em aberto))?$/.test(t)) return { tipo: "fin_nao_pagou" };
  if (/\b(nao pag\w*|falta(m)? pagar|falta(m)? receber|a receber|em aberto|deve(m)?|devendo|devedor\w*|debitos|dividas?)\b|\b(?:pagamentos?|cobrancas?|mensalidades?) (?:pendentes?|nao pag\w*)\b/.test(t)
    // "tem alguém sem pagar?", "quem saiu sem pagar hoje", "quem ainda não acertou?", "tem algo pendente pra receber?" (antes "não entendi")
    || /\b(?:alguem|algum paciente|algum aluno|alguma aluna|pacientes?|alunos?|alunas?|quem)\b.*\bsem pagar\b|^quem (?:ainda )?nao (?:acertou|acertaram)\b|\bpendentes? (?:pra|para|a) receber\b/.test(t)) return { tipo: "fin_nao_pagou" };
  // "contas atrasadas", "pendências financeiras", "boletos vencidos": cobranças vencidas
  if (/\b(mensalidades?|pagamentos?|parcelas?|contas?|boletos?|cobrancas?) (?:(?:que )?(?:esta|estao|ta|tao|ficaram|ficou) )?(vencid\w*|atrasad\w*)|\bpendencias? financeiras?\b|\bvencid[ao]s\b|^(?:e )?(?:o )?que (?:mais )?(?:(?:esta|estao|ta|tao|tem|ficou) (?:vencid[ao]s?|atrasad[ao]s?)|venceu)(?: (?:hoje|ainda))?$|^tem (?:algo|alguma coisa|algum pagamento|alguma conta) vencid[ao]\b|\binadimplen\w*|\b(?:pacientes?|alunos?|alunas?|quem esta|quem ta|quem|mensalidades?|pagamentos?|parcelas?|contas?|boletos?|cobrancas?) em atraso\b|\b(?:quem )?(?:atrasou|atrasaram|esta atrasad\w*|estao atrasad\w*|ta atrasad\w*|(?:alguem|algum paciente|algum aluno|alguma aluna) (?:esta |ta )?atrasad\w*) (?:com |no |na |nos |nas )?(?:o |a |os |as )?(?:pagamentos?|mensalidades?|parcelas?)\b/.test(t)) return { tipo: "fin_vencidas" };
  if (/\bquanto (?:a gente |a clinica |eu |nos )?(?:ja )?(recebemos|recebi|recebeu|entrou|faturamos|faturei|faturou|ganhamos|ganhei|ganhou|arrecadamos|arrecadei|arrecadou)\b|\bfaturamento\b|\b(total )?recebido\b|^(?:os )?(?:recebimentos?|pagamentos?|pagamentos recebidos) (?:de |d[ao] |da |dessa |desta |nesta |nessa )?(?:hoje|ontem|semana|mes|mes passado|dia)\b|\bentradas?\b|\bcaixa\b|^(?:(?:qual (?:e |foi )?|como (?:esta|ta|ficou|fechou) )?(?:o )?)saldo (?:de |d[ao] |dessa |desta |nesta |nessa )?(?:hoje|ontem|anteontem|dia|semana(?: passada)?)$|^(?:a |qual (?:e |foi )?a |quanto (?:foi |deu )?a )?receita (?:total )?(?:de |d[ao] |dessa |desta |nesta |nessa |deste |neste )?(?:hoje|ontem|semana|mes|mes passado|dia|ano|ano passado|20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b|^(?:a )?receita anual\b/.test(t)
    // "recebimentos de dezembro", "recebimentos de 2026", "recebimentos em novembro": recebido daquele mês/ano
    // (antes "não entendi"). Só leitura.
    || /^(?:os )?recebimentos? (?:de |do mes de |em )(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|20\d\d)\b/.test(t)
    // "quanto caiu no pix hoje?", "quanto já pingou na conta essa semana?" (antes "não entendi")
    || /^quanto (?:ja )?(?:caiu|pingou)(?: (?:na conta|no pix|de pix|no caixa|no cartao|de dinheiro))?(?: (?:hoje|ontem|anteontem|(?:n?essa|n?esta) semana|(?:n?esse|n?este) mes|no mes|na semana|mes passado|do mes|da semana))?$/.test(t)
    // "o que entrou hoje?", "o que recebemos ontem?", "o que caiu na conta essa semana?" (antes "não entendi")
    // "pix de hoje", "pagamentos no pix", "recebimentos em dinheiro de ontem", "cartão do mês": o recebido do período
    // (antes "não entendi"). Só leitura; "pix" sozinho continua sem palpite.
    || /^(?:(?:os |as )?(?:pagamentos?|recebimentos?)(?: recebidos)? (?:no |em |de |via |por |pelo )|(?:o |os )?pix(?= (?:de |d[ao] |dess[ea] |dest[ea] |nest[ea] |ness[ea] )?(?:hoje|ontem|semana|mes|dia)\b))(?:pix|dinheiro|especie|cartao(?: de (?:credito|debito))?|credito|debito)?(?: recebidos?)?(?: (?:de |d[ao] |dess[ea] |dest[ea] |nest[ea] |ness[ea] )?(?:hoje|ontem|semana|semana passada|mes|mes passado|dia))?$/.test(t)
    // "quais pagamentos entraram hoje?", "que pagamentos caíram ontem?", "pagamentos que entraram essa semana":
    // o recebido do período (antes "não entendi"). Só leitura.
    || /^(?:quais |que )?(?:os |as )?(?:pagamentos?|recebimentos?|pix|entradas)(?: que)? (?:ja )?(?:entraram|entrou|cairam|caiu|chegaram|chegou|recebemos|tivemos)(?: (?:na conta|no pix|no caixa))?(?: (?:de |d[ao] |n[ao] |em |dess[ea] |dest[ea] |nest[ea] |ness[ea] |ess[ea] |est[ea] )?(?:hoje|ontem|anteontem|semana(?: passada)?|mes(?: passado)?|dia))?$/.test(t)
    || /^(?:e )?o que (?:ja )?(?:entrou|recebemos|recebi|caiu|pingou)(?: (?:na conta|no pix|no caixa))?(?: (?:hoje|ontem|anteontem|(?:n?essa|n?esta) semana|(?:n?esse|n?este) mes|no mes|na semana|mes passado|do mes|da semana))?$/.test(t)) {
    if (MES_PASSADO.test(t)) return { tipo: "fin_recebido", ...mesPassado(hoje), rotulo: "no mês passado" };
    const porMes = data ? null : mesCitado(t, hoje);
    if (porMes) return { tipo: "fin_recebido", ...porMes };
    // "quem pagou esse ano", "faturamento do ano", "quanto entrou em 2025": o ano todo (antes mostrava só hoje)
    const porAno = data ? null : anoCitado(t, hoje);
    if (porAno) return { tipo: "fin_recebido", ...porAno };
    if (/\bmes\b/.test(t)) { const r = intervaloPadrao(t, hoje, 0); return { tipo: "fin_recebido", ...r, rotulo: "este mês" }; }
    if (SEMANA_PASSADA.test(t)) return { tipo: "fin_recebido", ...semanaPassada(hoje), rotulo: rotuloSemanaPassada(hoje) };
    if (data?.semana) return { tipo: "fin_recebido", data: somaDias(hoje, -6), ate: hoje, rotulo: "nos últimos 7 dias" };
    const d = diaPassado(data?.data ?? hoje, hoje, data?.trecho);
    return { tipo: "fin_recebido", data: d, ate: d, rotulo: d === hoje ? "hoje" : d === somaDias(hoje, -1) ? "ontem" : `em ${d.slice(8)}/${d.slice(5, 7)}` };
  }

  // CRM
  // "mensagens para responder", "conversas não respondidas", "quem falta responder": quem está esperando resposta
  // "tem mensagem nova?", "chegou mensagem no zap?", "mensagens novas": quem está esperando resposta (antes "não entendi")
  if (/^(?:(?:tem|chegou|chegaram|ha) )?(?:alguma |algum |nova |novas )?(?:mensage(?:m|ns)|msgs?)(?: nova?s?)?(?: no (?:whatsapp|whats|zap))?$/.test(t) && /\b(?:tem|chegou|chegaram|ha|alguma|algum|nova|novas)\b/.test(t)) return { tipo: "crm_esperando" };
  if (/\b(esperando|aguardando|sem) resposta\b|\bresponder agora\b|\bquem (me )?chamou\b|^(?:as )?(?:mensagens|conversas|msgs?|leads?) (?:pra |para |a |por )responder\b|^(?:as )?(?:mensagens|conversas|msgs?|leads?) (?:nao|sem) (?:respondid|lid)[oa]s\b|^(?:quem|o que) (?:ainda )?falta responder\b/.test(t)) return { tipo: "crm_esperando" };
  // "tem mensagem sem responder no whatsapp?", "conversas sem responder", "quantas mensagens sem responder"
  // (antes "não entendi" ou pedido de TELEFONE do paciente "sem responder")
  if (/\b(?:mensage(?:m|ns)|msgs?|conversas?|whatsapp|whats|zap)\b/.test(t) && /\bsem respond(?:er|id[oa]s?)\b/.test(t)) return { tipo: "crm_esperando" };
  // "tem lead esperando?", "algum contato aguardando?", "leads esperando": quem espera resposta (antes "não entendi")
  if (/^(?:(?:tem|temos|ha|existe) )?(?:algum |alguma |novos? )?(?:leads?|contatos?|conversas?) (?:esperando|aguardando|parad[oa]s? esperando)(?: (?:ai|agora|ainda|no (?:whatsapp|whats|zap|crm)))*$/.test(t)) return { tipo: "crm_esperando" };
  // "novos contatos", "quem entrou em contato hoje?", "quem procurou a clínica ontem?": leads novos do dia
  // (antes "entrou em contato" virava pedido de TELEFONE do paciente "quem entrou")
  // "quem marcou hoje?", "quem agendou essa semana?": consulta (só leitura); antes abria o cartão de AGENDAR
  // para um paciente chamado "quem". "Quem marcou pelo site?" mostra os pedidos de agendamento online.
  // "alguém pediu horário pelo site?", "alguém marcou online?": também (antes "não entendi")
  if (/^(?:quem|alguem) (?:ja )?(?:marcou|agendou|pediu horario|solicitou)\b/.test(t)) {
    // "quem pediu horário?", "quem solicitou agendamento?": pedidos aguardando aprovação (antes mostrava a agenda)
    if (/\b(?:site|online|internet|portal|link|app|aplicativo)\b/.test(t) || /^(?:quem|alguem) (?:ja )?(?:pediu horario|solicitou)\b/.test(t)) return { tipo: "pedidos" };
    const d = data?.data ?? hoje;
    return { tipo: "agenda", data: d, ate: data?.semana ? somaDias(d, 6 - dow(d) || 6) : d, profissional: null };
  }
  // "novos contatos da semana", "quem nos procurou esse mês", "contatos novos do mês passado": respeitam o período
  // (antes mostravam só os de hoje). "Quem me procurou hoje?" também entra aqui.
  const crmPeriodo = (): Intencao => PERIODO_CITADO.test(t) ? { tipo: "crm_novos", ...periodoPassado(t, hoje, data) } : { tipo: "crm_novos", data: data?.data ?? hoje };
  if (/^(?:os )?(?:novos contatos|contatos novos)\b|^quem (?:nos |me )?(?:entrou em contato|procurou(?: a clinica)?(?: (?:hoje|ontem|essa|esta|esse|este|nessa|nesta|nesse|neste|no|na|semana|mes)\b|$))/.test(t)) return crmPeriodo();
  // "quem tenho que cobrar?", "tem alguém pra cobrar?": quem está devendo (antes "não entendi")
  if (/^(?:(?:tem|ha) )?(?:alguem|quem) (?:(?:eu )?(?:preciso|tenho que|tenho de|devo|falta) |(?:pra|para) |que (?:eu )?(?:preciso|tenho que|devo) )cobrar(?: (?:hoje|ainda|agora|esse mes|este mes))?$/.test(t)) return { tipo: "fin_nao_pagou" };
  // "leads parados", "leads esquecidos", "contatos sem retorno": ações do CRM em atraso
  if (/\b(acoes|tarefas|follow ?ups?|retornos?) (atrasad\w*|vencid\w*|pendentes?)\b|\batrasados do crm\b|^(?:os )?(?:leads?|contatos) (?:parad[oa]s|esquecid[oa]s|sem retorno|sem follow ?up)\b|^(?:quais |tem )?(?:os |algum |alguns )?(?:leads?|contatos? do crm) (?:que )?(?:estao |esta |tao |ta )?(?:atrasad|parad|esquecid)\w*(?: (?:no crm|no funil|ha muito tempo))?$/.test(t)
    // "quem preciso ligar?", "quem tenho que retornar?", "tem alguém pra retornar?": retornos pendentes do CRM (antes "não entendi")
    // "quais leads estão parados?", "quem eu preciso chamar no CRM?": idem (antes "não entendi")
    || /^(?:(?:tem|ha) )?(?:alguem|quem|algum lead|algum contato) (?:(?:eu )?(?:preciso|tenho que|tenho de|devo|falta) |(?:pra|para) |que (?:eu )?(?:preciso|tenho que|devo) )(?:ligar|retornar|dar (?:um )?retorno|responder de volta|chamar|procurar)(?: (?:de volta|hoje|ainda|agora|no crm|do crm|no funil))*$/.test(t)) return { tipo: "crm_atrasadas" };
  // "quem pediu orçamento?", "quem perguntou o preço?", "orçamentos pendentes", "leads interessados", "quem quer começar
  // pilates?": abre o funil do CRM; com período ("quem pediu orçamento essa semana") lista os contatos que chegaram nele.
  // Só leitura. Antes "não entendi".
  if (/^(?:e )?(?:quem|quais (?:os )?(?:leads|contatos)) (?:me |nos )?(?:pediu|pediram|perguntou|perguntaram|quis saber|quiseram saber|quer saber|querem saber) (?:o |os |a |um |uma |d[oa] )?(?:orcamentos?|precos?|valor(?:es)?|mensalidades?)\b|^(?:os )?orcamentos(?: (?:pendentes|em aberto|abertos|pedidos|sem resposta))?$|^(?:os )?(?:leads?|contatos) interessad[oa]s\b|^(?:os )?interessad[oa]s (?:em|no|na|pel[oa]) |^(?:e )?quem (?:quer|queria|querem) (?:comecar|iniciar|experimentar|conhecer) (?:o |a |no |na )?(?:pilates|fisio|fisioterapia|acupuntura|tratamento)\b/.test(t)) {
    return PERIODO_CITADO.test(t) || data ? crmPeriodo() : { tipo: "navegar", pagina: "crm" };
  }
  // "leads da semana", "leads novos do mês", "contatos do mês passado": leads que chegaram no período (antes
  // "leads da semana" caía em "não entendi")
  // "quantos leads esse mês?", "quantos contatos novos essa semana?": leads do período (antes "não entendi")
  if (/^quant[oa]s (?:leads?|contatos(?: nov[oa]s)?|novos contatos)\b/.test(t) && !/\bmover\b/.test(t)) {
    return crmPeriodo();
  }
  if (/^(?:os )?(?:leads?|contatos)(?: nov[oa]s| que (?:chegaram|entraram))? (?:d[ao]|dessa|desta|nesta|nessa|deste|neste|no|na) (?:semana|mes)\b/.test(t) && !/\bmover\b/.test(t)) {
    return { tipo: "crm_novos", ...periodoPassado(t, hoje, data) };
  }
  // "leads de ontem", "contatos de anteontem", "leads de segunda", "os leads do dia 30": leads que chegaram naquele
  // dia (só leitura). Antes "não entendi" ("leads de hoje" e "leads que chegaram ontem" já funcionavam).
  if (data && /^(?:os |as )?(?:leads?|contatos)(?: nov[oa]s)? (?:de|d[ao]|dessa|desta|nesta|nessa|na|no)\b/.test(t) && !/\bmover\b/.test(t)) {
    const p = periodoPassado(t, hoje, data);
    return p.data === p.ate ? { tipo: "crm_novos", data: p.data } : { tipo: "crm_novos", ...p };
  }
  // "chegou lead?", "entrou lead?", "apareceu algum lead?": leads de hoje (antes "chegou lead?" abria o cartão de
  // presença sem nome e "entrou lead?" caía em "não entendi")
  if (/\bleads?\b/.test(t) && (/\bnov\w*|hoje|chegaram|entraram\b/.test(t) || /^(?:ja )?(?:chegou|entrou|apareceu|apareceram|caiu|caiu algum) (?:algum |um |nenhum )?leads?\b/.test(t)) && !/\bmover\b/.test(t)) return crmPeriodo();
  // "passar a Alice para sexta 10h" tem data/hora: é REMARCAR, não mover lead de etapa (antes virava etapa "sexta 10h")
  // "mudar o lead Ana para agendado", "leva o lead Joaquim pra perdido": também move de etapa (antes abria o cartão
  // de AGENDAR "mudar ana" ou buscava o telefone); sem a palavra "lead", "mudar a Ana pra sexta" segue sendo remarcar
  // "move o lead Carla para agendado" (imperativo "move"): antes abria o cartão de AGENDAR a Carla
  if ((/\b(mover|mova|move|passar|passe)\b/.test(t) || /^(?:mud(?:ar|e|a)|lev(?:ar|e|a)|coloc(?:ar|a)|coloque|bot(?:ar|a|e)) (?:o |a )?lead\b/.test(t)) && /\b(para|pra) /.test(t) && !/\b(horario|hora|dia|exercicios?|treinos?|prescric\w*)\b/.test(t) && !data && !extrairHora(t)) {
    const [antes = "", depois] = t.split(/\b(?:para|pra)\b/, 2);
    return { tipo: "mover_lead", nome: limparNome(antes.replace(/\b(mover|mova|move|passar|passe|lead|mud(?:ar|e|a)|lev(?:ar|e|a)|coloc(?:ar|a)|coloque|bot(?:ar|a|e))\b/g, " "), []), etapa: (depois ?? "").replace(/\b(etapa|a|o|de|coluna)\b/g, " ").replace(/\s+/g, " ").trim() };
  }

  // Pedidos de agendamento online
  if (/\b(pedidos?|solicitac\w*|aguardando aprovacao)\b/.test(t) || /\baprov\w*\b/.test(t)) {
    const n = nome(/\b(pedidos?|solicitac\w*|aguardando|aprovacao|aprov\w*|tem|algum|para|online|agendamento)\b/g);
    return n && /\baprov(ar|e|a)\b/.test(t) ? { tipo: "aprovar", nome: n } : { tipo: "pedidos" };
  }

  // "manda parabéns", "pra quem eu mando parabéns hoje?", "parabéns de amanhã", "dar parabéns pros aniversariantes":
  // lista os aniversariantes do dia (só leitura; antes "não entendi"). Sem dia citado: hoje. "Manda parabéns pra Ana"
  // continua abrindo o cartão de Confirmar da mensagem.
  if (/^(?:(?:(?:pra|para|a) )?quem )?(?:(?:eu |a gente )?(?:tenho que |temos que |preciso |precisamos |devo |vou |posso )?(?:mand\w*|envi\w*|d[ae]r?|desej\w*) )?(?:os |o )?(?:parabens|feliz aniversario)(?: (?:pra|para|pros|pras|para os|para as|aos|as) (?:os |as )?(?:aniversariantes|pacientes|alunos|alunas|todos|todo mundo|galera))?(?: (?:de |d[oa] )?(?:hoje|amanha|(?:d?essa|d?esta|da) semana))?(?: (?:pra|para|a) quem)?$/.test(t)) {
    if (data) return { tipo: "aniversariantes", data: data.data, ate: data.semana ? somaDias(data.data, 6) : data.data };
    return { tipo: "aniversariantes", data: hoje, ate: hoje };
  }
  // Pacientes
  if (/\baniversari\w*/.test(t)) {
    // "aniversariantes de janeiro", "do mês que vem": o mês inteiro (antes mostrava só os próximos 7 dias)
    const mesCitado = MESES[Object.keys(MESES).find((m) => new RegExp(`\\b${m}\\b`).test(t)) ?? ""] ?? 0;
    const proximoMes = /\b(?:proximo mes|mes que vem|mes seguinte)\b/.test(t);
    if (!data && (mesCitado || proximoMes)) {
      const mesAtual = Number(hoje.slice(5, 7));
      const m = mesCitado || (mesAtual % 12) + 1;
      const ano = Number(hoje.slice(0, 4)) + (m < mesAtual ? 1 : 0);
      const base = `${ano}-${String(m).padStart(2, "0")}-`;
      return { tipo: "aniversariantes", data: `${base}01`, ate: `${base}${String(new Date(Date.UTC(ano, m, 0)).getUTCDate()).padStart(2, "0")}` };
    }
    // "aniversariantes da semana que vem": a semana seguinte inteira (antes mostrava os próximos 7 dias a partir de hoje)
    if (data?.semana && /\b(?:semana que vem|proxima semana|semana seguinte)\b/.test(t)) {
      return { tipo: "aniversariantes", data: data.data, ate: somaDias(data.data, 6) };
    }
    const r = intervaloPadrao(t, hoje, 6);
    return { tipo: "aniversariantes", ...r };
  }
  // "a Juliana vai faltar amanhã", "a Carla não vem sexta", "a fisio Juliana está doente hoje" com o nome de uma
  // PROFISSIONAL cadastrada: é ausência da profissional, não falta de paciente (antes abria o cartão de DESMARCAR uma
  // paciente "juliana" ou respondia "não entendi"). Responde como folga, já oferecendo a agenda dela no dia.
  const ausente = /^(?:(?:a|o) )?(?:(?:fisio|fisioterapeuta|profissional|professora?|instrutora?|dra|dr|doutora?) )?([a-z][a-z ]*?) (?:(?:avisou|disse|falou|mandou mensagem) (?:que )?)?(?:nao (?:vem|vai vir|pode vir|vai poder vir|consegue vir|vai conseguir vir|vai atender|pode atender|vai trabalhar)|vai faltar|vai ter que faltar|precisa faltar|(?:esta|ta|ficou|vai ficar) (?:doente|de atestado|passando mal|gripad[ao])|(?:pegou|vai pegar|tem|deu) atestado|(?:esta|ta|vai estar|vai ficar|ficou|entrou|entra|vai entrar|saiu|sai|vai sair) de (?:ferias|folga|licenca)|(?:vai tirar|tirou|tira) (?:ferias|folga|licenca)|vai folgar)\b(?! mais\b)/.exec(t)?.[1];
  // "a Juliana está de férias semana que vem", "a Carla vai tirar folga sexta", "a Juliana vai folgar amanhã": idem
  if (ausente) {
    const quem = limparNome(ausente, [data?.trecho ?? ""]);
    const prof = quem ? ctx.profissionais.find((p) => norm(p) === quem || palavraChave(p) === quem || norm(p).startsWith(`${quem} `)) : undefined;
    if (prof) return data && !data.semana ? { tipo: "bloquear_agenda", data: data.data, profissional: prof } : { tipo: "bloquear_agenda", profissional: prof };
  }
  // "a Ana já fez avaliação?", "a Ana tem avaliação?", "o Joaquim já foi avaliado?": abre as avaliações do paciente
  // (só leitura; antes "não entendi"). Com dia ("a Ana tem avaliação amanhã?") segue para a agenda/consulta.
  const avaliou = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:fez (?:a |uma )?avaliacao|tem (?:a |uma )?avaliacao|foi avaliad[oa]|passou (?:pela|por) avaliacao)(?: (?:ja|ainda))?$/.exec(t)?.[1];
  if (avaliou && !data && !/^(?:quem|quant\w*|quais|alguem|ninguem|ele|ela|voce|eu)\b/.test(avaliou)) {
    const n = limparNome(avaliou, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "avaliacoes", nome: n };
  }
  // "a Ana vai faltar amanhã", "o Joaquim precisa faltar sexta": avisos de falta FUTURA também desmarcam (antes
  // abriam o cartão de MARCAR FALTA de um paciente chamado "ana vai").
  // "a Ana não vem amanhã", "o Joaquim não pode vir hoje", "a Alice avisou que não vem sexta": desmarcar ESSE
  // atendimento (sempre pelo cartão de Confirmar). Antes caía na lista de pacientes inativos.
  const naoVem = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:(?:avisou|disse|falou|mandou mensagem) (?:que )?)?(?:nao (?:vem|vai vir|pode vir|vai poder vir|consegue vir|vai conseguir vir)|vai faltar|vai ter que faltar|precisa faltar)\b(?! mais\b)/.exec(t)?.[1];
  if (naoVem && !/^(?:quem|quant|pacientes?|alun[oa]s?|os|as|ninguem|alguem|gente|ele|ela|eles|elas|voce|eu)\b|\b(?:que|ha|faz)\b/.test(naoVem)) {
    const n = limparNome(naoVem, [data?.trecho ?? ""]);
    if (n) return { tipo: "cancelar", nome: n, data: data?.data ?? null };
  }
  // "quem vai faltar amanhã?", "quem não vem hoje?": os desmarcados daquele dia (só leitura). Antes abria o cartão de
  // MARCAR FALTA de um paciente "quem vai" ou a lista de inativos. "Quem não vem mais" continua nos inativos.
  if (/^quem (?:vai faltar|nao (?:vem|vai vir|pode vir))\b(?! mais\b)/.test(t) && (data || /^quem vai faltar\b/.test(t))) {
    const d = data?.data ?? hoje;
    return { tipo: "cancelados", data: d, ate: data?.semana ? somaDias(d, 6) : d };
  }
  // "pacientes sem retorno", "alunos que não voltaram": pacientes parados (só leitura)
  // "pacientes parados", "quem está parado?", "quais alunos estão parados": mesma lista (antes "não entendi")
  if (/\b(?:pacientes?|alunos?|alunas?) (?:sem retorno|que nao (?:retornaram|voltaram))\b/.test(t)
    || /^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:(?:pacientes?|alun[oa]s?) )?(?:(?:que )?(?:esta|estao|ta|tao|sao) )?parad[oa]s?\b/.test(t) || /\bsem (vir|sessao|sessoes|atendimento|consulta|aparecer)\b|\bsumi(?:d\w*|ram|u)\b|\binativos?\b|\bnao (vem|vieram|voltaram|volta|voltam|voltou|retorna|retornam|retornou|retornaram|aparece\w*)\b|\breativar\b/.test(t)
    // "pacientes que pararam de vir", "quem parou de vir?", "alunos que pararam": mesma lista (antes "não entendi")
    || /^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:(?:pacientes?|alun[oa]s?) )?(?:que )?(?:pararam|parou|deixaram|deixou)(?: de (?:vir|frequentar|fazer|aparecer|vir na clinica))?$/.test(t)
    // "quem some faz tempo?", "quem abandonou?", "pacientes que abandonaram o tratamento": mesma lista (antes "não entendi")
    || /^(?:(?:quais|quem) )?(?:(?:os|as) )?(?:(?:pacientes?|alun[oa]s?) )?(?:que )?(?:some|somem|abandonou|abandonaram)(?: (?:o tratamento|a fisio(?:terapia)?|o pilates|as aulas|as sessoes))?(?: (?:faz|ha) (?:muito )?tempo| (?:faz|ha) (?:\d+|um|dois|tres|seis) (?:dias|meses|mes))?$/.test(t)) {
    const n = /\b(\d+|um|dois|tres|seis) (dias|meses|mes)\b/.exec(t);
    let dias = 30;
    if (n?.[1] && n[2]) dias = (numeroPalavra(n[1]) ?? 30) * (/mes/.test(n[2]) ? 30 : 1);
    return { tipo: "inativos", dias: Math.min(Math.max(dias, 7), 365) };
  }
  // "quando foi a última vez que a Alice veio", "última sessão da Alice": só leitura (antes abria "marcar presença")
  if (/\bultima vez\b|\b(?:ultim[oa]) (?:sessao|consulta|atendimento|visita|aula)\b|\bquando (?:a |o )?(?:[a-z]+ )*(?:veio|compareceu|esteve aqui) (?:(?:pela )?ultima|por ultimo)\b|^quando (?:foi (?:que )?)?(?:[a-z]+ )+(?:veio|compareceu|esteve aqui|apareceu)(?: aqui| na clinica| no studio| no estudio)?$/.test(t) && !/\bevoluc\w*/.test(t)) {
    const n = nome(/\b(quando|foi|ultim[oa]|vez|que|veio|vieram|compareceu|esteve|aqui|sessao|consulta|atendimento|visita|aula|pela|por|qual|teve|tem|apareceu|na|no|clinica|studio|estudio|pilates|fisioterapia|fisio|rpg)\b/g);
    // "último atendimento de hoje", "que horas é o último atendimento amanhã?": sem paciente, é a agenda do dia
    // (antes abria "última visita" sem nome)
    if (!n && /\b(?:hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado)\b/.test(t)) return { tipo: "agenda", data: data?.data ?? hoje, ate: data?.data ?? hoje, profissional: acharNaLista(t, ctx.profissionais, "") };
    return { tipo: "ultima_visita", nome: n };
  }
  // "escrever evolução da Alice", "nova evolução para o Joaquim": abre a aba Evoluções (nada é gravado);
  // antes mostrava a última evolução de um paciente chamado "escrever alice"
  // "anotar na ficha da Ana: dor melhorou", "escrever no prontuário do Joaquim": abre a aba Evoluções do paciente
  // (nada é gravado; antes abria a ficha de um paciente chamado "anotar ana: dor melhorou")
  const anotarFicha = /^(?:anotar|anote|anota|escrever|escreva|registrar|registre|colocar|coloque|coloca) (?:isso |algo |uma nota |uma observacao )?(?:na|no) (?:ficha|prontuario) d[aoe] (?:paciente )?([a-z][a-z ]*?)(?: ?:.*)?$/.exec(t)?.[1];
  if (anotarFicha) {
    const n = limparNome(anotarFicha, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: n };
  }
  // "preciso escrever a evolução da Ana", "vou fazer a evolução do Joaquim": também (antes procurava a última
  // evolução de um paciente "preciso escrever ana")
  // "anota a evolução da Ana", "escreve/faz/lança/registra a evolução do Joaquim": também (antes mostrava a última
  // evolução de um paciente "anota ana"/"faz ana", ou só lia a última evolução em vez de abrir para escrever)
  const novaEvolucao = /^(?:(?:eu )?(?:preciso|tenho que|vou|quero|devo|pode|podemos|vamos) )?(?:escrever|escreva|escreve|registrar|registre|registra|fazer|faca|faz|lancar|lance|lanca|criar|crie|cria|adicionar|adicione|adiciona|preencher|preencha|preenche|anotar|anote|anota|nova)(?: uma| a)?(?: nova)? evolucao (?:(?:d[aoe]|para|pra|pro|n[ao]) )?(?:paciente )?(?!(?:pendentes?|atrasad\w*|hoje|ontem|semana|mes|de hoje|da semana|do mes)$)([a-z][a-z ]+)$/.exec(t)?.[1];
  if (novaEvolucao) {
    const n = limparNome(novaEvolucao, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: n };
  }
  // "evoluções pendentes", "quem está sem evolução?", "evoluções atrasadas da semana": atendimentos com presença
  // e sem evolução (só leitura). Antes procurava um paciente chamado "pendentes"/"quem sem".
  // "falta evoluir", "quem falta evoluir?" também (antes abria o cartão de MARCAR FALTA de um paciente "evoluir")
  // "quem ainda não fez evolução hoje?", "quem não evoluiu?": também (antes mostrava a última evolução do paciente "quem nao fez")
  // "quem eu preciso evoluir hoje?", "quem tenho que evoluir?", "quem não foi evoluído?", "tem evolução pra fazer?":
  // também (antes "não entendi" ou mostrava a última evolução de um paciente "fazer")
  if (/\b(?:evolu(?:c\w*|ir|iu|i|imos|iram|id[oa]s?)|prontuarios?)\b/.test(t) && /\b(?:pendentes?|pendencias?|atrasad\w*|faltando|faltam|falta|sem|em aberto|por fazer|a fazer|pra fazer|para fazer|(?:preciso|precisa|precisamos|tenho que|temos que|tem que|devo) evoluir|nao (?:foi|foram) evoluid[oa]s?|nao (?:feitas?|escritas?|registradas?|preenchidas?|fez|fiz|fizemos|fizeram|escreveu|escrevi|escrevemos|registrou|registrei|lancou|lancei|evoluiu|evolui|evoluimos|evoluiram))\b/.test(t)
    && !/^(?:escrev|registr|faz|fac|lanc|cri|adicion|preench|ultima)/.test(t)
    // "quem precisa de evolução?", "quais pacientes estão precisando de evolução hoje?": também (antes mostrava a
    // última evolução do paciente "quem precisa")
    || /^(?:quem|quais(?: (?:pacientes?|alun[oa]s?))?) (?:ainda )?(?:precisa|precisam|(?:esta|estao|ta|tao) precisando)(?: de| da| fazer| fazer a)? (?:uma )?evoluc\w*\b/.test(t)
    // "quem não tem evolução?", "quais pacientes não têm evolução?", "quem não teve evolução hoje?": também (antes
    // mostrava a última evolução de um paciente "quem nao"/"quais nao")
    || /^(?:quem|quais(?: (?:pacientes?|alun[oa]s?|atendimentos?|sessoes?))?|(?:tem |ha |existe )?(?:algum |alguem |alguma )?(?:paciente|aluno|aluna|atendimento|sessao)) (?:ainda )?(?:nao|n) (?:tem|tem|teve|tiveram|tinha|possui|possuem|ganhou|recebeu|recebeu) (?:a |uma )?evoluc\w*\b/.test(t)) {
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: somaDias(hoje, -6), ate: hoje };
    return { tipo: "evolucoes_pendentes", ...p };
  }
  // "copiar a última evolução da Ana", "repetir a última evolução do Joaquim": abre a aba Evoluções, onde a nova
  // evolução tem o botão "Copiar a última evolução" (nada é gravado; antes procurava o paciente "copiar ana")
  const copiarEvolucao = /^(?:(?:eu )?(?:quero|vou|pode|preciso) )?(?:copiar|copia|copie|repetir|repete|repita|duplicar|duplica|duplique|aproveitar|reaproveitar)(?: a)? ultima evolucao (?:d[aoe]|para|pra|pro) (?:paciente )?([a-z][a-z ]+)$/.exec(t)?.[1];
  if (copiarEvolucao) {
    const n = limparNome(copiarEvolucao, []);
    if (n) return { tipo: "abrir_aba_paciente", aba: "evolucoes", nome: n };
  }
  if (/\b(ultima )?evoluc\w*\b/.test(t)) {
    // "qual foi a última evolução da Ana?", "como foi a última evolução do Joaquim?": antes procurava o paciente "foi ana"
    // "fazer evolução hoje", "fazer evolução pendente": sem paciente, vira a lista de pendentes (antes paciente "fazer")
    const n = nome(/\b(ultima|ultimas|evoluc\w*|ver|mostrar|qual|foi|como|era|precisa|precisando|fazer|faca|faz|escrever|escreva|escreve|lancar|lance|lanca|criar|crie|cria|anotar|anota|anote|registrar|registra|registre|preencher|preenche|nova|novas|pendentes?|atrasad\w*)\b/g);
    if (n) return { tipo: "ultima_evolucao", nome: n };
    // "Evoluções de hoje", "evoluções da semana", "evoluções": sem paciente, mostra as evoluções pendentes do período
    // (antes pedia o nome de um paciente vazio)
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: somaDias(hoje, -6), ate: hoje };
    return { tipo: "evolucoes_pendentes", ...p };
  }
  // "contato de emergência do Joaquim": fica na ficha (antes buscava o telefone de "emergencia joaquim")
  const emergencia = /^(?:(?:qual|quem) (?:e )?)?(?:o )?(?:contato|telefone|numero) de emergencia d[ao] (?:paciente )?([a-z][a-z ]+)$/.exec(t)?.[1];
  if (emergencia) {
    const n = limparNome(emergencia, []);
    if (n) return { tipo: "abrir", nome: n };
  }
  if ((/\b(telefone|numero|celular|contato|whatsapp|whats|zap|fone)\b/.test(t) || /^(?:ligar|ligue|liga|telefonar|telefone) (?:para|pra|pro)\b/.test(t)) && !/\b(agend\w*|marc\w*)\b/.test(t)) return { tipo: "telefone", nome: nome(/\b(qual|telefone|numero|celular|contato|whatsapp|whats|zap|fone|passa|me|ligar|ligue|liga|telefonar)\b/g) };
  // "dados da Alice", "informações do Joaquim", "quem é a Alice?", "cadê a Alice": abre a ficha (só leitura)
  // "histórico da Alice", "situação do Joaquim", "paciente Alice": também abrem a ficha
  // "endereço da Alice", "e-mail do Joaquim", "CPF da Alice", "convênio da Alice": dados de cadastro, na ficha
  // "ver histórico da Ana", "mostrar os dados da Alice": o verbo na frente não entra no nome (antes buscava "historico ana")
  // "qual o e-mail da Ana?", "qual é o endereço do Joaquim?", "origem da Ana", "contato de emergência do Joaquim",
  // "quem indicou a Ana?", "como o Joaquim conheceu a clínica?": também na ficha (antes "não entendi")
  const fichaPergunta = /^(?:(?:quero |queria |pode )?(?:ver|veja|mostr(?:a|e|ar)|abr(?:a|e|ir)|me (?:mostra|mostre|passa|passe))(?: (?:pra|para) mim)? |(?:qual|quais) (?:e |eh |sao )?)?(?:(?:os |as |o |a )?(?:dados|informac\w*|infos?|historico|situacao|endereco|e ?mail|cpf|convenio|plano de saude|origem|contato de emergencia|profissao)|quem e|cade) (?:d[ao] |a |o )(?:paciente )?([a-z][a-z ]+)$/.exec(t)?.[1]
    ?? /^quem (?:indicou|encaminhou|mandou) (?:a |o )?(?:paciente )?([a-z][a-z ]+?)(?: (?:pra|para) (?:a )?(?:gente|clinica|nos))?$/.exec(t)?.[1]
    ?? /^como (?:a |o )?(?:paciente )?([a-z][a-z ]+?) (?:nos )?(?:conheceu|chegou ate|achou|encontrou) (?:a )?(?:gente|clinica|nos|voces)$/.exec(t)?.[1]
    ?? /^(?:a |o )?paciente (?!nov[oa]\b)([a-z][a-z ]+)$/.exec(t)?.[1];
  if (fichaPergunta && !/\b(?:proxim\w*|primeir\w*|ultim\w*|agora|hoje|amanha|ontem|semana|mes|clinica|caixa|agenda|financeiro|avaliac\w*|evoluc\w*|sessao|consulta|pacientes|servicos?|pagamentos?|lead\w*)\b/.test(fichaPergunta) && !acharNaLista(fichaPergunta, ctx.profissionais)) {
    const n = limparNome(fichaPergunta, []);
    if (n) return { tipo: "abrir", nome: n };
  }
  if (/\b(abr\w*|ver|mostr\w*|ir para|ir pra)\b.*\b(ficha|prontuario|cadastro|perfil)\b|\bficha d[aoe]\b/.test(t)) // "vou fazer/preencher/atualizar a ficha da Ana": o verbo não entra no nome (antes buscava "vou fazer ana")
  return { tipo: "abrir", nome: nome(/\b(abr\w*|ver|mostr\w*|ir|ficha|prontuario|cadastro|perfil|vou|preciso|precisa|tenho que|fazer|faz|faca|preencher|preenche|completar|completa|atualizar|atualiza|terminar|termina)\b/g) };

  // Presença
  // "quem confirmou amanhã", "confirmados de hoje": mostra a agenda do dia (confirmados aparecem com ✓)
  if (/\bquem (ja )?confirm(ou|aram)\b|\bconfirmad[oa]s\b/.test(t) && !/\bnao\b/.test(t)) {
    const d = data?.data ?? hoje;
    return { tipo: "agenda", data: d, ate: data?.semana ? somaDias(d, 6 - dow(d) || 6) : d, profissional: acharNaLista(t, ctx.profissionais) };
  }
  // "confirmações de amanhã": lista de quem falta confirmar (antes abria cartão de CONFIRMAR sem paciente)
  // "quem não respondeu o lembrete?", "quem ainda não respondeu os lembretes de amanhã?": quem não confirmou
  // (antes "não entendi")
  if (/\b(quem )?(nao|ainda nao) confirm\w*|\bnao respond\w* (?:a?o |a?os )?lembretes?\b|\bsem confirma\w*|\bfalta(?:m)? confirmar\b|^(?:as )?confirmac(?:oes|ao)(?: pendentes?| em aberto| abertas?| que faltam)?(?: d[eao]s?| para| pra)?(?: (?:hoje|amanha|semana|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia)\b|$)|^(?:(?:os|as|quem (?:esta|ta|estao|tao)) )?pendentes? (?:de|da) confirmac\w*/.test(t)) return { tipo: "nao_confirmados", data: data?.data ?? somaDias(hoje, 1) };
  // "quem desmarcou hoje", "cancelamentos da semana": lista (só leitura) dos atendimentos cancelados
  if (/\bquem (?:ja )?(?:desmarc|cancel)\w*|\b(?:cancelamentos?|desmarcac\w*|cancelad[oa]s|desmarcad[oa]s)\b/.test(t) && !/\b(?:cancel(?:ar|e|a)|desmarc(?:ar|que|a))\b/.test(t)) {
    return { tipo: "cancelados", ...periodoPassado(t, hoje, data) };
  }
  // "desfazer a falta da Alice", "tirar a presença do Joaquim": não abre cartão de marcar falta; leva à ficha para corrigir
  if (/\b(?:desfaz\w*|tir(?:ar|e|a)|remov\w*|retir\w*|apag\w*|cancel\w*|corrig\w*) (?:a |o )?(?:falta|presenca)\b/.test(t)) {
    return { tipo: "abrir", nome: nome(/\b(desfaz\w*|tir(?:ar|e|a)|remov\w*|retir\w*|apag\w*|cancel\w*|corrig\w*|falta|presenca|marcad[oa]|errad[oa])\b/g) };
  }
  // "Qual a taxa de faltas?", "taxa de falta do mês", "percentual de faltas da semana", "quantos por cento faltaram?":
  // a lista de faltas do período com a porcentagem (sem período: últimos 30 dias). Antes "taxa de falta do mês" abria o
  // cartão de MARCAR FALTA para um paciente "taxa mes" e "taxa de faltas" mostrava só as faltas de hoje
  const taxaFalta = /^(?:qual (?:e |foi )?|como (?:esta|ta|anda) |me (?:da|diz|mostra) )?(?:a |o |nossa |nosso )?(?:taxa|percentual|porcentagem|indice) (?:de |das? )?(?:faltas?|ausencias?|no ?shows?)\b(.*)$/.exec(t)?.[1]
    ?? /^quant[oa]s? (?:por ?cento|%) (?:d[oa]s (?:pacientes|alunos|alunas|atendimentos|sessoes) )?(?:falt(?:ou|aram|am|a)|nao (?:veio|vieram|compareceu|compareceram))\b(.*)$/.exec(t)?.[1];
  if (taxaFalta != null && /^(?: (?:da clinica|geral|d[aeo]|n[ao]|neste|nesse|nesta|nessa|deste|desse|desta|dessa|este|esse|esta|essa|em|ultim[oa]s?|passad[oa]|anterior|semana|mes|ano|20\d\d|\d+|dias|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))*$/.test(taxaFalta)) {
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: somaDias(hoje, -29), ate: hoje };
    return { tipo: "faltas", ...p };
  }
  // "taxa de faltas da Ana", "percentual de faltas do Joaquim": as faltas DESSE paciente nos últimos 90 dias, com a
  // proporção (antes mostrava as faltas da clínica hoje)
  const taxaDe = taxaFalta != null ? /^ d[aeo] (?:paciente |aluno |aluna )?([a-z][a-z ]*)$/.exec(taxaFalta)?.[1] : undefined;
  if (taxaDe && !PERIODO_CITADO.test(taxaDe) && !/\b(?:clinica|pacientes|alunos|alunas|hoje|ontem|dia)\b/.test(taxaDe) && !acharNaLista(taxaDe, ctx.profissionais)) {
    const n = limparNome(taxaDe, []);
    if (n) return { tipo: "faltas", data: somaDias(hoje, -89), ate: hoje, nome: n };
  }
  // "pacientes faltosos", "quem mais falta?", "quem falta muito": faltas dos últimos 30 dias (ou do período citado).
  // Antes abria o cartão de MARCAR FALTA para um paciente inexistente.
  // "qual paciente mais faltou?", "quais alunos faltam muito?": mesma lista (antes mostrava a última vinda do paciente "mais")
  // "pacientes que mais faltam", "alunos que mais faltaram": mesma lista (antes abria o cartão de MARCAR FALTA do paciente "mais")
  if (/\bfaltos[oa]s?\b|^(?:(?:qual|quais|quem sao)(?: (?:o|os|a|as))? |(?:os|as) )?(?:pacientes?|alunos?|alunas?)(?: que)? (?:mais (?:falta|faltou|faltam|faltaram)|falta(?:m)? (?:muito|mais|demais))\b|^quem (?:mais (?:falta|faltou|faltam|faltaram)|falta (?:muito|mais|demais)|costuma faltar)\b/.test(t)) {
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: somaDias(hoje, -29), ate: hoje };
    return { tipo: "faltas", ...p };
  }
  // "quantas faltas a Alice tem?", "faltas do Joaquim", "quantas vezes a Alice faltou?": faltas DESSE paciente
  // (antes mostrava as faltas da clínica no dia). Sem período: últimos 90 dias.
  const faltasDe = /^(?:quant[oa]s |(?:as |ver |mostr(?:ar|e|a) (?:as )?)?)faltas (?:d[aoe] |(?:a|o) )(?:paciente )?([a-z][a-z ]*?)(?: (?:ja )?(?:tem|teve|tem tido))?(?: (?:na|nesta|nessa|essa|esta|no|neste|nesse|este|esse|em|de) (?:semana|mes|ano|20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?$/.exec(t)?.[1]
    ?? /^quant[oa]s vezes (?:a |o )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:faltou|falta)\b/.exec(t)?.[1]
    // "a Ana faltou quantas vezes?" (antes mostrava só a última vinda)
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?faltou quant[oa]s vezes\b/.exec(t)?.[1]
    // "a Ana falta muito?", "o Joaquim faltou demais?", "a Ana costuma faltar?" (antes abria o cartão de MARCAR FALTA
    // para "ana muito" ou mostrava só a última vinda)
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:(?:ja )?(?:falta|faltou|faltava|tem faltado) (?:muito|demais|bastante|com frequencia|toda hora|sempre)|costuma faltar)$/.exec(t)?.[1];
  if (faltasDe && !/\b(?:hoje|amanha|ontem|anteontem|semana|mes|dia|clinica|pilates|fisioterapia|pacientes|alunos|alunas|gente|quem|segunda|terca|quarta|quinta|sexta|sabado|domingo|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b|^\d/.test(faltasDe) && !acharNaLista(faltasDe, ctx.profissionais)) {
    const n = limparNome(faltasDe, []);
    const p = data || PERIODO_CITADO.test(t) ? periodoPassado(t, hoje, data) : { data: somaDias(hoje, -89), ate: hoje };
    if (n) return { tipo: "faltas", ...p, nome: n };
  }
  // "quantas vezes a Ana veio?", "o Joaquim veio quantas vezes?": última vinda, última falta e próximo horário (só leitura;
  // antes abria o cartão de MARCAR PRESENÇA para "quantas ana")
  const vezesVeio = /^quant[oa]s vezes (?:a |o )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:veio|vem|compareceu|esteve aqui|apareceu|frequentou)\b.*$/.exec(t)?.[1]
    ?? /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:veio|compareceu|apareceu) quant[oa]s vezes\b.*$/.exec(t)?.[1];
  if (vezesVeio && !/\b(?:quem|alguem|ninguem|gente|voce|eu|nos|pacientes|alunos|alunas|todos?|hoje|amanha|ontem|semana|mes)\b/.test(vezesVeio)) {
    const n = limparNome(vezesVeio, []);
    if (n) return { tipo: "ultima_visita", nome: n };
  }
  // "quem não veio ontem", "quantos faltaram essa semana": lista de faltas (antes virava "marcar falta" do paciente "quem")
  if (/\bfaltas\b|\bquem faltou\b|\b(?:quem|quantos?|quantas?) (?:nao (?:veio|vieram|compareceu|compareceram|apareceu|apareceram)|falt(?:ou|aram))\b/.test(t)) {
    return { tipo: "faltas", ...periodoPassado(t, hoje, data) };
  }
  // "quem chegou hoje?", "quantos vieram?": agenda do dia com quem já veio (só leitura; antes abria "marcar presença" do paciente "quem")
  // "quem ainda não chegou?", "quem atendeu hoje?": também só leitura (antes abria "marcar presença" do paciente "quem nao")
  // "chegou alguém?", "já chegou?", "alguém já chegou?", "chegou algum paciente?": idem (antes cartão de presença de
  // um paciente "alguem" ou sem nome)
  if (/^(?:quem|quant[oa]s(?: pacientes)?) (?:ja |ainda nao |ainda )?(?:chegou|chegaram|veio|vieram|compareceu|compareceram|esta aqui|estao aqui|foi atendid[oa]|foram atendid[oa]s)\b/.test(t)
    || /^(?:ja )?(?:chegou|chegaram)(?: (?:alguem|algum paciente|alguma paciente|algum aluno|alguma aluna|ninguem))?(?: (?:ja|ainda|hoje|agora))?$|^(?:alguem|algum paciente|alguma paciente|algum aluno|alguma aluna) (?:ja )?(?:chegou|veio)(?: (?:ja|ainda|hoje|agora))?$/.test(t)
    || /^quem (?:ja )?(?:atendeu|atenderam)\b/.test(t)) {
    // "quem veio essa semana?": de segunda até hoje; "quem veio semana passada?": a semana anterior inteira (antes só um dia)
    if (data?.semana) {
      const ini = data.data === hoje ? somaDias(hoje, -((dow(hoje) + 6) % 7)) : data.data;
      return { tipo: "agenda", data: ini, ate: data.data === hoje ? hoje : somaDias(ini, 6 - dow(ini) || 6), profissional: acharNaLista(t, ctx.profissionais) };
    }
    // "quantos pacientes vieram esse mês?", "quem veio no mês passado?": do dia 1 até hoje / o mês passado inteiro
    // (antes mostrava só hoje). Só leitura.
    if (!data && /\bmes\b/.test(t) && !/\b(?:mes que vem|proximo mes)\b/.test(t)) return { tipo: "agenda", ...periodoPassado(t, hoje, data), profissional: acharNaLista(t, ctx.profissionais) };
    const d = data?.data ?? hoje;
    return { tipo: "agenda", data: d, ate: d, profissional: acharNaLista(t, ctx.profissionais) };
  }
  // "quem tenho agora?", "quem está agora?": agenda de hoje (só leitura)
  // "tem alguém agora?", "quem está na sala agora?", "tem paciente agora?": mesma agenda de hoje (antes "não entendi")
  // "quem atende agora?", "quem está atendendo agora?", "quem chega agora?", "o que tenho agora?": idem (antes "não entendi")
  if (/^quem (?:eu )?(?:tenho|tem|esta|ta|e|atendo|estou atendendo|atende|esta atendendo|ta atendendo|chega|vem|entra) agora$|^o que (?:eu )?(?:tenho|tem|temos) (?:agora|neste momento|nesse momento)$|^(?:tem|ha|temos|tenho) (?:alguem|algum paciente|paciente|atendimento|aula) (?:agora|neste momento|nesse momento|na sala(?: agora)?)$|^quem (?:esta|ta|estao|tao) (?:na sala|no studio|no estudio|sendo atendid[oa]s?|em atendimento)(?: agora)?$/.test(t)) return { tipo: "agenda", data: hoje, ate: hoje, profissional: null };
  // "A Alice confirmou?", "O Joaquim veio hoje?", "A Alice faltou?": PERGUNTA (com "?") é só leitura.
  // Sem "?" ("Alice chegou") continua abrindo o cartão de Confirmar como antes.
  if (/\?\s*$/.test(original) && !/\b(?:marc\w*|registr\w*|lanc\w*|confirm(?:ar|e|a)|bot\w*|coloc\w*)\b/.test(t)) {
    const q = /^(?:(?:a|o) )?(?:paciente )?([a-z][a-z ]*?) (?:ja )?(?:nao )?(confirmou|veio|chegou|compareceu|faltou|apareceu)\b/.exec(t);
    const n = q?.[1] && !/^(?:quem|quant)/.test(q[1]) ? limparNome(q[1], []) : "";
    if (n) return q?.[2] === "confirmou" ? { tipo: "consultar_paciente", nome: n } : { tipo: "ultima_visita", nome: n };
  }
  // "confirmar amanhã", "confirmar todos de amanhã": sem paciente, mostra quem falta confirmar no dia
  // (antes abria o cartão de Confirmar pedindo "Qual paciente?")
  if (/^(?:confirm(?:ar|e|a))\b/.test(t) && !/\b(agend\w*|marc\w*)\b/.test(t) && !nome(/\b(confirm\w*|tud[oa]|todo (?:o )?mundo|galera|pessoal|geral|(?:as |os )?(?:presencas?|sessoes|atendimentos|agendamentos|consultas|horarios|pacientes))\b/g)) {
    // "confirmar presenças de amanhã", "confirmar as sessões de hoje": também é a lista do dia
    // (antes abria o cartão de Confirmar para um paciente chamado "presenças")
    return { tipo: "nao_confirmados", data: data?.data ?? somaDias(hoje, 1) };
  }
  if (/\bconfirm\w*\b/.test(t) && !/\b(agend\w*|marc\w*)\b/.test(t)) return { tipo: "status", status: "confirmado", nome: nome(/\bconfirm\w*\b/g), data: data?.data ?? null };
  // "falta de ontem", "faltou hoje" (sem paciente e sem verbo de marcar): lista de faltas do dia, só leitura
  // (antes abria o cartão de MARCAR FALTA sem paciente). "Marcar falta" sem nome continua abrindo o cartão.
  if (/\bfalt\w*\b/.test(t) && data && !/\b(?:marc|registr|lanc|coloc|bot)\w*\b|^d(?:ar|a|e) falta\b/.test(t) && !nome(/\b(falt\w*|nao|veio|compareceu|apareceu)\b/g)) {
    return { tipo: "faltas", ...periodoPassado(t, hoje, data) };
  }
  if (/\b(falt\w*|nao veio|nao compareceu|nao apareceu)\b/.test(t)) return { tipo: "status", status: "faltou", nome: nome(/\b(marc\w*|bot\w*|coloc\w*|dar|falt\w*|nao|veio|compareceu|apareceu)\b/g), data: data?.data ?? null };
  if (/\b(marc\w*|registr\w*|lanc\w*|d[aeo]r?|coloc\w*|bot\w*) (a )?presenca\b/.test(t)) return { tipo: "status", status: "compareceu", nome: nome(/\b(marc\w*|registr\w*|lanc\w*|d[aeo]r?|coloc\w*|bot\w*|presenca)\b/g), data: data?.data ?? null };
  // "quantas vezes alguém veio?" é pergunta: não abre cartão de presença para "quantas alguem"
  if (/\b(compareceu|veio|chegou|esta aqui|presente|atendid[oa])\b/.test(t) && !/^quant[oa]s\b/.test(t)) return { tipo: "status", status: "compareceu", nome: nome(/\b(marc\w*|compareceu|veio|chegou|esta|aqui|presente|atendid[oa])\b/g), data: data?.data ?? null };

  // "quando tem horário pra pilates?", "quando a Carla tem vaga?", "quando tem vaga com a Mariana?": próximo horário livre
  // (antes "não entendi" ou a ficha de uma paciente "Carla"). "Quando a Ana tem horário?" (paciente) segue como antes.
  {
    const q = /^quando (?:(?:a|o) ([a-z]+) )?(?:tem|teria|tera|vai ter|abre|abriria) (?:algum |alguma )?(?:horario|vaga)s?(?: (?:livres?|vag[oa]s?|disponive(?:l|is)))?(?: (?:com|da|do|pra|para|de) (?:a |o )?([a-z ]+))?$/.exec(t);
    const prof = q ? acharNaLista(q[1] ?? q[2] ?? "", ctx.profissionais) : null;
    const serv = q ? acharNaLista(q[2] ?? "", ctx.servicos) : null;
    if (q && (q[1] ? prof : !q[2] || prof || serv)) return { tipo: "proximo_livre", profissional: prof, servico: serv };
  }
  // Próximo horário livre
  if (/\bproxim\w* (horario |vaga )?(livre|vaga|vago|disponivel)\b|\bprimeira vaga\b/.test(t)) {
    const prof = /\b(?:do|da|de|com) ([a-z ]+)$/.exec(t);
    return { tipo: "proximo_livre", profissional: prof?.[1] ? acharNaLista(prof[1], ctx.profissionais) : acharNaLista(t, ctx.profissionais), servico: acharNaLista(t, ctx.servicos) };
  }

  // Agendamento fixo semanal
  if (/\b(agend\w*|marc\w*)\b/.test(t) && /\b(toda|todas|todo|todos|semanal|fixo|fixa|por \w+ (semanas|meses|mes))\b/.test(t)) {
    const base = entenderComando(original.replace(/\b(toda|todas|todo|todos)\b/gi, " ").replace(/\b(as|os)\b(?=\s+(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo))/gi, " ").replace(/\bpor\s+\S+\s+(semanas|meses|m[eê]s)\b/gi, " ").replace(/\b(semanal|fixo|fixa)\b/gi, " ").replace(/^\s*repet\w*\s+/i, " "), hoje, ctx);
    const n = /\bpor (\w+) (semanas|meses|mes)\b/.exec(t);
    let semanas = 4;
    if (n?.[1] && n[2]) semanas = (numeroPalavra(n[1]) ?? 4) * (/mes/.test(n[2]) ? 4 : 1);
    // "agenda 10 sessões pra Ana toda terça", "pacote de 8 aulas toda sexta": com um só dia da semana, cada sessão
    // é uma semana (antes ficava sempre em 4). "2 vezes por semana" não conta como quantidade.
    const qtd = /\b(\d{1,2}|[a-z]+) (?:sessoes|aulas|vezes|atendimentos|consultas)\b(?! (?:por|na|a|em) semana)/.exec(t);
    const dias = t.match(/\b(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)s?\b/g) ?? [];
    if (!n && qtd?.[1] && numeroPalavra(qtd[1]) && dias.length === 1) semanas = numeroPalavra(qtd[1]) ?? 4;
    if (base.tipo === "agendar") return { ...base, tipo: "agendar_serie", semanas: Math.min(Math.max(semanas, 2), 26) };
  }
  return null;
}
