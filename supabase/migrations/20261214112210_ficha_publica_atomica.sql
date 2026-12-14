-- As respostas são validadas no servidor antes desta chamada. A ficha, o vínculo
-- e o uso do link são gravados juntos, inclusive para fichas abertas pelo CRM.
create function public.registrar_ficha_publica(
  _token text, _modelo uuid, _estrutura_original jsonb, _modelo_snapshot jsonb, _respostas jsonb
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  _link public.avaliacao_links%rowtype;
  _modelo_atual public.avaliacao_modelos%rowtype;
  _lead public.leads%rowtype;
  _paciente uuid;
  _avaliacao uuid;
begin
  select * into _link from public.avaliacao_links where token = _token for update;
  if not found then return 'indisponivel'; end if;
  if _link.avaliacao_id is not null then return 'respondido'; end if;
  if _link.usado_em is not null then return 'processando'; end if;
  if _link.expira_em <= now() then return 'indisponivel'; end if;
  if _link.modelo_id is distinct from _modelo then return 'modelo_alterado'; end if;

  select * into _modelo_atual
  from public.avaliacao_modelos where id = _modelo and ativo for share;
  if not found then return 'indisponivel'; end if;
  if _modelo_atual.estrutura is distinct from _estrutura_original then return 'modelo_alterado'; end if;
  if jsonb_typeof(_modelo_snapshot) is distinct from 'array' or jsonb_typeof(_respostas) is distinct from 'object' then
    raise exception 'Formato inválido de ficha';
  end if;

  _paciente := _link.paciente_id;
  if _paciente is null and _link.lead_id is not null then
    select * into _lead from public.leads where id = _link.lead_id for update;
    if found then
      _paciente := _lead.paciente_id;
      if _paciente is null then
        insert into public.pacientes (nome, telefone, telefone_e164, email, origem)
          values (_lead.nome, _lead.telefone, _lead.telefone_e164, _lead.email, _lead.origem)
          returning id into _paciente;
        update public.leads set paciente_id = _paciente where id = _lead.id;
      end if;
    end if;
  end if;
  if _paciente is null then return 'sem_paciente'; end if;

  insert into public.avaliacoes
    (paciente_id, modelo_id, modelo_nome, modelo_snapshot, respostas, status, origem)
  values
    (_paciente, _link.modelo_id, _modelo_atual.nome, _modelo_snapshot, _respostas, 'finalizada', 'link_publico')
  returning id into _avaliacao;

  update public.avaliacao_links set usado_em = now(), avaliacao_id = _avaliacao where id = _link.id;

  if _link.lead_id is not null then
    insert into public.lead_atividades (lead_id, tipo, descricao)
    values (_link.lead_id, 'sistema', format('Ficha "%s" preenchida pelo link', _modelo_atual.nome));
  end if;
  return 'salvo';
end;
$$;

revoke all on function public.registrar_ficha_publica(text, uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_ficha_publica(text, uuid, jsonb, jsonb, jsonb) to service_role;
