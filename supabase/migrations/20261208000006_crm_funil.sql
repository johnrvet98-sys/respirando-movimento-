-- Funil CRM com regras claras (etapas com critério de saída, próxima ação,
-- tempo de resposta, motivos de perda, alertas de parado e automações com agenda/financeiro).

-- ---------- Etapas ----------
alter table public.crm_etapas
  add column if not exists chave text,
  add column if not exists descricao text,
  add column if not exists acao_padrao text,
  add column if not exists acao_prazo_horas integer not null default 24,
  add column if not exists dias_alerta integer check (dias_alerta between 0 and 90);
create unique index if not exists crm_etapas_chave_key on public.crm_etapas (chave) where chave is not null;

-- Recria as etapas padrão (ainda não há leads).
delete from public.crm_etapas where not exists (select 1 from public.leads where leads.etapa_id = crm_etapas.id);
insert into public.crm_etapas (chave, nome, ordem, cor, tipo, descricao, acao_padrao, acao_prazo_horas, dias_alerta) values
  ('novo', 'Novo contato', 1, '#0784CC', 'aberta',
   'Chegou agora (WhatsApp, Instagram, indicação). Avança quando a clínica respondeu e entendeu o que a pessoa precisa.',
   'Responder em até 5 minutos e perguntar a queixa/objetivo', 0, 1),
  ('qualificacao', 'Em conversa', 2, '#3BA3DB', 'aberta',
   'Já conversamos. Sabemos a queixa ou objetivo e o serviço de interesse. Avança quando a avaliação estiver marcada na agenda.',
   'Oferecer dois horários de avaliação', 24, 2),
  ('avaliacao_agendada', 'Avaliação agendada', 3, '#F2A81D', 'aberta',
   'Tem avaliação na agenda (o sistema move sozinho ao agendar). Avança quando a pessoa comparece.',
   'Confirmar presença na véspera', 24, 7),
  ('avaliacao_realizada', 'Avaliação realizada', 4, '#A86ED4', 'aberta',
   'Compareceu à avaliação (o sistema move sozinho ao marcar "compareceu"). Avança quando o plano de tratamento/pacote for apresentado.',
   'Apresentar plano de tratamento e valores', 24, 2),
  ('proposta', 'Plano apresentado', 5, '#E46F8E', 'aberta',
   'Recebeu o plano e os valores e está decidindo. Fecha quando paga ou cadastra a forma de pagamento.',
   'Fazer follow-up do plano', 24, 3),
  ('ganho', 'Fechou (paciente)', 6, '#8DBA1E', 'ganho',
   'Pagou ou tem forma de pagamento cadastrada (o sistema move sozinho).', null, 24, null),
  ('perdido', 'Perdido', 7, '#9AA3AD', 'perdido',
   'Não seguiu. Exige motivo da perda. Pode ser reaberto depois.', null, 24, null)
on conflict do nothing;

-- ---------- Motivos de perda ----------
create table if not exists public.crm_motivos_perda (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ordem integer not null default 0,
  ativo boolean not null default true
);
insert into public.crm_motivos_perda (nome, ordem) values
  ('Preço / valor do plano', 1),
  ('Horários não batem', 2),
  ('Escolheu outra clínica', 3),
  ('Queria atendimento pelo convênio', 4),
  ('Distância / localização', 5),
  ('Sem resposta após várias tentativas', 6),
  ('Só pesquisando / sem urgência', 7),
  ('Faltou na avaliação e não reagendou', 8),
  ('Outro', 99)
on conflict (nome) do nothing;
alter table public.crm_motivos_perda enable row level security;
create policy "staff le motivos" on public.crm_motivos_perda for select to authenticated using (public.is_staff((select auth.uid())));
create policy "admin gerencia motivos" on public.crm_motivos_perda for all to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

