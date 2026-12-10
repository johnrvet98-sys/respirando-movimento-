-- WhatsApp por QR: mensagens enviadas pelo próprio celular da clínica contam como resposta no CRM;
-- números ignorados (fornecedores, contatos pessoais) não viram lead.

alter table public.whatsapp_mensagens add column if not exists origem text not null default 'sistema'
  check (origem in ('sistema', 'celular', 'automatica'));

create table if not exists public.crm_contatos_ignorados (
  telefone_e164 text primary key,
  nome text,
  motivo text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.crm_contatos_ignorados enable row level security;
create policy "equipe le ignorados" on public.crm_contatos_ignorados for select to authenticated using (public.is_staff((select auth.uid())));
create policy "equipe gerencia ignorados" on public.crm_contatos_ignorados for all to authenticated
  using (public.is_staff((select auth.uid()))) with check (public.is_staff((select auth.uid())));

-- Resposta da equipe = mensagem enviada pelo sistema por alguém ou pelo celular da clínica.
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
  elsif new.status <> 'failed' and (new.enviado_por is not null or new.origem = 'celular') then
    update public.leads set
      aguardando_desde = null,
      nao_lidas = case when new.origem = 'celular' then 0 else nao_lidas end,
      primeira_resposta_em = case when primeira_mensagem_em is not null then coalesce(primeira_resposta_em, new.created_at) else primeira_resposta_em end,
      tentativas_sem_resposta = tentativas_sem_resposta + 1,
      ultima_interacao_at = new.created_at
    where id = new.lead_id;
  end if;
  return new;
end $$;

-- Mensagem que a equipe mandou direto pelo celular (chega pelo gateway).
create or replace function public.registrar_whatsapp_enviado_celular(_telefone_e164 text, _corpo text, _wa_message_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_lead uuid;
  v_pac uuid;
  v_id text := regexp_replace(_wa_message_id, '^qr:', '');
begin
  if exists (select 1 from public.whatsapp_mensagens where wa_message_id in (v_id, 'qr:' || v_id)) then
    return jsonb_build_object('duplicada', true);
  end if;
  select id into v_pac from public.pacientes where telefone_e164 = _telefone_e164 order by created_at limit 1;
  select id, coalesce(v_pac, paciente_id) into v_lead, v_pac from public.leads where telefone_e164 = _telefone_e164;
  if v_pac is null then select id into v_pac from public.pacientes where telefone_e164 = _telefone_e164 order by created_at limit 1; end if;
  insert into public.whatsapp_mensagens (lead_id, paciente_id, direcao, telefone_e164, corpo, tipo, wa_message_id, status, origem)
  values (v_lead, v_pac, 'out', _telefone_e164, _corpo, 'text', 'qr:' || v_id, 'sent', 'celular');
  return jsonb_build_object('lead_id', v_lead);
end $$;
revoke execute on function public.registrar_whatsapp_enviado_celular(text, text, text) from public, anon, authenticated;

-- Recebida: números ignorados não viram lead nem recebem boas-vindas.
create or replace function public.registrar_whatsapp_recebido(_telefone_e164 text, _nome text, _corpo text, _tipo text, _wa_message_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_lead public.leads;
  v_pac uuid;
  v_etapa uuid;
  v_novo boolean := false;
  v_ignorado boolean;
  s public.clinic_settings;
begin
  if exists (select 1 from public.whatsapp_mensagens where wa_message_id = _wa_message_id) then
    return jsonb_build_object('duplicada', true);
  end if;
  select * into s from public.clinic_settings where id = 1;
  select id into v_pac from public.pacientes where telefone_e164 = _telefone_e164 order by created_at limit 1;
  select * into v_lead from public.leads where telefone_e164 = _telefone_e164;
  v_ignorado := exists (select 1 from public.crm_contatos_ignorados where telefone_e164 = _telefone_e164);

  if v_lead.id is null and v_pac is null and not v_ignorado and s.crm_criar_lead_automatico then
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

  if coalesce(v_pac, v_lead.paciente_id) is not null and lower(trim(coalesce(_corpo, ''))) ~ '^(confirmo|confirmar|confirmado|sim|sim,? confirmo)[.! ]*$' then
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

  return jsonb_build_object('lead_id', v_lead.id, 'paciente_id', v_pac, 'lead_novo', v_novo, 'ignorado', v_ignorado);
end $$;

-- "Não é cliente": ignora o número e tira o lead do funil (as conversas ficam guardadas).
create or replace function public.ignorar_contato_crm(_lead_id uuid, _motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare l public.leads;
begin
  if not public.is_staff(auth.uid()) then raise exception 'Sem permissão'; end if;
  select * into l from public.leads where id = _lead_id;
  if not found then raise exception 'Lead não encontrado'; end if;
  if l.telefone_e164 is not null then
    insert into public.crm_contatos_ignorados (telefone_e164, nome, motivo) values (l.telefone_e164, l.nome, nullif(trim(_motivo), ''))
    on conflict (telefone_e164) do update set nome = excluded.nome, motivo = excluded.motivo;
  end if;
  delete from public.leads where id = _lead_id;
end $$;
revoke execute on function public.ignorar_contato_crm(uuid, text) from public, anon;
grant execute on function public.ignorar_contato_crm(uuid, text) to authenticated;
