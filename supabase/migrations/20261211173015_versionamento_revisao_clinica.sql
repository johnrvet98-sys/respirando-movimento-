-- A revisão fica vinculada à versão que o profissional conferiu.
alter table public.assistente_biblioteca
  add column versao_edicao integer not null default 1,
  add column versao_anterior_id uuid references public.assistente_biblioteca(id) on delete restrict,
  add column revogado_por uuid references auth.users(id),
  add column revogado_em timestamptz,
  add column motivo_revogacao text;

alter table public.assistente_biblioteca
  drop constraint assistente_biblioteca_estado_check,
  add constraint assistente_biblioteca_estado_check check (estado in ('rascunho', 'validado', 'revogado')),
  add constraint assistente_revogacao_completa check (
    case when estado = 'revogado' then
      revogado_por is not null and revogado_em is not null
      and length(trim(coalesce(motivo_revogacao, ''))) >= 10
    else
      revogado_por is null and revogado_em is null and motivo_revogacao is null
    end
  );

create unique index assistente_biblioteca_uma_sucessora
  on public.assistente_biblioteca (versao_anterior_id)
  where versao_anterior_id is not null;

-- Os papéis da aplicação continuam a editar apenas rascunhos pelas políticas existentes.
-- Versões, autor e metadados de revisão passam a ser gravados exclusivamente pelo banco.
revoke insert, update on public.assistente_biblioteca from public, anon, authenticated;
grant insert (categoria, regiao, titulo, conteudo, referencia),
      update (categoria, regiao, titulo, conteudo, referencia)
on public.assistente_biblioteca to authenticated;

create schema assistente_privado;
revoke all on schema assistente_privado from public, anon;
grant usage on schema assistente_privado to authenticated;

create function assistente_privado.incrementar_versao_ficha()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.versao_edicao := old.versao_edicao + 1;
  return new;
end;
$$;

revoke all on function assistente_privado.incrementar_versao_ficha() from public, anon, authenticated;

create trigger assistente_biblioteca_incrementar_versao
before update on public.assistente_biblioteca
for each row execute function assistente_privado.incrementar_versao_ficha();

create function assistente_privado.registro_revisor(_uid uuid)
returns text
language plpgsql set search_path = ''
as $$
declare
  _registro text;
begin
  if _uid is null or not public.is_clinico(_uid) then
    raise exception 'Acesso clínico obrigatório.';
  end if;
  select trim(registro) into _registro
    from public.profissionais
   where user_id = _uid and ativo and length(trim(coalesce(registro, ''))) > 0
   for share;
  if coalesce(_registro, '') = '' then
    raise exception 'Cadastro profissional ativo com registro obrigatório.';
  end if;
  return _registro;
end;
$$;

revoke all on function assistente_privado.registro_revisor(uuid) from public, anon, authenticated;

create function assistente_privado.aprovar_ficha(_id uuid, _parecer text, _versao integer)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _registro text := assistente_privado.registro_revisor(_uid);
  _ficha public.assistente_biblioteca%rowtype;
  _anterior public.assistente_biblioteca%rowtype;
begin
  if length(trim(coalesce(_parecer, ''))) < 30 then
    raise exception 'Parecer de revisão insuficiente.';
  end if;

  select * into _ficha from public.assistente_biblioteca where id = _id for update;
  if not found or _ficha.estado <> 'rascunho' then
    raise exception 'A ficha não está mais disponível para revisão.';
  end if;
  if _ficha.versao_edicao is distinct from _versao then
    raise exception 'A ficha foi alterada. Abra a versão atual e revise o conteúdo novamente.';
  end if;
  if length(trim(_ficha.referencia)) = 0
     or not public.assistente_campos_completos(_ficha.categoria, _ficha.conteudo) then
    raise exception 'Preencha a referência e os campos clínicos antes da aprovação.';
  end if;

  if _ficha.versao_anterior_id is not null then
    select * into _anterior from public.assistente_biblioteca where id = _ficha.versao_anterior_id for update;
    if not found or _anterior.categoria <> _ficha.categoria or _anterior.estado not in ('validado', 'revogado') then
      raise exception 'A versão anterior não está disponível para substituição.';
    end if;
    if _anterior.estado = 'validado' then
      update public.assistente_biblioteca
         set estado = 'revogado',
             revogado_por = _uid,
             revogado_em = now(),
             motivo_revogacao = 'Substituída pela aprovação de uma nova versão.'
       where id = _anterior.id;
    end if;
  end if;

  update public.assistente_biblioteca
     set estado = 'validado',
         revisado_por = _uid,
         revisado_em = now(),
         parecer_revisao = trim(_parecer),
         registro_revisor = _registro
   where id = _id;
  return _id;
end;
$$;

create function assistente_privado.revogar_ficha(_id uuid, _motivo text, _versao integer)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _ficha public.assistente_biblioteca%rowtype;
begin
  perform assistente_privado.registro_revisor(_uid);
  if length(trim(coalesce(_motivo, ''))) < 10 then
    raise exception 'Informe o motivo da revogação com pelo menos 10 caracteres.';
  end if;

  select * into _ficha from public.assistente_biblioteca where id = _id for update;
  if not found or _ficha.estado <> 'validado' or _ficha.versao_edicao is distinct from _versao then
    raise exception 'A ficha não está mais disponível para revogação.';
  end if;
  if _ficha.revisado_por is distinct from _uid and not public.has_role(_uid, 'admin') then
    raise exception 'A revogação exige aprovação anterior pelo responsável ou papel de administrador.';
  end if;

  update public.assistente_biblioteca
     set estado = 'revogado', revogado_por = _uid, revogado_em = now(), motivo_revogacao = trim(_motivo)
   where id = _id;
  return _id;
