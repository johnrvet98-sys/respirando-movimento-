create table public.portal_exercicios_acessos (
  plano_id uuid primary key references public.assistente_registros(id),
  paciente_id uuid not null references public.pacientes(id),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  liberado_por uuid not null references auth.users(id),
  expira_em timestamptz not null,
  revogado_em timestamptz
);

create index portal_exercicios_acessos_paciente_idx on public.portal_exercicios_acessos(paciente_id);
create index portal_exercicios_acessos_autor_idx on public.portal_exercicios_acessos(liberado_por);

create table public.portal_exercicios_relatos (
  plano_id uuid not null references public.portal_exercicios_acessos(plano_id),
  id uuid not null,
  paciente_id uuid not null references public.pacientes(id),
  plano_titulo text not null,
  concluidos text[] not null,
  total integer not null check (total between 1 and 100),
  dificuldade text not null check (char_length(dificuldade) <= 1000),
  created_at timestamptz not null default now(),
  primary key (plano_id, id),
  check (cardinality(concluidos) <= total),
  check (cardinality(concluidos) > 0 or length(btrim(dificuldade)) > 0)
);

create index portal_exercicios_relatos_paciente_idx
on public.portal_exercicios_relatos(paciente_id, created_at desc);

create index portal_exercicios_relatos_plano_data_idx
on public.portal_exercicios_relatos(plano_id, created_at desc);

alter table public.portal_exercicios_acessos enable row level security;
alter table public.portal_exercicios_relatos enable row level security;
revoke all on public.portal_exercicios_acessos, public.portal_exercicios_relatos from public, anon, authenticated;
grant select, insert, update on public.portal_exercicios_acessos to service_role;
grant select, insert on public.portal_exercicios_relatos to service_role;

create function public.portal_exercicios_registrar_relato(
  _hash text, _plano uuid, _envio uuid, _titulo text, _total integer, _concluidos text[], _dificuldade text
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  _paciente uuid;
begin
  select acesso.paciente_id into _paciente
  from public.portal_exercicios_acessos acesso
  join public.pacientes paciente on paciente.id = acesso.paciente_id and paciente.ativo
  where acesso.plano_id = _plano and acesso.token_hash = _hash
    and acesso.revogado_em is null and acesso.expira_em > now()
  for update of acesso;
  if not found then return false; end if;

  if exists (
    select 1 from public.portal_exercicios_relatos
    where plano_id = _plano and id = _envio
  ) then return true; end if;

  if (
    select count(*) from public.portal_exercicios_relatos
    where plano_id = _plano and created_at > now() - interval '24 hours'
  ) >= 20 then return false; end if;

  insert into public.portal_exercicios_relatos
    (plano_id, id, paciente_id, plano_titulo, total, concluidos, dificuldade)
  values (_plano, _envio, _paciente, _titulo, _total, _concluidos, _dificuldade);
  return true;
end;
$$;

revoke all on function public.portal_exercicios_registrar_relato(text, uuid, uuid, text, integer, text[], text)
from public, anon, authenticated;
grant execute on function public.portal_exercicios_registrar_relato(text, uuid, uuid, text, integer, text[], text)
to service_role;
