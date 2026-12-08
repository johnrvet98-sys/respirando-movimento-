-- WhatsApp por QR Code (gateway na Railway, mesmo kit do G&P Notify)

alter table public.clinic_settings drop constraint if exists clinic_settings_whatsapp_provider_check;
alter table public.clinic_settings
  add constraint clinic_settings_whatsapp_provider_check
  check (whatsapp_provider in ('simulated', 'meta_cloud', 'qr_code'));

-- Segredos do servidor guardados no banco. Sem políticas de RLS:
-- só a chave de serviço (servidor) lê; ninguém pelo navegador.
create table if not exists public.app_secrets (
  chave text primary key,
  valor text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
