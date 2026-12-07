-- Módulos trazidos da Fisio Ouro: prontuário, arquivos, financeiro,
-- agendamento online e profissionais com foto/assinatura.

create or replace function public.is_clinico(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'profissional'))
$$;
revoke execute on function public.is_clinico(uuid) from public, anon;
grant execute on function public.is_clinico(uuid) to authenticated, service_role;

-- ---------------------------------------------------------
-- Ajustes em tabelas existentes
-- ---------------------------------------------------------
alter table public.profissionais
  add column if not exists cpf text,
  add column if not exists endereco text,
  add column if not exists foto_path text,
  add column if not exists assinatura_path text;

alter table public.servicos
  add column if not exists descricao text,
  add column if not exists agendamento_online boolean not null default true;

alter table public.clinic_settings
  add column if not exists cidade text,
  add column if not exists cnpj text,
  add column if not exists agendamento_online_ativo boolean not null default true,
  add column if not exists agendamento_antecedencia_horas integer not null default 2 check (agendamento_antecedencia_horas between 0 and 168),
  add column if not exists agendamento_dias_max integer not null default 30 check (agendamento_dias_max between 1 and 180);

alter table public.avaliacoes
  add column if not exists revisada_em timestamptz,
  add column if not exists revisada_por uuid references auth.users(id) on delete set null;

-- Agendamento "solicitado" (online) não gera lembrete até ser aprovado.
create or replace function public.sync_lembrete_agendamento()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s public.clinic_settings;
  v_tel text;
  v_quando timestamptz;
  v_key text;
begin
  select * into s from public.clinic_settings where id = 1;
  v_key := 'lembrete:' || new.id::text;

  if new.status::text in ('cancelado', 'faltou', 'compareceu', 'solicitado') or not s.lembrete_ativo then
    update public.message_queue set status = 'cancelled', last_error = 'Agendamento ' || new.status::text, updated_at = now()
     where idempotency_key = v_key and status = 'pending';
    return new;
  end if;

  select telefone_e164 into v_tel from public.pacientes where id = new.paciente_id;
  v_quando := new.inicio - make_interval(hours => s.lembrete_horas_antes);
  if v_quando < now() then v_quando := now(); end if;
  if new.inicio <= now() then return new; end if;

  insert into public.message_queue (tipo, agendamento_id, paciente_id, telefone_e164, scheduled_for, idempotency_key)
  values ('lembrete_consulta', new.id, new.paciente_id, v_tel, v_quando, v_key)
  on conflict (idempotency_key) do update
    set scheduled_for = excluded.scheduled_for,
        telefone_e164 = excluded.telefone_e164,
        status = case when public.message_queue.status in ('cancelled', 'pending') then 'pending' else public.message_queue.status end,
        attempts = case when public.message_queue.status = 'cancelled' then 0 else public.message_queue.attempts end,
        last_error = null,
        updated_at = now()
    where public.message_queue.status in ('pending', 'cancelled')
       or (tg_op = 'UPDATE' and old.inicio is distinct from new.inicio and public.message_queue.status in ('failed', 'skipped'));
  return new;
end $$;
revoke execute on function public.sync_lembrete_agendamento() from public, anon, authenticated;