-- ---------- Mensagens prontas ----------
create table if not exists public.crm_mensagens_prontas (
  id uuid primary key default gen_random_uuid(),
  etapa_chave text,
  titulo text not null,
  texto text not null,
  ordem integer not null default 0,
  ativo boolean not null default true
);
insert into public.crm_mensagens_prontas (etapa_chave, titulo, texto, ordem) values
  ('novo', 'Primeira resposta', 'Olá, {nome}! Aqui é da Respirando Movimento 💙 Que bom que você chamou! Me conta: o que está sentindo ou qual objetivo você quer alcançar (dor, postura, condicionamento, Pilates)?', 1),
  ('qualificacao', 'Oferecer avaliação', '{nome}, o primeiro passo é uma avaliação com nosso fisioterapeuta para entender seu caso e montar o plano certo pra você. Tenho estes horários: ______ ou ______. Qual fica melhor?', 1),
  ('qualificacao', 'Valores da avaliação', 'A avaliação dura cerca de 1 hora e nela já definimos o plano ideal pra você. Posso reservar um horário?', 2),
  ('avaliacao_agendada', 'Confirmar presença', 'Oi, {nome}! Passando para confirmar sua avaliação na Respirando Movimento. Pode me responder com CONFIRMO? 😊', 1),
  ('avaliacao_agendada', 'Faltou — reagendar', 'Oi, {nome}! Sentimos sua falta hoje. Aconteceu algo? Quer que eu veja um novo horário pra você?', 2),
  ('avaliacao_realizada', 'Enviar plano', '{nome}, foi ótimo te conhecer! Como conversamos na avaliação, o plano indicado é: ______. O investimento fica em ______. Posso garantir seus horários?', 1),
  ('proposta', 'Follow-up 1 (dia seguinte)', 'Oi, {nome}! Conseguiu pensar no plano que conversamos? Fico à disposição para tirar qualquer dúvida 😊', 1),
  ('proposta', 'Follow-up 2 (3 dias)', '{nome}, ainda tenho os horários que combinamos reservados. Quer que eu confirme pra você começar?', 2),
  ('proposta', 'Follow-up final (7 dias)', '{nome}, vou liberar os horários que estavam reservados pra você. Se quiser retomar o tratamento, é só me chamar aqui, combinado? 💙', 3),
  (null, 'Reativação (lead antigo)', 'Oi, {nome}! Tudo bem? Aqui é da Respirando Movimento. Como você está? Se ainda quiser cuidar daquela queixa, temos horários essa semana.', 9);
alter table public.crm_mensagens_prontas enable row level security;
create policy "staff le mensagens prontas" on public.crm_mensagens_prontas for select to authenticated using (public.is_staff((select auth.uid())));
create policy "admin gerencia mensagens prontas" on public.crm_mensagens_prontas for all to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

-- ---------- Leads: novos campos ----------
alter table public.leads
  add column if not exists etapa_desde timestamptz not null default now(),
  add column if not exists etapa_max_ordem integer not null default 1,
  add column if not exists proxima_acao text,
  add column if not exists proxima_acao_em timestamptz,
  add column if not exists aguardando_desde timestamptz,
  add column if not exists primeira_mensagem_em timestamptz,
  add column if not exists primeira_resposta_em timestamptz,
  add column if not exists tentativas_sem_resposta integer not null default 0,
  add column if not exists fechado_em timestamptz;
create index if not exists leads_proxima_acao_idx on public.leads (proxima_acao_em) where proxima_acao_em is not null;

alter table public.lead_atividades drop constraint if exists lead_atividades_tipo_check;
alter table public.lead_atividades add constraint lead_atividades_tipo_check
  check (tipo in ('nota', 'mudanca_etapa', 'whatsapp_in', 'whatsapp_out', 'ligacao', 'sistema', 'tentativa', 'tarefa'));

-- Regras ao inserir/mudar etapa: data de entrada, maior etapa alcançada,
-- próxima ação padrão, motivo obrigatório na perda.
create or replace function public.leads_regras_etapa()
returns trigger language plpgsql security definer set search_path = public as $$
declare e public.crm_etapas;
begin
  select * into e from public.crm_etapas where id = new.etapa_id;
  if tg_op = 'INSERT' or new.etapa_id is distinct from old.etapa_id then
    new.etapa_desde := now();
    if e.tipo = 'aberta' then
      new.etapa_max_ordem := greatest(coalesce(new.etapa_max_ordem, 1), e.ordem);
      new.fechado_em := null;
      new.motivo_perda := null;
      -- Próxima ação padrão quando quem moveu não definiu outra.
      if tg_op = 'INSERT' and new.proxima_acao is null
         or tg_op = 'UPDATE' and new.proxima_acao is not distinct from old.proxima_acao and new.proxima_acao_em is not distinct from old.proxima_acao_em then
        new.proxima_acao := e.acao_padrao;
        new.proxima_acao_em := now() + make_interval(hours => e.acao_prazo_horas);
      end if;
    else
      new.fechado_em := now();
      new.proxima_acao := null;
      new.proxima_acao_em := null;
      new.aguardando_desde := null;
      if e.tipo = 'ganho' then
        new.etapa_max_ordem := greatest(coalesce(new.etapa_max_ordem, 1), e.ordem);
        new.motivo_perda := null;
      elsif e.tipo = 'perdido' and coalesce(btrim(new.motivo_perda), '') = '' then
        raise exception 'Informe o motivo da perda' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.leads_regras_etapa() from public, anon, authenticated;
drop trigger if exists trg_leads_regras_etapa on public.leads;
create trigger trg_leads_regras_etapa before insert or update of etapa_id on public.leads
  for each row execute function public.leads_regras_etapa();

