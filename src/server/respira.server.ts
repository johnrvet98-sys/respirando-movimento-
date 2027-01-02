// Ferramentas da Respira (consultas e propostas de ação) — só no servidor, com o login do usuário (RLS).
import { fmtDate, fmtTime, localToISO, TZ } from "@/lib/format";
import { horariosLivres } from "@/lib/slots";
import { entenderComando, exemplosParecidos, feriadoNacional, type Intencao } from "@/lib/respira-comandos";

const DURACAO_PADRAO = 50;

export type AcaoRespira =
  | { id: string; tipo: "agendar"; resumo: string; paciente_id: string | null; paciente_novo: { nome: string; telefone: string | null } | null; profissional_id: string; servico_id: string | null; inicio: string; fim: string; observacoes: string | null }
  | { id: string; tipo: "remarcar"; resumo: string; agendamento_id: string; profissional_id: string; inicio: string; fim: string }
  | { id: string; tipo: "cancelar"; resumo: string; agendamento_id: string }
  | { id: string; tipo: "agendar_serie"; resumo: string; paciente_id: string | null; paciente_novo: { nome: string; telefone: string | null } | null; profissional_id: string; servico_id: string | null; horarios: { inicio: string; fim: string }[] }
  | { id: string; tipo: "status"; resumo: string; agendamento_id: string; status: "agendado" | "confirmado" | "faltou" | "compareceu" }
  | { id: string; tipo: "whatsapp"; resumo: string; telefone: string; texto: string; paciente_id: string | null; lead_id: string | null }
  | { id: string; tipo: "lembretes"; resumo: string; agendamento_ids: string[] }
  | { id: string; tipo: "mover_lead"; resumo: string; lead_id: string; etapa_id: string }
  | { id: string; tipo: "atualizar_telefone"; resumo: string; paciente_id: string; telefone: string; versao: string }
  | { id: string; tipo: "pagamento"; resumo: string; paciente_id: string; valor: number; forma: string };

export type Link = { rotulo: string; para?: string; url?: string };

export type Ctx = { supabase: any; userId: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export const dataLocal = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date(iso));
export const diaSemana = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" }).format(new Date(iso));
const minutosDaHora = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

export type Entrada = Record<string, string | boolean | undefined>;

/** Outros atendimentos no mesmo horário (por profissional ou por paciente). Aulas em grupo são permitidas. */
async function temConflito(ctx: Ctx, profissionalId: string, inicio: string, fim: string, ignorar?: string, coluna: "profissional_id" | "paciente_id" = "profissional_id") {
  let q = ctx.supabase
    .from("agendamentos")
    .select("id, inicio, fim, pacientes(nome)")
    .eq(coluna, profissionalId)
    .neq("status", "cancelado")
    .lt("inicio", fim)
    .gt("fim", inicio);
  if (ignorar) q = q.neq("id", ignorar);
  const { data } = await q.limit(1);
  return (data ?? [])[0] as { inicio: string; pacientes: { nome: string } | null } | undefined;
}