-- ---------------------------------------------------------
-- Prontuário (um registro atual por paciente + evoluções/documentos)
-- ---------------------------------------------------------
create table public.prontuario_exame_fisico (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  profissional_id uuid references public.profissionais(id) on delete set null,
  pressao_arterial text,
  freq_cardiaca integer check (freq_cardiaca between 20 and 250),
  freq_respiratoria integer check (freq_respiratoria between 4 and 80),
  temperatura numeric(4,1) check (temperatura between 30 and 45),
  peso numeric(5,1),
  altura numeric(4,2),
  dor_eva smallint check (dor_eva between 0 and 10),
  dor_obs text,
  fez_cirurgia boolean,
  cirurgias text,
  usa_medicamentos boolean,
  medicamentos text,
  tem_exames boolean,
  exames text,
  apresentacao text,
  inspecao_palpacao text,
  marcha text,
  adm text,
  forca text,
  testes_especiais text,
  semiologia text,
  observacoes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.prontuario_diagnostico (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  profissional_id uuid references public.profissionais(id) on delete set null,
  queixa_principal text,
  diagnostico_clinico text,
  cid text,
  diagnostico_fisio text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.prontuario_plano (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  profissional_id uuid references public.profissionais(id) on delete set null,
  objetivos text,
  recursos text,
  conduta text,
  frequencia text,
  sessoes_previstas integer check (sessoes_previstas between 0 and 500),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.evolucoes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  profissional_id uuid references public.profissionais(id) on delete set null,
  agendamento_id uuid references public.agendamentos(id) on delete set null,
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  conduta text not null,
  dor_eva smallint check (dor_eva between 0 and 10),
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.evolucoes (paciente_id, data desc);

create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  profissional_id uuid references public.profissionais(id) on delete set null,
  tipo text not null,
  titulo text not null,
  conteudo text not null default '',
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.documentos (paciente_id, data desc);

create table public.paciente_arquivos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  evolucao_id uuid references public.evolucoes(id) on delete set null,
  categoria text not null default 'outro' check (categoria in ('exame', 'laudo', 'foto', 'documento', 'outro')),
  nome text not null,
  path text not null unique,
  mime text,
  tamanho integer,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.paciente_arquivos (paciente_id, created_at desc);

-- Histórico de alterações do prontuário (nada se perde)
create table public.prontuario_versoes (
  id uuid primary key default gen_random_uuid(),
  tabela text not null,
  registro_id uuid not null,
  paciente_id uuid,
  acao text not null,
  dados jsonb not null,
  alterado_por uuid,
  created_at timestamptz not null default now()
);
create index on public.prontuario_versoes (tabela, registro_id, created_at desc);

create or replace function public.prontuario_versionar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.prontuario_versoes (tabela, registro_id, paciente_id, acao, dados, alterado_por)
  values (tg_table_name, old.id, old.paciente_id, lower(tg_op), to_jsonb(old), auth.uid());
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    return new;
  end if;
  return old;
end $$;
revoke execute on function public.prontuario_versionar() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['prontuario_exame_fisico','prontuario_diagnostico','prontuario_plano','evolucoes','documentos'] loop
    execute format('create trigger trg_%1$s_versao before update or delete on public.%1$I for each row execute function public.prontuario_versionar()', t);
  end loop;
end $$;

-- ---------------------------------------------------------
-- Financeiro
-- ---------------------------------------------------------
create table public.fin_recebimentos (
  id uuid primary key default gen_random_uuid(),
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  paciente_id uuid references public.pacientes(id) on delete set null,
  profissional_id uuid references public.profissionais(id) on delete set null,
  agendamento_id uuid references public.agendamentos(id) on delete set null,
  descricao text,
  valor numeric(10,2) not null check (valor > 0),
  forma text not null check (forma in ('pix', 'dinheiro', 'credito', 'debito', 'transferencia', 'boleto', 'outro')),
  parcelas integer not null default 1 check (parcelas between 1 and 24),
  comprovante_path text,
  comprovante_nome text,
  nota_fiscal_emitida boolean not null default false,
  observacoes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.fin_recebimentos (data desc);
create index on public.fin_recebimentos (paciente_id);
create trigger trg_fin_recebimentos_updated before update on public.fin_recebimentos
  for each row execute function public.set_updated_at();

create table public.fin_despesas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null,
  fornecedor text,
  categoria text not null default 'Outros',
  valor numeric(10,2) not null check (valor > 0),
  vencimento date not null,
  pago boolean not null default false,
  pago_em date,
  anexo_path text,
  anexo_nome text,
  observacoes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.fin_despesas (vencimento);
create trigger trg_fin_despesas_updated before update on public.fin_despesas
  for each row execute function public.set_updated_at();

-- Forma de cobrança do paciente (por sessão, semanal, mensal ou pacote)
create table public.paciente_planos_pagamento (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  modalidade text not null check (modalidade in ('sessao', 'semanal', 'mensal', 'pacote')),
  valor numeric(10,2),
  dia_semana smallint check (dia_semana between 0 and 6),
  dia_mes smallint check (dia_mes between 1 and 31),
  sessoes_pacote integer check (sessoes_pacote between 1 and 200),
  proximo_vencimento date,
  ativo boolean not null default true,
  observacoes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_planos_pag_updated before update on public.paciente_planos_pagamento
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------
-- RLS
-- ---------------------------------------------------------
alter table public.prontuario_exame_fisico enable row level security;
alter table public.prontuario_diagnostico enable row level security;
alter table public.prontuario_plano enable row level security;
alter table public.evolucoes enable row level security;
alter table public.documentos enable row level security;
alter table public.paciente_arquivos enable row level security;
alter table public.prontuario_versoes enable row level security;
alter table public.fin_recebimentos enable row level security;
alter table public.fin_despesas enable row level security;
alter table public.paciente_planos_pagamento enable row level security;

-- Prontuário: só admin e profissionais (sigilo clínico)
do $$
declare t text;
begin
  foreach t in array array['prontuario_exame_fisico','prontuario_diagnostico','prontuario_plano','evolucoes','documentos','paciente_arquivos'] loop
    execute format('create policy "clinico le %1$s" on public.%1$I for select to authenticated using (public.is_clinico((select auth.uid())))', t);
    execute format('create policy "clinico cria %1$s" on public.%1$I for insert to authenticated with check (public.is_clinico((select auth.uid())))', t);
    execute format('create policy "clinico edita %1$s" on public.%1$I for update to authenticated using (public.is_clinico((select auth.uid()))) with check (public.is_clinico((select auth.uid())))', t);
    execute format('create policy "admin apaga %1$s" on public.%1$I for delete to authenticated using (public.has_role((select auth.uid()), ''admin''))', t);
  end loop;
end $$;
create policy "clinico le versoes" on public.prontuario_versoes for select to authenticated using (public.is_clinico((select auth.uid())));

-- Financeiro: equipe lança recebimentos e vê os próprios das últimas 24 h; admin vê e gerencia tudo
create policy "staff lanca recebimento" on public.fin_recebimentos for insert to authenticated
  with check (public.is_staff((select auth.uid())) and created_by = (select auth.uid()));
create policy "admin ou proprio recente le recebimento" on public.fin_recebimentos for select to authenticated
  using (public.has_role((select auth.uid()), 'admin') or (created_by = (select auth.uid()) and created_at > now() - interval '24 hours'));
create policy "admin edita recebimento" on public.fin_recebimentos for update to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));
create policy "admin apaga recebimento" on public.fin_recebimentos for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

create policy "admin gerencia despesas" on public.fin_despesas for all to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

create policy "staff le plano pagamento" on public.paciente_planos_pagamento for select to authenticated
  using (public.is_staff((select auth.uid())));
create policy "staff cria plano pagamento" on public.paciente_planos_pagamento for insert to authenticated
  with check (public.is_staff((select auth.uid())));
create policy "staff edita plano pagamento" on public.paciente_planos_pagamento for update to authenticated
  using (public.is_staff((select auth.uid()))) with check (public.is_staff((select auth.uid())));
create policy "admin apaga plano pagamento" on public.paciente_planos_pagamento for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

-- ---------------------------------------------------------
-- Storage privado para arquivos (pacientes, comprovantes, profissionais)
-- Caminhos: pacientes/<id>/..., financeiro/..., profissionais/<id>/...
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 20971520)
on conflict (id) do nothing;

create policy "arquivos: clinico le pacientes" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'pacientes' and public.is_clinico((select auth.uid())));
create policy "arquivos: clinico envia pacientes" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'pacientes' and public.is_clinico((select auth.uid())));

create policy "arquivos: staff le profissionais" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'profissionais' and public.is_staff((select auth.uid())));
create policy "arquivos: admin envia profissionais" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'profissionais' and public.has_role((select auth.uid()), 'admin'));

create policy "arquivos: admin le financeiro" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'financeiro'
         and (public.has_role((select auth.uid()), 'admin') or owner_id = (select auth.uid())::text));
create policy "arquivos: staff envia financeiro" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'financeiro' and public.is_staff((select auth.uid())));

create policy "arquivos: admin apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and public.has_role((select auth.uid()), 'admin'));
