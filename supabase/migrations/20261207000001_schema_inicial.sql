-- Respirando Movimento — esquema inicial
-- Pacientes, agenda por profissional, avaliações personalizáveis, CRM e WhatsApp.

create extension if not exists btree_gist with schema extensions;

-- =========================================================
-- Papéis e perfis
-- =========================================================
create type public.app_role as enum ('admin', 'profissional', 'recepcao');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id)
$$;

-- Primeiro usuário cadastrado vira admin; os demais entram sem papel e
-- aguardam liberação de um admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)), new.email);

  perform pg_advisory_xact_lock(hashtext('respirando_first_admin'));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- =========================================================
-- Configurações da clínica (linha única)
-- =========================================================
create table public.clinic_settings (
  id smallint primary key default 1 check (id = 1),
  nome text not null default 'Respirando Movimento',
  subtitulo text not null default 'Fisioterapia e Pilates',
  telefone text,
  endereco text,
  -- WhatsApp (mesmo padrão do Notify: provedor simulado até homologar a Meta)
  whatsapp_provider text not null default 'simulated' check (whatsapp_provider in ('simulated', 'meta_cloud')),
  whatsapp_envio_ativo boolean not null default false,
  whatsapp_modo_teste boolean not null default true,
  whatsapp_numero_teste text,
  whatsapp_template_language text not null default 'pt_BR',
  lembrete_ativo boolean not null default true,
  lembrete_horas_antes integer not null default 24 check (lembrete_horas_antes between 1 and 168),
  lembrete_template_name text,
  lembrete_texto text not null default 'Olá {paciente}! Lembrando da sua sessão na {clinica} em {data} às {hora} com {profissional}. Responda CONFIRMO para confirmar.',
  boas_vindas_texto text not null default 'Olá {nome}! Obrigado pelo contato com a {clinica}. Em instantes nossa equipe vai te responder 😊',
  boas_vindas_template_name text,
  crm_criar_lead_automatico boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.clinic_settings (id) values (1);
create trigger trg_clinic_settings_updated before update on public.clinic_settings
  for each row execute function public.set_updated_at();

-- =========================================================
-- Profissionais, horários e serviços
-- =========================================================
create table public.profissionais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  nome text not null,
  especialidade text,
  registro text,
  telefone text,
  email text,
  cor text not null default '#0784CC',
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profissionais_updated before update on public.profissionais
  for each row execute function public.set_updated_at();

create table public.profissional_horarios (
  id uuid primary key default gen_random_uuid(),
  profissional_id uuid not null references public.profissionais(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 0 and 6),
  inicio time not null,
  fim time not null,
  check (fim > inicio)
);
create index on public.profissional_horarios (profissional_id);

create table public.servicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  duracao_min integer not null default 50 check (duracao_min between 5 and 480),
  valor numeric(10,2),
  cor text not null default '#8DBA1E',
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Pacientes
-- =========================================================
create table public.pacientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text,
  data_nascimento date,
  sexo text,
  telefone text,
  telefone_e164 text,
  email text,
  endereco text,
  profissao text,
  contato_emergencia text,
  observacoes text,
  consentimento_whatsapp_at timestamptz,
  origem text,
  profissional_responsavel_id uuid references public.profissionais(id) on delete set null,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.pacientes (nome);
create index on public.pacientes (telefone_e164);
create trigger trg_pacientes_updated before update on public.pacientes
  for each row execute function public.set_updated_at();

-- =========================================================
-- Agenda (separada por profissional, sem sobreposição)
-- =========================================================
create type public.agendamento_status as enum ('agendado', 'confirmado', 'compareceu', 'faltou', 'cancelado');

create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  profissional_id uuid not null references public.profissionais(id) on delete restrict,
  servico_id uuid references public.servicos(id) on delete set null,
  inicio timestamptz not null,
  fim timestamptz not null,
  status public.agendamento_status not null default 'agendado',
  observacoes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fim > inicio),
  constraint agendamentos_sem_conflito exclude using gist (
    profissional_id with =,
    tstzrange(inicio, fim, '[)') with &&
  ) where (status <> 'cancelado')
);
create index on public.agendamentos (inicio);
create index on public.agendamentos (paciente_id);
create trigger trg_agendamentos_updated before update on public.agendamentos
  for each row execute function public.set_updated_at();

