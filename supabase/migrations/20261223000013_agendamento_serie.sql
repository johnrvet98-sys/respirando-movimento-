-- Horário fixo: atendimentos de uma mesma série (ex.: toda segunda e quarta às 17h).
alter table public.agendamentos add column if not exists serie_id uuid;
create index if not exists agendamentos_serie_idx on public.agendamentos (serie_id) where serie_id is not null;
