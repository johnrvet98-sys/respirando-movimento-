-- WhatsApp no Brasil às vezes chega sem o 9º dígito (553199249505 x 5531999249505).
-- tel_chave() iguala as duas formas para achar o paciente/lead certo.
create or replace function public.tel_chave(_t text)
returns text language sql immutable set search_path = public as $$
  select case when _t ~ '^55[1-9][0-9]9[0-9]{8}$' then substr(_t, 1, 4) || substr(_t, 6) else _t end
$$;
create index if not exists pacientes_tel_chave_idx on public.pacientes (public.tel_chave(telefone_e164));
create index if not exists leads_tel_chave_idx on public.leads (public.tel_chave(telefone_e164));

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
  select id into v_pac from public.pacientes where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164) order by created_at limit 1;
  select id, coalesce(v_pac, paciente_id) into v_lead, v_pac from public.leads where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164);
  if v_pac is null then select id into v_pac from public.pacientes where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164) order by created_at limit 1; end if;
  insert into public.whatsapp_mensagens (lead_id, paciente_id, direcao, telefone_e164, corpo, tipo, wa_message_id, status, origem)
  values (v_lead, v_pac, 'out', _telefone_e164, _corpo, 'text', 'qr:' || v_id, 'sent', 'celular');
  return jsonb_build_object('lead_id', v_lead);
end $$;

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
  select id into v_pac from public.pacientes where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164) order by created_at limit 1;
  select * into v_lead from public.leads where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164);
  v_ignorado := exists (select 1 from public.crm_contatos_ignorados where public.tel_chave(telefone_e164) = public.tel_chave(_telefone_e164));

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