-- =========================================================
-- Avaliações personalizáveis
-- estrutura: [{ "id", "titulo", "campos": [{ "id", "rotulo", "tipo", "obrigatorio", "opcoes": [] }] }]
-- tipos: texto, texto_longo, numero, data, sim_nao, escolha_unica, multipla_escolha, escala_0_10
-- =========================================================
create table public.avaliacao_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text,
  categoria text not null default 'avaliacao' check (categoria in ('anamnese', 'avaliacao', 'reavaliacao', 'evolucao')),
  estrutura jsonb not null default '[]'::jsonb check (jsonb_typeof(estrutura) = 'array'),
  permite_link_publico boolean not null default false,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_modelos_updated before update on public.avaliacao_modelos
  for each row execute function public.set_updated_at();

create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  modelo_id uuid references public.avaliacao_modelos(id) on delete set null,
  modelo_nome text not null,
  modelo_snapshot jsonb not null,
  respostas jsonb not null default '{}'::jsonb,
  profissional_id uuid references public.profissionais(id) on delete set null,
  status text not null default 'rascunho' check (status in ('rascunho', 'finalizada')),
  origem text not null default 'interna' check (origem in ('interna', 'link_publico')),
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.avaliacoes (paciente_id, data desc);
create trigger trg_avaliacoes_updated before update on public.avaliacoes
  for each row execute function public.set_updated_at();

