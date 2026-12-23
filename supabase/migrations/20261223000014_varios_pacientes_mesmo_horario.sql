-- Aulas em grupo (Pilates): vários pacientes no mesmo horário com o mesmo profissional.
-- O que continua bloqueado é o MESMO paciente em dois atendimentos ao mesmo tempo.
alter table public.agendamentos drop constraint if exists agendamentos_sem_conflito;
alter table public.agendamentos add constraint agendamentos_paciente_sem_conflito
  exclude using gist (paciente_id with =, tstzrange(inicio, fim, '[)') with &&)
  where (status <> 'cancelado'::public.agendamento_status);
