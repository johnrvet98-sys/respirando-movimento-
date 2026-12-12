-- Assinaturas manuscritas no atendimento. O registro e seus traços só ficam disponíveis
-- a contas clínicas, inclusive quando a ficha de avaliação tem acesso por link público.
create table public.assinaturas_paciente (
  id uuid primary key default gen_random_uuid(),
  -- A expurgação autorizada do cadastro segue a mesma regra do prontuário.
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  registro_id uuid not null,
  tipo text not null check (tipo in ('documentos', 'evolucoes', 'avaliacoes')),
  versao timestamptz not null,
  nome text not null check (length(nome) between 1 and 160),
  papel text not null check (papel in ('paciente', 'responsavel')),
  tracos jsonb not null,
  retrato jsonb not null,
  registrado_por uuid not null,
  created_at timestamptz not null default now(),
  unique (tipo, registro_id, versao)
);
create index assinaturas_paciente_historico on public.assinaturas_paciente (paciente_id, tipo, registro_id, created_at desc);

alter table public.assinaturas_paciente enable row level security;
revoke all on table public.assinaturas_paciente from public, anon, authenticated;
grant select on table public.assinaturas_paciente to authenticated;

create policy "equipe clinica consulta assinaturas do paciente"
on public.assinaturas_paciente for select to authenticated
using ((select public.is_clinico(auth.uid())));

create function assistente_privado.registrar_assinatura_paciente(
  _tipo text,
  _registro_id uuid,
  _paciente_id uuid,
  _versao timestamptz,
  _nome text,
  _papel text,
  _tracos jsonb,
  _confirmado boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _autor uuid := auth.uid();
  _nome_validado text := btrim(_nome);
  _nome_paciente text;
  _retrato jsonb;
  _versao_atual timestamptz;
  _traco jsonb;
  _coord jsonb;
  _assinatura_id uuid;
begin
  if _autor is null or not coalesce(public.is_clinico(_autor), false) then
    raise exception using errcode = '42501', message = 'Acesso reservado à equipe clínica.';
  end if;
  if _confirmado is distinct from true or _nome_validado is null
    or length(_nome_validado) not between 1 and 160
    or _papel is null or _papel not in ('paciente', 'responsavel')
  then
    raise exception using errcode = '22023', message = 'Informe quem assina e confirme a autorização.';
  end if;

  if jsonb_typeof(_tracos) is distinct from 'array' or octet_length(_tracos::text) > 262144 then
    raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
  end if;
  if jsonb_array_length(_tracos) not between 1 and 48 then
    raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
  end if;
  for _traco in select value from jsonb_array_elements(_tracos) loop
    if jsonb_typeof(_traco) is distinct from 'array' then
      raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
    end if;
    if jsonb_array_length(_traco) not between 4 and 768 or mod(jsonb_array_length(_traco), 2) <> 0 then
      raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
    end if;
    for _coord in select value from jsonb_array_elements(_traco) loop
      if jsonb_typeof(_coord) is distinct from 'number' or _coord::text !~ '^(1000|[0-9]{1,3})$' then
        raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
      end if;
    end loop;
    if not exists (
      select 1
      from generate_series(2, jsonb_array_length(_traco) - 2, 2) as ponto(indice)
      where (_traco -> ponto.indice) is distinct from (_traco -> 0)
        or (_traco -> (ponto.indice + 1)) is distinct from (_traco -> 1)
    ) then
      raise exception using errcode = '22023', message = 'Traçado de assinatura inválido.';
    end if;
  end loop;

  -- Trava compartilhada até o INSERT para vincular à revisão exibida, sem
  -- aceitar outro paciente ou um registro alterado enquanto estava na tela.
  case _tipo
    when 'documentos' then
      select jsonb_build_object(
        'tipo', d.tipo, 'titulo', d.titulo, 'data', d.data,
        'profissional_id', d.profissional_id, 'conteudo', d.conteudo
      ), d.updated_at into _retrato, _versao_atual
      from public.documentos d
      where d.id = _registro_id and d.paciente_id = _paciente_id and d.deleted_at is null
      for share;
    when 'evolucoes' then
      select jsonb_build_object(
        'data', e.data, 'profissional_id', e.profissional_id,
        'conduta', e.conduta, 'dor_eva', e.dor_eva
      ), e.updated_at into _retrato, _versao_atual
      from public.evolucoes e
      where e.id = _registro_id and e.paciente_id = _paciente_id and e.deleted_at is null
      for share;
    when 'avaliacoes' then
      select jsonb_build_object(
        'modelo_nome', a.modelo_nome, 'modelo_snapshot', a.modelo_snapshot,
        'respostas', a.respostas, 'data', a.data, 'status', a.status
      ), a.updated_at into _retrato, _versao_atual
      from public.avaliacoes a
      where a.id = _registro_id and a.paciente_id = _paciente_id and a.status = 'finalizada'
      for share;
    else
      raise exception using errcode = '22023', message = 'Tipo de registro inválido.';
  end case;

  if _versao is null or _retrato is null or _versao_atual is distinct from _versao then
    raise exception using errcode = 'P0001', message = 'A versão do registro mudou. Reabra o registro antes de assinar.';
  end if;
  if _papel = 'paciente' then
    select btrim(p.nome) into _nome_paciente from public.pacientes p where p.id = _paciente_id for share;
    if _nome_paciente is distinct from _nome_validado then
      raise exception using errcode = 'P0001', message = 'O nome do paciente mudou. Reabra o registro antes de assinar.';
    end if;
  end if;

  insert into public.assinaturas_paciente (
    paciente_id, registro_id, tipo, versao, nome, papel, tracos, retrato, registrado_por
  ) values (
    _paciente_id, _registro_id, _tipo, _versao, _nome_validado, _papel, _tracos, _retrato, _autor
  )
  on conflict (tipo, registro_id, versao) do nothing
  returning id into _assinatura_id;
  if _assinatura_id is null then
    raise exception using errcode = '23505', message = 'Esta versão já tem uma assinatura registrada.';
  end if;
  return _assinatura_id;
end;
$$;

create function public.registrar_assinatura_paciente(
  _tipo text,
  _registro_id uuid,
  _paciente_id uuid,
  _versao timestamptz,
  _nome text,
  _papel text,
  _tracos jsonb,
  _confirmado boolean
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select assistente_privado.registrar_assinatura_paciente(
    _tipo, _registro_id, _paciente_id, _versao, _nome, _papel, _tracos, _confirmado
  )
$$;

revoke all on function
  public.registrar_assinatura_paciente(text, uuid, uuid, timestamptz, text, text, jsonb, boolean),
  assistente_privado.registrar_assinatura_paciente(text, uuid, uuid, timestamptz, text, text, jsonb, boolean)
from public, anon, authenticated;
grant execute on function
  public.registrar_assinatura_paciente(text, uuid, uuid, timestamptz, text, text, jsonb, boolean),
  assistente_privado.registrar_assinatura_paciente(text, uuid, uuid, timestamptz, text, text, jsonb, boolean)
to authenticated;