-- Links públicos (paciente preenche a ficha pelo celular)
create table public.avaliacao_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  modelo_id uuid not null references public.avaliacao_modelos(id) on delete cascade,
  paciente_id uuid references public.pacientes(id) on delete cascade,
  lead_id uuid,
  nome_destinatario text,
  expira_em timestamptz not null default now() + interval '14 days',
  usado_em timestamptz,
  avaliacao_id uuid references public.avaliacoes(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- =========================================================
-- CRM — funil de vendas
-- =========================================================
create table public.crm_etapas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ordem integer not null default 0,
  cor text not null default '#0784CC',
  tipo text not null default 'aberta' check (tipo in ('aberta', 'ganho', 'perdido')),
  created_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text,
  telefone_e164 text,
  email text,
  origem text not null default 'whatsapp' check (origem in ('whatsapp', 'instagram', 'indicacao', 'site', 'google', 'outro')),
  interesse text,
  etapa_id uuid not null references public.crm_etapas(id) on delete restrict,
  responsavel_id uuid references auth.users(id) on delete set null,
  valor_estimado numeric(10,2),
  observacoes text,
  motivo_perda text,
  paciente_id uuid references public.pacientes(id) on delete set null,
  ultima_interacao_at timestamptz not null default now(),
  nao_lidas integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index leads_telefone_unico on public.leads (telefone_e164) where telefone_e164 is not null;
create index on public.leads (etapa_id);
create trigger trg_leads_updated before update on public.leads
  for each row execute function public.set_updated_at();

alter table public.avaliacao_links
  add constraint avaliacao_links_lead_fk foreign key (lead_id) references public.leads(id) on delete cascade;

create table public.lead_atividades (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  tipo text not null check (tipo in ('nota', 'mudanca_etapa', 'whatsapp_in', 'whatsapp_out', 'ligacao', 'sistema')),
  descricao text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.lead_atividades (lead_id, created_at desc);

create or replace function public.log_lead_etapa()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_de text; v_para text;
begin
  if new.etapa_id is distinct from old.etapa_id then
    select nome into v_de from public.crm_etapas where id = old.etapa_id;
    select nome into v_para from public.crm_etapas where id = new.etapa_id;
    insert into public.lead_atividades (lead_id, tipo, descricao, created_by)
    values (new.id, 'mudanca_etapa', coalesce(v_de, '?') || ' → ' || coalesce(v_para, '?'), auth.uid());
  end if;
  return new;
end $$;
create trigger trg_leads_etapa after update of etapa_id on public.leads
  for each row execute function public.log_lead_etapa();

-- =========================================================
-- WhatsApp: conversas, fila e logs (padrão Notify)
-- =========================================================
create table public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  paciente_id uuid references public.pacientes(id) on delete set null,
  direcao text not null check (direcao in ('in', 'out')),
  telefone_e164 text not null,
  corpo text,
  tipo text not null default 'text',
  wa_message_id text unique,
  status text not null default 'received',
  erro text,
  enviado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.whatsapp_mensagens (telefone_e164, created_at desc);
create index on public.whatsapp_mensagens (lead_id, created_at desc);

create table public.message_queue (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('lembrete_consulta', 'boas_vindas', 'manual')),
  agendamento_id uuid references public.agendamentos(id) on delete cascade,
  paciente_id uuid references public.pacientes(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  telefone_e164 text,
  corpo_preview text,
  scheduled_for timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'simulated', 'failed', 'cancelled', 'skipped')),
  attempts integer not null default 0,
  last_error text,
  provider text,
  provider_message_id text,
  sent_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.message_queue (status, scheduled_for);

create table public.message_logs (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.message_queue(id) on delete cascade,
  attempt integer not null default 0,
  status text not null,
  provider text,
  detail text,
  created_at timestamptz not null default now()
);

-- Agenda → fila de lembretes. Cria, reagenda ou cancela automaticamente.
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

  if new.status in ('cancelado', 'faltou', 'compareceu') or not s.lembrete_ativo then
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

create trigger trg_agendamento_lembrete
  after insert or update of inicio, status, paciente_id on public.agendamentos
  for each row execute function public.sync_lembrete_agendamento();

-- Worker: pega mensagens vencidas com trava (ninguém envia duas vezes).
create or replace function public.claim_due_messages(_limit integer default 25)
returns setof public.message_queue language plpgsql security definer set search_path = public as $$
begin
  -- Destrava mensagens presas em "processing" por mais de 10 minutos.
  update public.message_queue set status = 'pending', updated_at = now()
   where status = 'processing' and updated_at < now() - interval '10 minutes';

  return query
  update public.message_queue q set status = 'processing', attempts = q.attempts + 1, updated_at = now()
   where q.id in (
     select id from public.message_queue
      where status = 'pending' and scheduled_for <= now()
      order by scheduled_for
      limit greatest(1, least(_limit, 100))
      for update skip locked)
  returning q.*;
end $$;

-- Mensagem recebida pelo webhook da Meta: grava, cria/atualiza lead.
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
    select id into v_etapa from public.crm_etapas where tipo = 'aberta' order by ordem limit 1;
    insert into public.leads (nome, telefone, telefone_e164, origem, etapa_id, ultima_interacao_at, nao_lidas)
    values (coalesce(nullif(_nome, ''), _telefone_e164), _telefone_e164, _telefone_e164, 'whatsapp', v_etapa, now(), 1)
    returning * into v_lead;
    insert into public.lead_atividades (lead_id, tipo, descricao) values (v_lead.id, 'sistema', 'Lead criado automaticamente pelo WhatsApp');
    v_novo := true;
  elsif v_lead.id is not null then
    update public.leads set ultima_interacao_at = now(), nao_lidas = nao_lidas + 1 where id = v_lead.id;
  end if;

  insert into public.whatsapp_mensagens (lead_id, paciente_id, direcao, telefone_e164, corpo, tipo, wa_message_id, status)
  values (v_lead.id, v_pac, 'in', _telefone_e164, _corpo, coalesce(_tipo, 'text'), _wa_message_id, 'received');

  -- Confirmação automática: paciente responde "confirmo" ao lembrete
  if v_pac is not null and lower(trim(coalesce(_corpo, ''))) in ('confirmo', 'confirmar', 'sim', 'confirmado') then
    update public.agendamentos set status = 'confirmado'
     where id = (select id from public.agendamentos
                  where paciente_id = v_pac and status = 'agendado' and inicio > now()
                  order by inicio limit 1);
  end if;

  if v_novo and s.boas_vindas_texto is not null then
    insert into public.message_queue (tipo, lead_id, telefone_e164, scheduled_for, idempotency_key)
    values ('boas_vindas', v_lead.id, _telefone_e164, now(), 'boas_vindas:' || v_lead.id::text)
    on conflict (idempotency_key) do nothing;
  end if;

  return jsonb_build_object('lead_id', v_lead.id, 'paciente_id', v_pac, 'lead_novo', v_novo);
end $$;

-- Converte lead em paciente
create or replace function public.converter_lead_em_paciente(_lead_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_lead public.leads; v_pac uuid; v_ganho uuid;
begin
  if not public.is_staff(auth.uid()) then raise exception 'Sem permissão'; end if;
  select * into v_lead from public.leads where id = _lead_id;
  if v_lead.id is null then raise exception 'Lead não encontrado'; end if;
  if v_lead.paciente_id is not null then return v_lead.paciente_id; end if;

  insert into public.pacientes (nome, telefone, telefone_e164, email, origem, observacoes, created_by)
  values (v_lead.nome, v_lead.telefone, v_lead.telefone_e164, v_lead.email, v_lead.origem, v_lead.observacoes, auth.uid())
  returning id into v_pac;

  select id into v_ganho from public.crm_etapas where tipo = 'ganho' order by ordem limit 1;
  update public.leads set paciente_id = v_pac, etapa_id = coalesce(v_ganho, etapa_id) where id = _lead_id;
  update public.whatsapp_mensagens set paciente_id = v_pac where lead_id = _lead_id;
  insert into public.lead_atividades (lead_id, tipo, descricao, created_by) values (_lead_id, 'sistema', 'Convertido em paciente', auth.uid());
  return v_pac;
end $$;

-- =========================================================
-- RLS
-- =========================================================
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.clinic_settings enable row level security;
alter table public.profissionais enable row level security;
alter table public.profissional_horarios enable row level security;
alter table public.servicos enable row level security;
alter table public.pacientes enable row level security;
alter table public.agendamentos enable row level security;
alter table public.avaliacao_modelos enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.avaliacao_links enable row level security;
alter table public.crm_etapas enable row level security;
alter table public.leads enable row level security;
alter table public.lead_atividades enable row level security;
alter table public.whatsapp_mensagens enable row level security;
alter table public.message_queue enable row level security;
alter table public.message_logs enable row level security;

-- Perfis e papéis
create policy "perfil proprio ou staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_staff((select auth.uid())));
create policy "editar proprio perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "ver papeis" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "admin gerencia papeis" on public.user_roles for all to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

-- Configurações
create policy "staff le config" on public.clinic_settings for select to authenticated
  using (public.is_staff((select auth.uid())));
create policy "admin edita config" on public.clinic_settings for update to authenticated
  using (public.has_role((select auth.uid()), 'admin')) with check (public.has_role((select auth.uid()), 'admin'));

-- Tabelas de cadastro geral: staff lê e escreve; apenas admin apaga
do $$
declare t text;
begin
  foreach t in array array['pacientes','agendamentos','avaliacoes','avaliacao_links','leads','lead_atividades'] loop
    execute format('create policy "staff le %1$s" on public.%1$I for select to authenticated using (public.is_staff((select auth.uid())))', t);
    execute format('create policy "staff cria %1$s" on public.%1$I for insert to authenticated with check (public.is_staff((select auth.uid())))', t);
    execute format('create policy "staff edita %1$s" on public.%1$I for update to authenticated using (public.is_staff((select auth.uid()))) with check (public.is_staff((select auth.uid())))', t);
    execute format('create policy "admin apaga %1$s" on public.%1$I for delete to authenticated using (public.has_role((select auth.uid()), ''admin''))', t);
  end loop;
  -- Cadastros estruturais: staff lê, admin gerencia
  foreach t in array array['profissionais','profissional_horarios','servicos','avaliacao_modelos','crm_etapas'] loop
    execute format('create policy "staff le %1$s" on public.%1$I for select to authenticated using (public.is_staff((select auth.uid())))', t);
    execute format('create policy "admin insere %1$s" on public.%1$I for insert to authenticated with check (public.has_role((select auth.uid()), ''admin''))', t);
    execute format('create policy "admin edita %1$s" on public.%1$I for update to authenticated using (public.has_role((select auth.uid()), ''admin'')) with check (public.has_role((select auth.uid()), ''admin''))', t);
    execute format('create policy "admin apaga %1$s" on public.%1$I for delete to authenticated using (public.has_role((select auth.uid()), ''admin''))', t);
  end loop;
end $$;

-- Profissionais também podem criar modelos de avaliação
create policy "profissional cria modelo" on public.avaliacao_modelos for insert to authenticated
  with check (public.has_role((select auth.uid()), 'profissional'));
create policy "profissional edita modelo" on public.avaliacao_modelos for update to authenticated
  using (public.has_role((select auth.uid()), 'profissional')) with check (public.has_role((select auth.uid()), 'profissional'));

-- WhatsApp: staff lê; escrita só pelo servidor (service role)
create policy "staff le conversas" on public.whatsapp_mensagens for select to authenticated
  using (public.is_staff((select auth.uid())));
create policy "staff le fila" on public.message_queue for select to authenticated
  using (public.is_staff((select auth.uid())));
create policy "staff le logs" on public.message_logs for select to authenticated
  using (public.is_staff((select auth.uid())));

-- Funções: só quem deve pode chamar
revoke execute on function public.claim_due_messages(integer) from public, anon, authenticated;
revoke execute on function public.registrar_whatsapp_recebido(text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.converter_lead_em_paciente(uuid) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.sync_lembrete_agendamento() from public, anon, authenticated;
revoke execute on function public.log_lead_etapa() from public, anon, authenticated;
grant execute on function public.claim_due_messages(integer) to service_role;
grant execute on function public.registrar_whatsapp_recebido(text, text, text, text, text) to service_role;

-- Realtime para o CRM e conversas
alter publication supabase_realtime add table public.leads, public.whatsapp_mensagens;

-- =========================================================
-- Dados iniciais
-- =========================================================
insert into public.crm_etapas (nome, ordem, cor, tipo) values
  ('Novo contato', 1, '#0784CC', 'aberta'),
  ('Em conversa', 2, '#3BA3DB', 'aberta'),
  ('Avaliação agendada', 3, '#F2A81D', 'aberta'),
  ('Proposta enviada', 4, '#A86ED4', 'aberta'),
  ('Fechou (paciente)', 5, '#8DBA1E', 'ganho'),
  ('Perdido', 6, '#9AA3AD', 'perdido');

insert into public.servicos (nome, duracao_min, cor) values
  ('Avaliação fisioterapêutica', 60, '#0784CC'),
  ('Sessão de fisioterapia', 50, '#3BA3DB'),
  ('Pilates', 50, '#8DBA1E'),
  ('Reavaliação', 40, '#F2A81D');

insert into public.avaliacao_modelos (nome, descricao, categoria, permite_link_publico, estrutura) values
('Anamnese inicial', 'Ficha enviada ao paciente antes da primeira sessão', 'anamnese', true, '[
  {"id":"s1","titulo":"Queixa","campos":[
    {"id":"queixa","rotulo":"Qual é a sua queixa principal?","tipo":"texto_longo","obrigatorio":true},
    {"id":"inicio","rotulo":"Há quanto tempo sente isso?","tipo":"texto"},
    {"id":"dor","rotulo":"Intensidade da dor hoje","tipo":"escala_0_10"}]},
  {"id":"s2","titulo":"Saúde","campos":[
    {"id":"condicoes","rotulo":"Possui alguma dessas condições?","tipo":"multipla_escolha","opcoes":["Hipertensão","Diabetes","Problema cardíaco","Osteoporose","Gestante","Nenhuma"]},
    {"id":"cirurgias","rotulo":"Já fez cirurgias? Quais?","tipo":"texto_longo"},
    {"id":"medicamentos","rotulo":"Usa medicamentos contínuos?","tipo":"texto_longo"},
    {"id":"atividade","rotulo":"Pratica atividade física?","tipo":"sim_nao"}]},
  {"id":"s3","titulo":"Objetivo","campos":[
    {"id":"objetivo","rotulo":"O que espera alcançar com o tratamento?","tipo":"texto_longo"},
    {"id":"servico","rotulo":"Tem interesse em","tipo":"escolha_unica","opcoes":["Fisioterapia","Pilates","Os dois"]}]}
]'::jsonb),
('Avaliação fisioterapêutica', 'Avaliação completa feita pelo profissional', 'avaliacao', false, '[
  {"id":"s1","titulo":"História clínica","campos":[
    {"id":"qp","rotulo":"Queixa principal","tipo":"texto_longo","obrigatorio":true},
    {"id":"hda","rotulo":"História da doença atual","tipo":"texto_longo"},
    {"id":"diag_medico","rotulo":"Diagnóstico médico","tipo":"texto"}]},
  {"id":"s2","titulo":"Dor","campos":[
    {"id":"eva","rotulo":"EVA (0 a 10)","tipo":"escala_0_10"},
    {"id":"local","rotulo":"Localização","tipo":"texto"},
    {"id":"tipo_dor","rotulo":"Tipo de dor","tipo":"multipla_escolha","opcoes":["Pontada","Queimação","Peso","Choque","Latejante"]}]},
  {"id":"s3","titulo":"Exame físico","campos":[
    {"id":"inspecao","rotulo":"Inspeção / postura","tipo":"texto_longo"},
    {"id":"adm","rotulo":"Amplitude de movimento","tipo":"texto_longo"},
    {"id":"forca","rotulo":"Força muscular","tipo":"texto_longo"},
    {"id":"testes","rotulo":"Testes especiais","tipo":"texto_longo"}]},
  {"id":"s4","titulo":"Conduta","campos":[
    {"id":"diag_fisio","rotulo":"Diagnóstico fisioterapêutico","tipo":"texto_longo"},
    {"id":"objetivos","rotulo":"Objetivos","tipo":"texto_longo"},
    {"id":"sessoes","rotulo":"Sessões previstas","tipo":"numero"}]}
]'::jsonb),
('Avaliação de Pilates', 'Avaliação inicial para aulas de Pilates', 'avaliacao', false, '[
  {"id":"s1","titulo":"Perfil","campos":[
    {"id":"objetivo","rotulo":"Objetivo","tipo":"escolha_unica","opcoes":["Condicionamento","Reabilitação","Postura","Flexibilidade","Gestação"]},
    {"id":"experiencia","rotulo":"Já praticou Pilates?","tipo":"sim_nao"},
    {"id":"restricoes","rotulo":"Restrições de movimento","tipo":"texto_longo"}]},
  {"id":"s2","titulo":"Avaliação","campos":[
    {"id":"postura","rotulo":"Avaliação postural","tipo":"texto_longo"},
    {"id":"flex","rotulo":"Flexibilidade (sentar e alcançar, cm)","tipo":"numero"},
    {"id":"core","rotulo":"Controle de core","tipo":"escolha_unica","opcoes":["Fraco","Regular","Bom","Ótimo"]},
    {"id":"frequencia","rotulo":"Frequência indicada","tipo":"escolha_unica","opcoes":["1x por semana","2x por semana","3x por semana"]}]}
]'::jsonb);
