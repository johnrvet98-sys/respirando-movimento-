-- =========================================================
-- Fisioterapeutas (como no Fisio Ouro) + solicitações de acesso
-- com aprovação pelo admin vinculando ao fisioterapeuta cadastrado.
-- =========================================================

alter table public.profissionais
  add column if not exists rg text,
  add column if not exists registro_uf text,
  add column if not exists cep text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf text;

-- O próprio fisioterapeuta edita o seu cadastro (Meu perfil), sem poder
-- se desvincular, se ativar/desativar ou trocar a cor da agenda.
create policy "profissional edita o proprio cadastro" on public.profissionais for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.profissionais_protege_campos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    new.user_id := old.user_id;
    new.ativo := old.ativo;
    new.cor := old.cor;
  end if;
  return new;
end $$;
create trigger trg_profissionais_protege before update on public.profissionais
  for each row execute function public.profissionais_protege_campos();

create policy "arquivos: profissional envia os proprios" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'profissionais'
    and (storage.foldername(name))[2] in (select id::text from public.profissionais where user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------
create table public.solicitacoes_acesso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  nome text not null,
  email text,
  cpf text,
  telefone text,
  registro text,
  registro_uf text,
  especialidade text,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  motivo_recusa text,
  nivel public.app_role,
  profissional_id uuid references public.profissionais(id) on delete set null,
  revisado_por uuid references auth.users(id) on delete set null,
  revisado_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.solicitacoes_acesso enable row level security;
create policy "ver solicitacao propria ou admin" on public.solicitacoes_acesso for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "admin gerencia solicitacoes" on public.solicitacoes_acesso for all to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

-- Cadastro pela tela de login → solicitação pendente. Contas criadas pelo admin
-- (metadado criado_por_admin) e o primeiro admin não geram solicitação.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(m->>'nome', split_part(new.email, '@', 1)), new.email);

  perform pg_advisory_xact_lock(hashtext('respirando_first_admin'));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  elsif coalesce((m->>'criado_por_admin')::boolean, false) = false then
    insert into public.solicitacoes_acesso (user_id, nome, email, cpf, telefone, registro, registro_uf, especialidade)
    values (new.id, coalesce(nullif(m->>'nome', ''), split_part(new.email, '@', 1)), new.email,
            nullif(m->>'cpf', ''), nullif(m->>'telefone', ''), nullif(m->>'registro', ''),
            nullif(m->>'registro_uf', ''), nullif(m->>'especialidade', ''));
  end if;
  return new;
end $$;

-- Quem já se cadastrou e ainda não tem papel vira solicitação pendente.
insert into public.solicitacoes_acesso (user_id, nome, email)
select p.id, p.nome, p.email from public.profiles p
where not exists (select 1 from public.user_roles r where r.user_id = p.id)
on conflict (user_id) do nothing;

-- Aprovar: concede o nível e vincula ao fisioterapeuta cadastrado (ou cria o cadastro).
create or replace function public.aprovar_solicitacao_acesso(
  _id uuid, _nivel public.app_role, _profissional_id uuid default null, _criar_profissional boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s public.solicitacoes_acesso;
  pid uuid := _profissional_id;
  dono uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Apenas administradores aprovam acessos'; end if;
  select * into s from public.solicitacoes_acesso where id = _id for update;
  if not found then raise exception 'Solicitação não encontrada'; end if;

  insert into public.user_roles (user_id, role) values (s.user_id, _nivel) on conflict do nothing;

  if pid is not null then
    select user_id into dono from public.profissionais where id = pid for update;
    if not found then raise exception 'Fisioterapeuta não encontrado'; end if;
    if dono is not null and dono <> s.user_id then
      raise exception 'Este fisioterapeuta já está vinculado a outro usuário';
    end if;
    update public.profissionais set user_id = null where user_id = s.user_id and id <> pid;
    update public.profissionais set
      user_id = s.user_id,
      email = coalesce(email, s.email),
      cpf = coalesce(cpf, s.cpf),
      telefone = coalesce(telefone, s.telefone),
      registro = coalesce(registro, s.registro),
      registro_uf = coalesce(registro_uf, s.registro_uf),
      especialidade = coalesce(especialidade, s.especialidade)
    where id = pid;
  elsif _criar_profissional then
    select id into pid from public.profissionais where user_id = s.user_id;
    if pid is null then
      insert into public.profissionais (user_id, nome, email, cpf, telefone, registro, registro_uf, especialidade)
      values (s.user_id, s.nome, s.email, s.cpf, s.telefone, s.registro, s.registro_uf, coalesce(s.especialidade, 'Fisioterapia'))
      returning id into pid;
    end if;
  end if;

  update public.solicitacoes_acesso
     set status = 'aprovado', nivel = _nivel, profissional_id = pid, motivo_recusa = null,
         revisado_por = auth.uid(), revisado_em = now()
   where id = _id;
  return pid;
end $$;

create or replace function public.recusar_solicitacao_acesso(_id uuid, _motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Apenas administradores recusam acessos'; end if;
  update public.solicitacoes_acesso
     set status = 'recusado', motivo_recusa = nullif(trim(_motivo), ''), revisado_por = auth.uid(), revisado_em = now()
   where id = _id and status = 'pendente';
end $$;

-- Quem foi recusado pode pedir de novo.
create or replace function public.reenviar_solicitacao_acesso()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.solicitacoes_acesso set status = 'pendente', motivo_recusa = null, revisado_por = null, revisado_em = null
   where user_id = auth.uid() and status = 'recusado';
end $$;

revoke execute on function public.aprovar_solicitacao_acesso(uuid, public.app_role, uuid, boolean) from public, anon;
revoke execute on function public.recusar_solicitacao_acesso(uuid, text) from public, anon;
revoke execute on function public.reenviar_solicitacao_acesso() from public, anon;
grant execute on function public.aprovar_solicitacao_acesso(uuid, public.app_role, uuid, boolean) to authenticated;
grant execute on function public.recusar_solicitacao_acesso(uuid, text) to authenticated;
grant execute on function public.reenviar_solicitacao_acesso() to authenticated;
