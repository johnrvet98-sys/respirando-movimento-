-- Apelido / nome curto do paciente, para achar mais rápido na busca (lista de pacientes, agenda e Respira).
-- Só acrescenta a coluna; nenhum dado existente muda.
alter table public.pacientes add column if not exists apelido text;