-- Conversa do WhatsApp alimenta o tempo de resposta e as tentativas.
create or replace function public.leads_sync_whatsapp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.lead_id is null then return new; end if;
  if new.direcao = 'in' then
    update public.leads set
      aguardando_desde = coalesce(aguardando_desde, new.created_at),
      primeira_mensagem_em = coalesce(primeira_mensagem_em, new.created_at),
      tentativas_sem_resposta = 0,
      ultima_interacao_at = new.created_at
    where id = new.lead_id;
  elsif new.status <> 'failed' and new.enviado_por is not null then
  -- Só conta resposta humana (mensagens automáticas não contam como atendimento).
    update public.leads set
      aguardando_desde = null,
      primeira_resposta_em = case when primeira_mensagem_em is not null then coalesce(primeira_resposta_em, new.created_at) else primeira_resposta_em end,
      tentativas_sem_resposta = tentativas_sem_resposta + 1,
      ultima_interacao_at = new.created_at
    where id = new.lead_id;
  end if;
  return new;
end $$;
revoke execute on function public.leads_sync_whatsapp() from public, anon, authenticated;
drop trigger if exists trg_leads_sync_whatsapp on public.whatsapp_mensagens;
create trigger trg_leads_sync_whatsapp after insert on public.whatsapp_mensagens
  for each row execute function public.leads_sync_whatsapp();

-- Move o lead para uma etapa pela chave, só para frente e só se estiver aberto.
create or replace function public.crm_avancar(_paciente_id uuid, _chave text, _nota text)
returns void language plpgsql security definer set search_path = public as $$
declare v_lead public.leads; v_atual public.crm_etapas; v_dest public.crm_etapas;
begin
  select * into v_dest from public.crm_etapas where chave = _chave;
  if v_dest.id is null then return; end if;
  for v_lead in select * from public.leads where paciente_id = _paciente_id loop
    select * into v_atual from public.crm_etapas where id = v_lead.etapa_id;
    if v_atual.tipo = 'aberta' and (v_dest.tipo <> 'aberta' or v_dest.ordem > v_atual.ordem) then
      update public.leads set etapa_id = v_dest.id where id = v_lead.id;
      insert into public.lead_atividades (lead_id, tipo, descricao) values (v_lead.id, 'sistema', _nota);
    end if;
  end loop;
end $$;
revoke execute on function public.crm_avancar(uuid, text, text) from public, anon, authenticated;