export async function executarFerramenta(ctx: Ctx, nome: string, e: Entrada, acoes: AcaoRespira[]): Promise<unknown> {
  const db = ctx.supabase;
  switch (nome) {
    case "buscar_pacientes": {
      const busca = String(e["busca"] ?? "");
      const dig = busca.replace(/\D/g, "");
      const palavras = norm(busca).split(" ").filter((w) => w.length > 1);
      let q = db.from("pacientes").select("id, nome, apelido, telefone_e164, data_nascimento, ativo").limit(400);
      if (dig.length >= 8) q = q.ilike("telefone_e164", `%${dig.slice(-8)}%`);
      const { data } = await q.order("nome");
      // cadastros excluídos (ativo = false) não aparecem para a Respira
      const lista = ((data ?? []) as { id: string; nome: string; apelido?: string | null; telefone_e164: string | null; data_nascimento: string | null; ativo: boolean }[]).filter((p) => p.ativo !== false);
      // o apelido conta como parte do nome: "Zé" acha o José cadastrado com apelido "Zé"
      const nomeEApelido = (p: (typeof lista)[number]) => norm(`${p.nome} ${p.apelido ?? ""}`);
      const porApelido = dig.length >= 8 ? [] : lista.filter((p) => p.apelido && norm(p.apelido) === norm(busca));
      const achados = porApelido.length ? porApelido : dig.length >= 8 ? lista : lista.filter((p) => palavras.every((w) => nomeEApelido(p).split(" ").some((n) => n.startsWith(w))));
      const parciais = achados.length ? achados : lista.filter((p) => palavras.some((w) => w.length > 2 && nomeEApelido(p).includes(w)));
      return { encontrados: parciais.slice(0, 8).map(({ apelido: _apelido, ...p }) => p), aviso: achados.length ? undefined : parciais.length ? "Sem correspondência exata; estes são parecidos." : "Nenhum paciente encontrado." };
    }
    case "listar_profissionais_e_servicos": {
      const [p, s] = await Promise.all([
        db.from("profissionais").select("id, nome, especialidade").eq("ativo", true).order("nome"),
        db.from("servicos").select("id, nome, duracao_min").eq("ativo", true).order("nome"),
      ]);
      return { profissionais: p.data ?? [], servicos: s.data ?? [] };
    }
    case "consultar_agenda": {
      const ini = String(e["data_inicio"]);
      const fim = String(e["data_fim"] ?? ini);
      let q = db
        .from("agendamentos")
        .select("id, inicio, fim, status, observacoes, pacientes(id, nome), profissionais(id, nome), servicos(nome)")
        .gte("inicio", localToISO(ini, "00:00"))
        .lt("inicio", localToISO(somaDiasIso(fim, 1), "00:00"))
        .order("inicio")
        // limite interno maior só para o resumo do mês (a IA usa o padrão de 80)
        .limit(Math.min(Number(e["limite"]) || 80, 2000));
      if (e["paciente_id"]) q = q.eq("paciente_id", e["paciente_id"]);
      if (e["profissional_id"]) q = q.eq("profissional_id", e["profissional_id"]);
      if (!e["incluir_cancelados"]) q = q.neq("status", "cancelado");
      const { data, error } = await q;
      if (error) return { erro: error.message };
      return {
        atendimentos: (data ?? []).map((a: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
          agendamento_id: a.id,
          data: fmtDate(a.inicio),
          dia: diaSemana(a.inicio),
          hora: `${fmtTime(a.inicio)}–${fmtTime(a.fim)}`,
          status: a.status,
          paciente: a.pacientes?.nome,
          profissional: a.profissionais?.nome,
          servico: a.servicos?.nome ?? null,
          obs: a.observacoes,
        })),
      };
    }
    case "horarios_livres": {
      const data = String(e["data"]);
      let duracao = DURACAO_PADRAO;
      if (e["servico_id"]) {
        const { data: s } = await db.from("servicos").select("duracao_min").eq("id", e["servico_id"]).maybeSingle();
        duracao = s?.duracao_min ?? duracao;
      }
      let jq = db.from("profissional_horarios").select("profissional_id, dia_semana, inicio, fim, profissionais!inner(ativo)").eq("profissionais.ativo", true);
      if (e["profissional_id"]) jq = jq.eq("profissional_id", e["profissional_id"]);
      const [{ data: janelas }, { data: ocupados }, { data: profs }] = await Promise.all([
        jq,
        db.from("agendamentos").select("profissional_id, inicio, fim").neq("status", "cancelado").gte("inicio", localToISO(data, "00:00")).lt("inicio", localToISO(somaDiasIso(data, 1), "00:00")),
        db.from("profissionais").select("id, nome"),
      ]);
      if (!janelas?.length) return { aviso: "Nenhum horário de atendimento cadastrado para isso (Fisioterapeutas → Editar → Horários). Pode agendar mesmo assim num horário que o usuário escolher." };
      const slots = horariosLivres({ data, duracaoMin: duracao, janelas, ocupados: ocupados ?? [], agora: new Date(), antecedenciaMin: 0 });
      const nomes = new Map((profs ?? []).map((p: { id: string; nome: string }) => [p.id, p.nome]));
      const porProf: Record<string, string[]> = {};
      for (const s of slots) (porProf[String(nomes.get(s.profissional_id) ?? s.profissional_id)] ??= []).push(fmtTime(s.inicio));
      return { data, duracao_min: duracao, livres: porProf };
    }
    case "propor_agendamento": {
      const data = String(e["data"] ?? "");
      const hora = String(e["hora"] ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{1,2}:\d{2}$/.test(hora)) return { erro: "Data ou hora inválida" };
      const [{ data: prof }, serv, pac] = await Promise.all([
        db.from("profissionais").select("id, nome, ativo").eq("id", e["profissional_id"]).maybeSingle(),
        e["servico_id"] ? db.from("servicos").select("id, nome, duracao_min").eq("id", e["servico_id"]).maybeSingle() : Promise.resolve({ data: null }),
        e["paciente_id"] ? db.from("pacientes").select("id, nome").eq("id", e["paciente_id"]).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (!prof) return { erro: "Profissional não encontrado" };
      if (e["paciente_id"] && !pac.data) return { erro: "Paciente não encontrado" };
      const novoNome = String(e["paciente_novo_nome"] ?? "").trim();
      if (!pac.data && !novoNome) return { erro: "Informe o paciente (busque com buscar_pacientes)" };
      const inicio = localToISO(data, hora.padStart(5, "0"));
      if (new Date(inicio).getTime() < Date.now() - 5 * 60000) return { erro: "Esse horário já passou" };
      const fim = new Date(new Date(inicio).getTime() + (serv.data?.duracao_min ?? DURACAO_PADRAO) * 60000).toISOString();
      // O mesmo paciente não pode estar em dois lugares; vários pacientes com o mesmo profissional (grupo) pode.
      const doPaciente = pac.data ? await temConflito(ctx, pac.data.id, inicio, fim, undefined, "paciente_id") : undefined;
      if (doPaciente) return { erro: `${pac.data!.nome} já tem atendimento às ${fmtTime(doPaciente.inicio)} nesse dia.` };
      const junto = await temConflito(ctx, prof.id, inicio, fim);
      const nomePac = (pac.data?.nome ?? `${novoNome} (paciente novo)`) + (junto ? ` (junto com ${junto.pacientes?.nome ?? "outro paciente"})` : "");
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "agendar",
        resumo: `${nomePac} · ${serv.data?.nome ?? "Atendimento"} com ${prof.nome} · ${diaSemana(inicio)}, ${fmtDate(inicio)} às ${fmtTime(inicio)}`,
        paciente_id: pac.data?.id ?? null,
        paciente_novo: pac.data ? null : { nome: novoNome, telefone: String(e["paciente_novo_telefone"] ?? "") || null },
        profissional_id: prof.id,
        servico_id: serv.data?.id ?? null,
        inicio,
        fim,
        observacoes: String(e["observacoes"] ?? "") || null,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
    case "propor_remarcacao": {
      const { data: a } = await db.from("agendamentos").select("id, inicio, fim, profissional_id, status, pacientes(nome), profissionais(nome)").eq("id", e["agendamento_id"]).maybeSingle();
      if (!a) return { erro: "Atendimento não encontrado" };
      const profId = String(e["profissional_id"] ?? a.profissional_id);
      const inicio = localToISO(String(e["data"]), String(e["hora"]).padStart(5, "0"));
      const fim = new Date(new Date(inicio).getTime() + (new Date(a.fim).getTime() - new Date(a.inicio).getTime())).toISOString();
      const { data: ag } = await db.from("agendamentos").select("paciente_id").eq("id", a.id).maybeSingle();
      const c = ag ? await temConflito(ctx, ag.paciente_id, inicio, fim, a.id, "paciente_id") : undefined;
      if (c) return { erro: `${a.pacientes?.nome ?? "O paciente"} já tem outro atendimento às ${fmtTime(c.inicio)} nesse dia.` };
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "remarcar",
        resumo: `${a.pacientes?.nome}: de ${fmtDate(a.inicio)} ${fmtTime(a.inicio)} para ${diaSemana(inicio)}, ${fmtDate(inicio)} às ${fmtTime(inicio)}`,
        agendamento_id: a.id,
        profissional_id: profId,
        inicio,
        fim,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
    case "propor_cancelamento": {
      const { data: a } = await db.from("agendamentos").select("id, inicio, pacientes(nome), profissionais(nome)").eq("id", e["agendamento_id"]).maybeSingle();
      if (!a) return { erro: "Atendimento não encontrado" };
      const acao: AcaoRespira = {
        id: crypto.randomUUID(),
        tipo: "cancelar",
        resumo: `Cancelar ${a.pacientes?.nome} · ${fmtDate(a.inicio)} às ${fmtTime(a.inicio)} com ${a.profissionais?.nome}`,
        agendamento_id: a.id,
      };
      acoes.push(acao);
      return { ok: true, mostrado_para_confirmar: acao.resumo };
    }
  }
  return { erro: "Ferramenta desconhecida" };
}


// ---------------------------------------------------------------------------
// Modo comandos (sem IA): entende frases fixas e usa as mesmas ferramentas acima.
// ---------------------------------------------------------------------------

export type Resposta = { texto: string; sugestoes: string[]; links?: Link[] };
export type PacienteAchado = { id: string; nome: string };
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export async function acharPaciente(ctx: Ctx, nome: string): Promise<{ um?: PacienteAchado; varios?: PacienteAchado[] }> {
  const r = (await executarFerramenta(ctx, "buscar_pacientes", { busca: nome }, [])) as { encontrados: PacienteAchado[]; aviso?: string };
  const lista = r.encontrados ?? [];
  const exato = lista.filter((p) => norm(p.nome) === norm(nome));
  if (exato[0] && exato.length === 1) return { um: exato[0] };
  if (lista[0] && lista.length === 1 && !r.aviso) return { um: lista[0] };
  return { varios: lista };
}

export function comandoAgendar(i: Extract<Intencao, { tipo: "agendar" }> | Omit<Extract<Intencao, { tipo: "agendar_serie" }>, "tipo">, o: Partial<{ nome: string; data: string; hora: string; servico: string; profissional: string; novo: boolean }> = {}) {
  const v = { ...i, ...o };
  return [
    "agendar",
    v.novo ? "novo paciente" : "",
    v.nome,
    v.data ? `dia ${ddmm(v.data)}` : "",
    v.hora ? `às ${v.hora.replace(":00", "h").replace(":", "h")}` : "",
    v.servico ?? "",
    v.profissional ? `com ${v.profissional}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function linhasAgenda(itens: { data: string; dia: string; hora: string; paciente?: string; profissional?: string; servico: string | null; status: string }[], comData: boolean) {
  return itens
    .map((a) => `• ${comData ? `${a.dia.split("-")[0]} ${a.data.slice(0, 5)} ` : ""}${a.hora.split("–")[0]} ${a.paciente ?? ""}${a.servico ? ` (${a.servico})` : ""} – ${a.profissional?.split(" ")[0] ?? ""}${a.status === "confirmado" ? " ✓" : a.status === "solicitado" ? " ⏳" : a.status === "compareceu" ? " · veio" : a.status === "faltou" ? " · faltou" : ""}`)
    .join("\n");
}

// "horário de pico", "dia mais movimentado": conta os atendimentos (sem cancelados) por dia da semana e por horário de
// início e mostra os três mais cheios de cada. Função pura, testada.
export function resumoPico(itens: { dia: string; hora: string; status: string }[], periodo: string, quem = "") {
  const validos = itens.filter((a) => a.status !== "cancelado");
  if (!validos.length) return `Nenhum atendimento${quem} ${periodo} para calcular o horário de pico.`;
  const contar = (chave: (a: (typeof validos)[number]) => string) => {
    const m = new Map<string, number>();
    for (const a of validos) { const k = chave(a); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  };
  const dias = contar((a) => (a.dia.split("-")[0] ?? "").trim());
  const horas = contar((a) => { const h = a.hora.split("–")[0]?.slice(0, 2) ?? ""; return /^\d\d$/.test(h) ? `${h}h` : ""; });
  const fmt = (l: [string, number][]) => l.map(([k, n], idx) => `${idx === 0 ? "🔝 " : ""}${k} (${n})`).join(" · ");
  const linhas = [`Movimento${quem} ${periodo}: ${validos.length} ${validos.length === 1 ? "atendimento" : "atendimentos"}.`];
  if (dias.length > 1) linhas.push(`Dias mais cheios: ${fmt(dias)}`);
  if (horas.length) linhas.push(`Horários mais cheios: ${fmt(horas)}`);
  return linhas.join("\n");
}

// "quem é o próximo?", "quem tenho agora?": quem está em atendimento agora e quem vem a seguir (hoje), antes da lista.
// Faltas e quem já veio não contam como "a seguir". agora = "HH:MM" no fuso da clínica.
export function destaqueAgora(itens: { hora: string; paciente?: string; profissional?: string; servico: string | null; status: string }[], agora: string) {
  const ini = (x: { hora: string }) => x.hora.split("–")[0] ?? "";
  const fim = (x: { hora: string }) => x.hora.split("–")[1] ?? ini(x);
  const quem = (x: (typeof itens)[number]) => `${ini(x)} ${x.paciente ?? ""}${x.servico ? ` (${x.servico})` : ""}${x.profissional ? ` – ${x.profissional.split(" ")[0]}` : ""}`;
  const ativos = itens.filter((x) => x.status !== "faltou");
  const emCurso = ativos.filter((x) => ini(x) <= agora && agora < fim(x));
  const seguinte = ativos.filter((x) => ini(x) > agora && x.status !== "compareceu").sort((a, b) => ini(a).localeCompare(ini(b)));
  const proxHora = seguinte[0] ? ini(seguinte[0]) : null;
  const proximos = proxHora ? seguinte.filter((x) => ini(x) === proxHora) : [];
  const linhas = [
    emCurso.length ? `Agora: ${emCurso.map(quem).join(" · ")}` : "",
    proximos.length ? `A seguir: ${proximos.map(quem).join(" · ")}` : `Não há mais atendimentos hoje depois das ${agora.replace(":", "h")}.`,
  ].filter(Boolean);
  return linhas.join("\n");
}

export async function responderComando(ctx: Ctx, texto: string, acoes: AcaoRespira[], opts: { origem?: string } = {}): Promise<Resposta> {
  const db = ctx.supabase;
  const hoje = dataLocal(new Date().toISOString());
  const [{ data: servs }, { data: profs }, { data: meuProf }] = await Promise.all([
    db.from("servicos").select("id, nome").eq("ativo", true).order("nome"),
    db.from("profissionais").select("id, nome").eq("ativo", true).order("nome"),
    db.from("profissionais").select("id, nome").eq("user_id", ctx.userId).eq("ativo", true).maybeSingle(),
  ]);
  const servicos = (servs ?? []) as { id: string; nome: string }[];
  const profissionais = (profs ?? []) as { id: string; nome: string }[];
  const i = entenderComando(texto, hoje, { servicos: servicos.map((s) => s.nome), profissionais: profissionais.map((p) => p.nome) });
  const profId = (nome: string | null) => profissionais.find((p) => p.nome === nome)?.id;
  const { responderExtra } = await import("@/server/respira-extra.server");
  const extra = await responderExtra({ ctx, i, texto, acoes, hoje, servicos, profissionais, meuProf: meuProf as { id: string; nome: string } | null, ...(opts.origem === undefined ? {} : { origem: opts.origem }) });
  if (extra) return extra;

  switch (i.tipo) {
    case "agenda": {
      const longo = i.data !== i.ate && somaDiasIso(i.data, 8) <= i.ate;
      const r = (await executarFerramenta(ctx, "consultar_agenda", { data_inicio: i.data, data_fim: i.ate, profissional_id: profId(i.profissional), ...(longo ? { limite: 2000 } : {}) }, [])) as { atendimentos?: Parameters<typeof linhasAgenda>[0] };
      const periodo = i.data === i.ate ? (i.data === hoje ? "hoje" : `${diaSemana(`${i.data}T15:00:00Z`)}, ${ddmm(i.data)}`) : `de ${ddmm(i.data)} a ${ddmm(i.ate)}`;
      const quem = `${i.servico ? ` de ${i.servico}` : ""}${i.profissional ? ` de ${i.profissional.split(" ")[0]}` : ""}`;
      // "aulas de pilates amanhã": só os atendimentos daquele serviço
      const doServico = (x: { servico: string | null }) => !i.servico || norm(x.servico) === norm(i.servico);
      const noHorario = (x: { hora: string }) => { const [ini = "", fim = ""] = x.hora.split("–"); return !i.hora || (ini <= i.hora && (fim ? i.hora < fim : ini === i.hora)); };
      // turno ("de manhã" até 12h, "à tarde" 12h–18h, "à noite" a partir das 18h), pelo horário de início
      const noTurno = (x: { hora: string }) => {
        if (!i.turno) return true;
        const h = Number(x.hora.slice(0, 2));
        return i.turno === "manha" ? h < 12 : i.turno === "tarde" ? h >= 12 && h < 18 : h >= 18;
      };
      const lista = (r.atendimentos ?? []).filter(doServico).filter(noHorario).filter(noTurno);
      const turnoTxt = i.turno ? ` ${i.turno === "manha" ? "de manhã" : i.turno === "tarde" ? "à tarde" : "à noite"}` : "";
      // "horário de pico", "dia mais movimentado": qual dia da semana e qual horário têm mais atendimentos no período
      if (i.pico) {
        const txt = resumoPico(lista, periodo, quem);
        return { texto: txt, sugestoes: lista.length ? ["Taxa de ocupação da semana", "Horários livres amanhã"] : [] };
      }
      if (i.hora) {
        const h = i.hora.replace(":00", "h").replace(":", "h");
        // "tem alguém marcado amanhã às 10h?" vazio: diz quantos atendimentos há no resto do dia e oferece a agenda
        // completa (antes só "Ninguém às 10h", sem saber se o dia estava vazio)
        if (!lista.length) {
          const noDia = i.data === i.ate ? (r.atendimentos ?? []).filter(doServico).length : 0;
          const agendaDia = i.data === hoje ? "Agenda de hoje" : i.data === somaDiasIso(hoje, 1) ? "Agenda de amanhã" : `Agenda do dia ${ddmm(i.data)}`;
          const noDiaTxt = noDia ? ` Há ${noDia} ${noDia === 1 ? "atendimento" : "atendimentos"} em outros horários nesse dia.` : "";
          return { texto: `Ninguém${quem} às ${h} ${periodo}.${noDiaTxt}`, sugestoes: [...(noDia ? [agendaDia] : []), ...(i.ate >= hoje ? [`Horários livres ${i.data === hoje ? "hoje" : `dia ${ddmm(i.data)}`}`] : [])] };
        }
        return { texto: `Às ${h} ${periodo}${quem} (${lista.length} ${lista.length === 1 ? "paciente" : "pacientes"}):\n${linhasAgenda(lista, false)}`, sugestoes: [] };
      }
      if (!lista.length) {
        // dia vazio ("tem alguém amanhã?" no feriado): além dos horários livres, botão para ver o dia seguinte, para
        // a conversa não parar ali; dia que já passou não oferece horário livre
        const seguinte = i.data === i.ate ? somaDiasIso(i.data, 1) : null;
        // feriado nacional fixo (01/01, 25/12...): diz qual é e oferece a volta, em vez de horários livres no feriado
        const feriado = i.data === i.ate ? feriadoNacional(i.data) : null;
        const sugestoes = [
          ...(i.ate >= hoje && !feriado ? [`Horários livres ${i.data === hoje ? "hoje" : `dia ${ddmm(i.data)}`}`] : []),
          ...(seguinte ? [seguinte === somaDiasIso(hoje, 1) ? "Agenda de amanhã" : `Agenda do dia ${ddmm(seguinte)}`] : []),
          ...(feriado && i.data >= hoje ? ["Agenda do próximo dia útil"] : []),
        ];
        // "acupuntura amanhã" sem nenhuma: diz quantos atendimentos de outros serviços há no dia e oferece a agenda
        // completa (antes parecia que o dia estava vazio)
        // "avaliações da semana" sem nenhuma: idem para o período inteiro (antes só avisava num dia só)
        const outros = i.servico ? (r.atendimentos ?? []).filter(noHorario).filter(noTurno).length : 0;
        const agendaCompleta = i.data === i.ate
          ? (i.data === hoje ? "Agenda de hoje" : i.data === somaDiasIso(hoje, 1) ? "Agenda de amanhã" : `Agenda do dia ${ddmm(i.data)}`)
          : i.data.slice(0, 4) === i.ate.slice(0, 4) ? `Agenda de ${ddmm(i.data)} a ${ddmm(i.ate)}` : null;
        if (outros && agendaCompleta) sugestoes.unshift(agendaCompleta);
        const outrosTxt = outros ? ` Há ${outros} ${outros === 1 ? "atendimento" : "atendimentos"} de outros serviços ${i.data === i.ate ? "nesse dia" : "nesse período"}.` : "";
        return { texto: `Nenhum atendimento${quem} ${periodo}${turnoTxt}${feriado ? ` (feriado: ${feriado})` : ""}.${outrosTxt}`, sugestoes: [...new Set(sugestoes)] };
      }
      // mês inteiro ("quantos atendimentos fizemos esse mês?"): resumo com totais em vez de centenas de linhas
      if (longo) {
        const conta = (st: string) => lista.filter((a) => a.status === st).length;
        const porProf = new Map<string, number>();
        for (const a of lista) { const p = a.profissional?.split(" ")[0] || "Sem profissional"; porProf.set(p, (porProf.get(p) ?? 0) + 1); }
        const partes = [
          conta("compareceu") && `• Vieram: ${conta("compareceu")}`,
          conta("faltou") && `• Faltaram: ${conta("faltou")}`,
          conta("confirmado") && `• Confirmados (a vir): ${conta("confirmado")}`,
          conta("agendado") && `• Agendados (a vir): ${conta("agendado")}`,
          conta("solicitado") && `• Aguardando aprovação: ${conta("solicitado")}`,
        ].filter(Boolean);
        const profs = !i.profissional && porProf.size > 1 ? `\nPor profissional: ${[...porProf].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(" · ")}` : "";
        // ano inteiro ("como foi o ano?", "balanço de 2026"): título "em 2026" e botões do ano, não do mês
        const anoTodo = i.data.endsWith("-01-01") && i.ate.slice(0, 4) === i.data.slice(0, 4) && i.ate.slice(5) >= "12-01";
        const anoNum = i.data.slice(0, 4);
        const esteAno = anoNum === hoje.slice(0, 4);
        const titulo = anoTodo ? `em ${anoNum}${esteAno && i.ate === hoje ? " (até hoje)" : ""}` : periodo;
        const corte = lista.length >= 2000 ? "\n(Contei os primeiros 2.000 atendimentos.)" : "";
        const sugestoesLongo = anoTodo
          ? [esteAno ? "Quanto recebemos este ano?" : `Quanto recebemos em ${anoNum}?`, esteAno ? "Quem mais faltou esse ano?" : `Faltas de ${anoNum}`]
          : ["Quanto recebemos este mês?", "Quem faltou essa semana?"];
        return { texto: `Atendimentos${quem} ${titulo}${turnoTxt}: ${lista.length} no total.${partes.length ? `\n${partes.join("\n")}` : ""}${profs}${corte}`, sugestoes: sugestoesLongo };
      }
      // quantos já confirmaram, para responder "quem confirmou amanhã" de relance
      const confirmados = lista.filter((a) => a.status === "confirmado").length;
      // e quantos já vieram, para responder "quem chegou hoje" / "quantos vieram" de relance
      const vieram = lista.filter((a) => a.status === "compareceu").length;
      const destaque = i.proximo && i.data === hoje ? `${destaqueAgora(lista, fmtTime(new Date().toISOString()))}\n\n` : "";
      // dia de hoje em diante com gente ainda sem confirmar: atalho para ver quem é (e mandar lembrete dali)
      const semConfirmar = lista.filter((a) => a.status === "agendado").length;
      const diaTxt = i.data === hoje ? "hoje" : i.data === somaDiasIso(hoje, 1) ? "amanhã" : `dia ${ddmm(i.data)}`;
      const sugestoes = i.data === i.ate && i.data >= hoje && semConfirmar ? [`Quem não confirmou ${diaTxt}?`] : [];
      // gente marcada em feriado nacional fixo ("agenda do ano novo"): avisa no título, para conferir se a clínica abre
      const feriadoDia = i.data === i.ate ? feriadoNacional(i.data) : null;
      const avisoFeriado = feriadoDia ? ` ⚠️ feriado: ${feriadoDia}` : "";
      return { sugestoes, texto: `${destaque}Agenda${quem} ${periodo}${turnoTxt}${avisoFeriado} (${lista.length} ${lista.length === 1 ? "atendimento" : "atendimentos"}${confirmados ? ` · ${confirmados} confirmado${confirmados === 1 ? "" : "s"} ✓` : ""}${vieram ? ` · ${vieram} já ${vieram === 1 ? "veio" : "vieram"}` : ""}):\n${linhasAgenda(lista, i.data !== i.ate)}` };
    }

    case "livres": {
      const r = (await executarFerramenta(ctx, "horarios_livres", { data: i.data, profissional_id: profId(i.profissional), servico_id: servicos.find((s) => s.nome === i.servico)?.id }, [])) as { livres?: Record<string, string[]>; aviso?: string };
      if (r.aviso) return { texto: r.aviso, sugestoes: [] };
      // turno ("tem vaga sexta de manhã?", "horários livres amanhã à tarde"): só os horários daquele período
      const noTurno = (h: string) => {
        if (!i.turno) return true;
        const hh = Number(h.slice(0, 2));
        return i.turno === "manha" ? hh < 12 : i.turno === "tarde" ? hh >= 12 && hh < 18 : hh >= 18;
      };
      const entradas = Object.entries(r.livres ?? {}).map(([p, hs]) => [p, hs.filter(noTurno)] as const).filter(([, hs]) => hs.length);
      const turnoTxt = i.turno ? ` ${i.turno === "manha" ? "de manhã" : i.turno === "tarde" ? "à tarde" : "à noite"}` : "";
      const dia = `${i.data === hoje ? "hoje" : `${diaSemana(`${i.data}T15:00:00Z`)}, ${ddmm(i.data)}`}${turnoTxt}`;
      // botões para continuar procurando: o dia inteiro (quando o turno não tinha vaga) e o dia seguinte
      const proximoDia = `Horários livres dia ${ddmm(somaDiasIso(i.data, 1))}`;
      const diaInteiro = `Horários livres ${i.data === hoje ? "hoje" : `dia ${ddmm(i.data)}`}`;
      // "amanhã tá cheio?": além dos livres, um botão para ver quem já está marcado no dia
      const agendaDia = `Agenda ${i.data === hoje ? "de hoje" : `do dia ${ddmm(i.data)}`}`;
      const temOutroTurno = !!i.turno && Object.values(r.livres ?? {}).some((hs) => hs.length);
      // "tenho vaga amanhã às 15h?": responde direto sobre aquela hora; se não estiver livre, os horários mais perto
      if (i.hora) {
        const alvo = minutosDaHora(i.hora);
        const horaTxt = i.hora.replace(":00", "h");
        const diaHora = i.data === hoje ? "hoje" : `${diaSemana(`${i.data}T15:00:00Z`)}, ${ddmm(i.data)}`;
        const todos = Object.entries(r.livres ?? {}).filter(([, hs]) => hs.length);
        const comVaga = todos.filter(([, hs]) => hs.includes(i.hora!)).map(([p]) => p.split(" ")[0]);
        if (comVaga.length) return { texto: `Sim! ${horaTxt} de ${diaHora} está livre${todos.length > 1 || i.profissional ? ` com ${comVaga.join(", ")}` : ""}.`, sugestoes: [diaInteiro, agendaDia] };
        const perto = todos
          .map(([p, hs]) => [p, [...hs].sort((a, b) => Math.abs(minutosDaHora(a) - alvo) - Math.abs(minutosDaHora(b) - alvo)).slice(0, 3).sort()] as const)
          .filter(([, hs]) => hs.length);
        if (!perto.length) return { texto: `${horaTxt} de ${diaHora} não está livre, e não há outros horários livres nesse dia.`, sugestoes: [proximoDia] };
        return { texto: `${horaTxt} de ${diaHora} não está livre. Horários mais perto:\n${perto.map(([p, hs]) => `• ${p.split(" ")[0]}: ${hs.join(", ")}`).join("\n")}`, sugestoes: [diaInteiro, proximoDia] };
      }
      if (!entradas.length) return { texto: `Sem horários livres ${dia}.`, sugestoes: temOutroTurno ? [diaInteiro, proximoDia] : [proximoDia] };
      // "onde encaixo a Ana amanhã?": atalho para agendar a Ana no primeiro horário livre (passa pelo cartão de Confirmar)
      const [profLivre, horasLivres] = entradas[0];
      const agendarNome = i.nome ? [`Agendar ${nomeOriginal(texto, i.nome)} dia ${ddmm(i.data)} às ${horasLivres[0]} com ${profLivre}`] : [];
      return { texto: `Horários livres ${dia}:\n${entradas.map(([p, hs]) => `• ${p.split(" ")[0]}: ${hs.slice(0, 14).join(", ")}${hs.length > 14 ? "…" : ""}`).join("\n")}`, sugestoes: [...agendarNome, agendaDia, proximoDia] };
    }

    case "consultar_paciente": {
      const a = await acharPaciente(ctx, i.nome);
      if (!a.um) {
        if (!a.varios?.length) return { texto: `Não encontrei paciente com o nome “${nomeOriginal(texto, i.nome)}”.`, sugestoes: [] };
        return { texto: "Encontrei mais de um. Qual deles?", sugestoes: a.varios.slice(0, 5).map((p) => `Em que horário está ${p.nome}?`) };
      }
      const r = (await executarFerramenta(ctx, "consultar_agenda", { data_inicio: hoje, data_fim: somaDiasIso(hoje, 120), paciente_id: a.um.id }, [])) as { atendimentos?: Parameters<typeof linhasAgenda>[0] };
      const lista = r.atendimentos ?? [];
      if (!lista.length) return { texto: `${a.um.nome} não tem atendimentos marcados a partir de hoje.`, sugestoes: [`Agendar ${a.um.nome}`, `Quando ${a.um.nome} veio pela última vez?`, `Pacote de ${a.um.nome}`] };
      const total = lista.length === 1 ? "1 atendimento marcado" : `${lista.length} atendimentos marcados`;
      const resto = lista.length > 6 ? `\n… e mais ${lista.length - 6}. Veja todos na ficha.` : "";
      // "Pacote de X" fica sempre à mão: quem pergunta "quantas sessões a Ana tem?" muitas vezes quer o saldo do pacote
      return { texto: `${a.um.nome} tem ${total} a partir de hoje:\n${linhasAgenda(lista.slice(0, 6), true)}${resto}`, sugestoes: [...(lista.length > 6 ? [`Abrir ficha de ${a.um.nome}`] : []), `Pacote de ${a.um.nome}`] };
    }

    case "agendar": {
      // "encaixe hoje à tarde" (sem paciente): pergunta o nome e já oferece ver os horários livres do dia pedido
      if (!i.nome)
        return {
          texto: "Qual paciente? Ex.: “Agendar Joaquim Vilela quarta às 15h pilates”.",
          sugestoes: i.data ? [`Horários livres ${i.data === hoje ? "hoje" : `dia ${ddmm(i.data)}`}`] : [],
        };
      if (!i.data || !i.hora)
        return {
          texto: `Para agendar ${i.nome}, diga também o dia e a hora. Ex.: “${comandoAgendar(i, { data: i.data ?? somaDiasIso(hoje, 1), hora: i.hora ?? "15:00" })}”.`,
          sugestoes: [],
        };
      let pacienteId: string | undefined;
      let nomeExibido = i.nome;
      if (!i.novo) {
        const a = await acharPaciente(ctx, i.nome);
        if (!a.um) {
          if (!a.varios?.length) {
            const nome = nomeOriginal(texto, i.nome);
            return { texto: `Não encontrei “${nome}”. É paciente novo?`, sugestoes: [comandoAgendar(i, { novo: true, nome })] };
          }
          return { texto: "Encontrei mais de um. Qual deles?", sugestoes: a.varios.slice(0, 5).map((p) => comandoAgendar(i, { nome: p.nome })) };
        }
        pacienteId = a.um.id;
        nomeExibido = a.um.nome;
      }
      let servico = servicos.find((s) => s.nome === i.servico);
      if (!servico && servicos.length === 1) servico = servicos[0];
      if (!servico && servicos.length > 1)
        return { texto: `Qual procedimento para ${nomeExibido}?`, sugestoes: servicos.slice(0, 6).map((s) => comandoAgendar(i, { nome: nomeExibido, servico: s.nome })) };
      const prof = profissionais.find((p) => p.nome === i.profissional) ?? (meuProf as { id: string; nome: string } | null) ?? (profissionais.length === 1 ? profissionais[0] : undefined);
      if (!prof) return { texto: "Com qual fisioterapeuta?", sugestoes: profissionais.slice(0, 6).map((p) => comandoAgendar(i, { nome: nomeExibido, servico: servico?.nome ?? "", profissional: p.nome })) };
      const r = (await executarFerramenta(
        ctx,
        "propor_agendamento",
        {
          paciente_id: pacienteId,
          paciente_novo_nome: i.novo ? nomeOriginal(texto, i.nome) : undefined,
          paciente_novo_telefone: i.telefone ?? undefined,
          profissional_id: prof.id,
          servico_id: servico?.id,
          data: i.data,
          hora: i.hora,
        },
        acoes,
      )) as { ok?: boolean; erro?: string };
      if (r.ok) return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
      const livres = (await executarFerramenta(ctx, "horarios_livres", { data: i.data, profissional_id: prof.id, servico_id: servico?.id }, [])) as { livres?: Record<string, string[]> };
      const hs = Object.values(livres.livres ?? {})[0] ?? [];
      const perto = [...hs].sort((x, y) => Math.abs(Number(x.replace(":", "")) - Number(i.hora!.replace(":", ""))) - Math.abs(Number(y.replace(":", "")) - Number(i.hora!.replace(":", "")))).slice(0, 3);
      return {
        texto: `${(r.erro ?? "Não foi possível agendar.").replace(/ Sugira outro horário.*$/, "")}${perto.length ? "\nHorários livres próximos:" : ""}`,
        sugestoes: perto.sort().map((h) => comandoAgendar(i, { nome: nomeExibido, hora: h, servico: servico?.nome ?? "", profissional: prof.nome })),
      };
    }

    case "cancelar":
    case "remarcar": {
      if (!i.nome) return { texto: `Qual paciente? Ex.: “${i.tipo === "cancelar" ? "Cancelar Joaquim Vilela amanhã" : "Remarcar Alice Silva para sexta às 10h"}”.`, sugestoes: [] };
      const a = await acharPaciente(ctx, i.nome);
      if (!a.um) {
        if (!a.varios?.length) return { texto: `Não encontrei “${nomeOriginal(texto, i.nome)}”.`, sugestoes: [] };
        return { texto: "Encontrei mais de um. Qual deles?", sugestoes: a.varios.slice(0, 5).map((p) => texto.replace(new RegExp(i.nome.split(" ")[0] ?? i.nome, "i"), p.nome)) };
      }
      const ini = i.tipo === "cancelar" && i.data ? i.data : hoje;
      const fimP = i.tipo === "cancelar" && i.data ? i.data : somaDiasIso(hoje, 120);
      const r = (await executarFerramenta(ctx, "consultar_agenda", { data_inicio: ini, data_fim: fimP, paciente_id: a.um.id }, [])) as { atendimentos?: { agendamento_id: string; data: string; hora: string }[] };
      const lista = (r.atendimentos ?? []).filter((x) => x);
      const alvo = lista[0];
      if (!alvo) return { texto: `${a.um.nome} não tem atendimento marcado${i.tipo === "cancelar" && i.data ? ` em ${ddmm(i.data)}` : ""}.`, sugestoes: [] };
      if (i.tipo === "cancelar") {
        if (lista.length > 1 && !i.data)
          return { texto: `${a.um.nome} tem ${lista.length} atendimentos marcados. Qual cancelar?`, sugestoes: lista.slice(0, 5).map((x) => `cancelar ${a.um!.nome} dia ${x.data.slice(0, 5)}`) };
        await executarFerramenta(ctx, "propor_cancelamento", { agendamento_id: alvo.agendamento_id }, acoes);
        return { texto: "Confira e confirme no cartão abaixo:", sugestoes: [] };
      }
      // "troca a Ana das 10 pras 11": só a hora nova, sem dia → mantém o dia do próximo atendimento
      let novaData = i.data;
      if (!novaData && i.hora) {
        const [dd, mm, aa] = alvo.data.split("/");
        if (dd && mm && aa) novaData = `${aa}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
      }
      // sem dia ou sem hora: mostra o atendimento atual e oferece botões prontos (antes só "Para quando?")
      const atual = `${alvo.data.slice(0, 5)} às ${alvo.hora.split("–")[0]}`;
      if (novaData && !i.hora) {
        const mesmaHora = alvo.hora.split("–")[0]?.trim();
        return {
          texto: `O próximo atendimento de ${a.um.nome} é ${atual}. Para que horário em ${ddmm(novaData)}?`,
          sugestoes: [...(mesmaHora ? [`Remarcar ${a.um.nome} para ${ddmm(novaData)} às ${mesmaHora}`] : []), `Horários livres dia ${ddmm(novaData)}`],
        };
      }
      if (!novaData || !i.hora) return { texto: `O próximo atendimento de ${a.um.nome} é ${atual}. Para quando? Ex.: “Remarcar ${a.um.nome} para sexta às 10h”.`, sugestoes: [] };
      const rr = (await executarFerramenta(ctx, "propor_remarcacao", { agendamento_id: alvo.agendamento_id, data: novaData, hora: i.hora }, acoes)) as { ok?: boolean; erro?: string };
      return rr.ok
        ? { texto: `Vou remarcar o próximo atendimento (${alvo.data.slice(0, 5)} ${alvo.hora.split("–")[0]}). Confira e confirme:`, sugestoes: [] }
        : { texto: rr.erro ?? "Não foi possível remarcar.", sugestoes: [`Horários livres dia ${ddmm(novaData)}`] };
    }

    default: {
      // só os exemplos mais parecidos com o pedido (antes listava todos, ~50 linhas no celular)
      const parecidos = exemplosParecidos(texto);
      return {
        texto: "Ainda não entendi esse pedido. Talvez você queira:\n" + parecidos.map((e) => `• ${e}`).join("\n") + "\n\nPara ver tudo o que eu sei fazer, pergunte “O que você consegue fazer?”.",
        sugestoes: parecidos.slice(0, 4),
      };
    }
  }
}

export function somaDiasIso(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Recupera o nome como foi escrito/falado (com acentos), a partir da versão normalizada. */
export function nomeOriginal(texto: string, nomeNorm: string): string {
  const alvo = new Set(nomeNorm.split(" "));
  const palavras = texto.split(/\s+/).filter((w) => alvo.has(norm(w)));
  const nome = (palavras.length ? palavras : nomeNorm.split(" ")).join(" ");
  return nome.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, e: string, c: string) => e + c.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase());
}