end;
$$;

create function assistente_privado.criar_versao_ficha(_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _ficha public.assistente_biblioteca%rowtype;
  _nova uuid;
begin
  perform assistente_privado.registro_revisor(_uid);
  select * into _ficha from public.assistente_biblioteca where id = _id for update;
  if not found or _ficha.estado not in ('validado', 'revogado') then
    raise exception 'A ficha não está disponível para versionamento.';
  end if;
  if exists (select 1 from public.assistente_biblioteca where versao_anterior_id = _id) then
    raise exception 'Esta ficha já possui uma versão posterior.';
  end if;

  insert into public.assistente_biblioteca (categoria, regiao, titulo, conteudo, referencia, created_by, versao_anterior_id)
  values (_ficha.categoria, _ficha.regiao, _ficha.titulo, _ficha.conteudo, _ficha.referencia, _uid, _ficha.id)
  returning id into _nova;
  return _nova;
end;
$$;

revoke all on function assistente_privado.aprovar_ficha(uuid, text, integer),
  assistente_privado.revogar_ficha(uuid, text, integer), assistente_privado.criar_versao_ficha(uuid) from public, anon;
grant execute on function assistente_privado.aprovar_ficha(uuid, text, integer),
  assistente_privado.revogar_ficha(uuid, text, integer), assistente_privado.criar_versao_ficha(uuid) to authenticated;

-- A assinatura antiga retorna um erro seguro em clientes com o frontend em cache.
create or replace function public.aprovar_ficha_clinica(_id uuid, _parecer text)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
begin
  raise exception 'Atualize o aplicativo e abra a ficha novamente para revisar a versão atual.';
end;
$$;

create function public.aprovar_ficha_clinica(_id uuid, _parecer text, _versao integer)
returns uuid
language sql security invoker set search_path = ''
as $$ select assistente_privado.aprovar_ficha(_id, _parecer, _versao) $$;

create function public.revogar_ficha_clinica(_id uuid, _motivo text, _versao integer)
returns uuid
language sql security invoker set search_path = ''
as $$ select assistente_privado.revogar_ficha(_id, _motivo, _versao) $$;

create function public.criar_versao_ficha_clinica(_id uuid)
returns uuid
language sql security invoker set search_path = ''
as $$ select assistente_privado.criar_versao_ficha(_id) $$;

revoke all on function public.aprovar_ficha_clinica(uuid, text, integer),
  public.revogar_ficha_clinica(uuid, text, integer), public.criar_versao_ficha_clinica(uuid) from public, anon;
grant execute on function public.aprovar_ficha_clinica(uuid, text, integer),
  public.revogar_ficha_clinica(uuid, text, integer), public.criar_versao_ficha_clinica(uuid) to authenticated;

create function assistente_privado.checar_referencias_registro()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  _referencia text;
  _categoria text;
  _itens jsonb := '[]';
  _plano_anterior text;
begin
  _categoria := case when new.categoria = 'Decisão clínica' then 'Protocolos' else new.categoria end;

  if new.categoria = 'Exercícios' then
    if jsonb_typeof(new.dados #> '{prescricao,itens}') = 'array' then
      _itens := new.dados #> '{prescricao,itens}';
    end if;
    _plano_anterior := nullif(new.dados #>> '{prescricao,versao_anterior_id}', '');
    if _plano_anterior is not null and not exists (
      select 1 from public.assistente_registros
       where id = _plano_anterior::uuid and id <> new.id
         and paciente_id = new.paciente_id and categoria = 'Exercícios'
         and jsonb_typeof(dados -> 'Plano') = 'string'
    ) then
      raise exception 'A prescrição anterior não está disponível neste paciente.';
    end if;
  end if;

  for _referencia in
    select distinct valor
      from (
        select nullif(new.dados ->> 'Identificador da ficha revisada', '') as valor
        union all select nullif(new.dados ->> 'Identificador do protocolo', '')
          where new.categoria = 'Decisão clínica'
        union all select nullif(item ->> 'bibliotecaId', '') from jsonb_array_elements(_itens) as itens(item)
      ) as referencias
     where valor is not null
     order by valor
  loop
    -- Serializa o vínculo com uma revogação concorrente.
    perform 1 from public.assistente_biblioteca
     where id = _referencia::uuid and categoria = _categoria and estado = 'validado'
       for share;
    if not found then
      raise exception 'Uma ficha vinculada deixou de estar disponível. Revise a seleção antes de salvar.';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function assistente_privado.checar_referencias_registro() from public, anon, authenticated;

create trigger assistente_registro_checar_referencias
after insert on public.assistente_registros
for each row execute function assistente_privado.checar_referencias_registro();

-- O trigger do cadastro profissional mantém sua proteção sem execução direta pela API.
revoke execute on function public.profissionais_protege_campos() from public, anon, authenticated;