-- Agenda → funil
create or replace function public.crm_sync_agenda()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  if new.status in ('solicitado', 'agendado', 'confirmado') then
    perform public.crm_avancar(new.paciente_id, 'avaliacao_agendada', 'Avaliação agendada para ' || to_char(new.inicio at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'));
  elsif new.status = 'compareceu' then
    perform public.crm_avancar(new.paciente_id, 'avaliacao_realizada', 'Compareceu à avaliação');
  elsif new.status = 'faltou' then
    update public.leads l set proxima_acao = 'Faltou na avaliação: reagendar', proxima_acao_em = now()
      from public.crm_etapas e
     where l.paciente_id = new.paciente_id and e.id = l.etapa_id and e.tipo = 'aberta';
    insert into public.lead_atividades (lead_id, tipo, descricao)
      select l.id, 'sistema', 'Faltou ao atendimento de ' || to_char(new.inicio at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
        from public.leads l join public.crm_etapas e on e.id = l.etapa_id
       where l.paciente_id = new.paciente_id and e.tipo = 'aberta';
  end if;
  return new;
end $$;
revoke execute on function public.crm_sync_agenda() from public, anon, authenticated;
drop trigger if exists trg_crm_sync_agenda on public.agendamentos;
create trigger trg_crm_sync_agenda after insert or update of status on public.agendamentos
  for each row execute function public.crm_sync_agenda();

-- Financeiro → funil (pagou ou cadastrou forma de pagamento = fechou)
create or replace function public.crm_sync_fechamento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.paciente_id is not null then
    perform public.crm_avancar(new.paciente_id, 'ganho',
      case when tg_table_name = 'fin_recebimentos' then 'Fechou: pagamento registrado' else 'Fechou: forma de pagamento cadastrada' end);
  end if;
  return new;
end $$;
revoke execute on function public.crm_sync_fechamento() from public, anon, authenticated;
drop trigger if exists trg_crm_fech_receb on public.fin_recebimentos;
create trigger trg_crm_fech_receb after insert on public.fin_recebimentos
  for each row execute function public.crm_sync_fechamento();
drop trigger if exists trg_crm_fech_plano on public.paciente_planos_pagamento;
create trigger trg_crm_fech_plano after insert on public.paciente_planos_pagamento
  for each row when (new.ativo) execute function public.crm_sync_fechamento();

-- Virar paciente não fecha mais a venda: só liga o cadastro (fecha ao pagar).
create or replace function public.converter_lead_em_paciente(_lead_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_lead public.leads; v_pac uuid;
begin
  if not public.is_staff(auth.uid()) then raise exception 'Sem permissão'; end if;
  select * into v_lead from public.leads where id = _lead_id;
  if v_lead.id is null then raise exception 'Lead não encontrado'; end if;
  if v_lead.paciente_id is not null then return v_lead.paciente_id; end if;

  if v_lead.telefone_e164 is not null then
    select id into v_pac from public.pacientes where telefone_e164 = v_lead.telefone_e164 order by created_at limit 1;
  end if;
  if v_pac is null then
    insert into public.pacientes (nome, telefone, telefone_e164, email, origem, observacoes, created_by,
                                  consentimento_whatsapp_at)
    values (v_lead.nome, v_lead.telefone, v_lead.telefone_e164, v_lead.email, v_lead.origem, v_lead.observacoes, auth.uid(),
            case when v_lead.primeira_mensagem_em is not null then now() end)
    returning id into v_pac;
  end if;

  update public.leads set paciente_id = v_pac where id = _lead_id;
  update public.whatsapp_mensagens set paciente_id = v_pac where lead_id = _lead_id;
  insert into public.lead_atividades (lead_id, tipo, descricao, created_by) values (_lead_id, 'sistema', 'Cadastro de paciente criado', auth.uid());
  return v_pac;
end $$;
revoke execute on function public.converter_lead_em_paciente(uuid) from public, anon;

-- Mensagem de paciente já cadastrado e com lead aberto também conta no funil.
create or replace function public.registrar_whatsapp_recebido(
  _telefone_e164 text, _nome text, _corpo text, _tipo text, _wa_message_id text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_lead public.leads;
  v_pac uuid;
  v_etapa uuid;
  v_novo boolean := false;
  s public.clinic_settings;
begin
  if exists (select 1 from public.whatsapp_mensagens where wa_message_id = _wa_message_id) then
    return jsonb_build_object('duplicada', true);
  end if;
  select * into s from public.clinic_settings where id = 1;
  select id into v_pac from public.pacientes where telefone_e164 = _telefone_e164 order by created_at limit 1;
  select * into v_lead from public.leads where telefone_e164 = _telefone_e164;

  if v_lead.id is null and v_pac is null and s.crm_criar_lead_automatico then
    select id into v_etapa from public.crm_etapas where chave = 'novo';
    if v_etapa is null then select id into v_etapa from public.crm_etapas where tipo = 'aberta' order by ordem limit 1; end if;
    insert into public.leads (nome, telefone, telefone_e164, origem, etapa_id, ultima_interacao_at, nao_lidas)
    values (coalesce(nullif(_nome, ''), _telefone_e164), _telefone_e164, _telefone_e164, 'whatsapp', v_etapa, now(), 1)
    returning * into v_lead;
    insert into public.lead_atividades (lead_id, tipo, descricao) values (v_lead.id, 'sistema', 'Lead criado automaticamente pelo WhatsApp');
    v_novo := true;
  elsif v_lead.id is not null then
    update public.leads set ultima_interacao_at = now(), nao_lidas = nao_lidas + 1 where id = v_lead.id;
  end if;

  insert into public.whatsapp_mensagens (lead_id, paciente_id, direcao, telefone_e164, corpo, tipo, wa_message_id, status)
  values (v_lead.id, coalesce(v_pac, v_lead.paciente_id), 'in', _telefone_e164, _corpo, coalesce(_tipo, 'text'), _wa_message_id, 'received');

  if coalesce(v_pac, v_lead.paciente_id) is not null and lower(trim(coalesce(_corpo, ''))) in ('confirmo', 'confirmar', 'sim', 'confirmado') then
    update public.agendamentos set status = 'confirmado'
     where id = (select id from public.agendamentos
                  where paciente_id = coalesce(v_pac, v_lead.paciente_id) and status = 'agendado' and inicio > now()
                  order by inicio limit 1);
  end if;

  if v_novo and s.boas_vindas_texto is not null then
    insert into public.message_queue (tipo, lead_id, telefone_e164, scheduled_for, idempotency_key)
    values ('boas_vindas', v_lead.id, _telefone_e164, now(), 'boas_vindas:' || v_lead.id::text)
    on conflict (idempotency_key) do nothing;
  end if;

  return jsonb_build_object('lead_id', v_lead.id, 'paciente_id', v_pac, 'lead_novo', v_novo);
end $$;
revoke execute on function public.registrar_whatsapp_recebido(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_whatsapp_recebido(text, text, text, text, text) to service_role;
