-- Lembrete 3 horas antes, citando o procedimento (Pilates, Fisioterapia…).
alter table public.clinic_settings alter column lembrete_horas_antes set default 3;
update public.clinic_settings set
  lembrete_horas_antes = 3,
  lembrete_texto = 'Olá {paciente}! 😊 Passando para lembrar do seu horário de {servico} hoje às {hora} na {clinica}, com {profissional}. Responda CONFIRMO para confirmar ou nos avise se precisar remarcar. Até logo! 💙'
where id = 1;

-- Mudou a antecedência nas configurações? Reprograma os lembretes ainda não enviados.
create or replace function public.reprogramar_lembretes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.lembrete_horas_antes is distinct from old.lembrete_horas_antes then
    update public.message_queue q
       set scheduled_for = greatest(now(), a.inicio - make_interval(hours => new.lembrete_horas_antes)), updated_at = now()
      from public.agendamentos a
     where q.agendamento_id = a.id and q.tipo = 'lembrete_consulta' and q.status = 'pending';
  end if;
  return new;
end $$;
revoke execute on function public.reprogramar_lembretes() from public, anon, authenticated;
drop trigger if exists trg_reprogramar_lembretes on public.clinic_settings;
create trigger trg_reprogramar_lembretes after update of lembrete_horas_antes on public.clinic_settings
  for each row execute function public.reprogramar_lembretes();

update public.message_queue q
   set scheduled_for = greatest(now(), a.inicio - interval '3 hours'), updated_at = now()
  from public.agendamentos a
 where q.agendamento_id = a.id and q.tipo = 'lembrete_consulta' and q.status = 'pending';
