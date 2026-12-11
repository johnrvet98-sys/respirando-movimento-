-- Expansão aditiva. Não modifica tabelas ou registros existentes.
create table public.assistente_biblioteca (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in ('Protocolos','Conduta clínica','Guias rápidos','Decisão clínica','Exercícios','Testes especiais','Escalas clínicas','Materiais para pacientes','Redes sociais')),
  regiao text not null,
  titulo text not null check (length(trim(titulo)) > 0),
  conteudo jsonb not null default '{}'::jsonb check (jsonb_typeof(conteudo) = 'object'),
  referencia text not null default '',
  estado text not null default 'rascunho' check (estado in ('rascunho','validado')),
  revisado_por uuid references auth.users(id),
  revisado_em timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check (estado <> 'validado' or (revisado_por is not null and revisado_em is not null and length(trim(referencia)) > 0))
);
create index on public.assistente_biblioteca (categoria, regiao);
alter table public.assistente_biblioteca enable row level security;
create policy "clinico le biblioteca" on public.assistente_biblioteca for select to authenticated using (public.is_clinico((select auth.uid())));
create policy "clinico cria rascunho" on public.assistente_biblioteca for insert to authenticated with check (public.is_clinico((select auth.uid())) and created_by = (select auth.uid()) and estado = 'rascunho' and revisado_por is null and revisado_em is null);
create policy "autor edita rascunho" on public.assistente_biblioteca for update to authenticated using (public.is_clinico((select auth.uid())) and created_by = (select auth.uid()) and estado = 'rascunho') with check (public.is_clinico((select auth.uid())) and created_by = (select auth.uid()) and estado = 'rascunho' and revisado_por is null and revisado_em is null);
create policy "admin revisa biblioteca" on public.assistente_biblioteca for update to authenticated using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin') and (estado = 'rascunho' or revisado_por = (select auth.uid())));
create policy "admin apaga rascunho" on public.assistente_biblioteca for delete to authenticated using (public.has_role((select auth.uid()), 'admin') and estado = 'rascunho');

create table public.assistente_registros (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  categoria text not null check (categoria in ('Protocolos','Conduta clínica','Decisão clínica','Exercícios','Testes especiais','Escalas clínicas','Materiais para pacientes','Mapa anatômico')),
  titulo text not null check (length(trim(titulo)) > 0),
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index on public.assistente_registros (paciente_id, created_at desc);
alter table public.assistente_registros enable row level security;
create policy "clinico le registros" on public.assistente_registros for select to authenticated using (public.is_clinico((select auth.uid())));
create policy "clinico cria registros" on public.assistente_registros for insert to authenticated with check (public.is_clinico((select auth.uid())) and created_by = (select auth.uid()));
-- Registros são imutáveis; correções entram como novos registros.
revoke all on public.assistente_biblioteca, public.assistente_registros from anon;
grant select, insert, update, delete on public.assistente_biblioteca to authenticated;
grant select, insert on public.assistente_registros to authenticated;
