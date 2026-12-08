-- =========================================================
-- Contabilidade: acessa só o Financeiro e, dos pacientes,
-- apenas nome, CPF, e-mail e endereço.
-- =========================================================

-- Contabilidade não é "equipe" (sem agenda, prontuário, CRM, WhatsApp).
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'profissional', 'recepcao'))
$$;

create or replace function public.is_financeiro(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'contabilidade'))
$$;
revoke execute on function public.is_financeiro(uuid) from public, anon;
grant execute on function public.is_financeiro(uuid) to authenticated, service_role;

-- Recebimentos
drop policy "staff lanca recebimento" on public.fin_recebimentos;
create policy "equipe ou contabilidade lanca recebimento" on public.fin_recebimentos for insert to authenticated
  with check ((public.is_staff((select auth.uid())) or public.is_financeiro((select auth.uid()))) and created_by = (select auth.uid()));
drop policy "admin ou proprio recente le recebimento" on public.fin_recebimentos;
create policy "financeiro ou proprio recente le recebimento" on public.fin_recebimentos for select to authenticated
  using (public.is_financeiro((select auth.uid())) or (created_by = (select auth.uid()) and created_at > now() - interval '24 hours'));
drop policy "admin edita recebimento" on public.fin_recebimentos;
create policy "financeiro edita recebimento" on public.fin_recebimentos for update to authenticated
  using (public.is_financeiro((select auth.uid()))) with check (public.is_financeiro((select auth.uid())));
drop policy "admin apaga recebimento" on public.fin_recebimentos;
create policy "financeiro apaga recebimento" on public.fin_recebimentos for delete to authenticated
  using (public.is_financeiro((select auth.uid())));

-- Despesas
drop policy "admin gerencia despesas" on public.fin_despesas;
create policy "financeiro gerencia despesas" on public.fin_despesas for all to authenticated
  using (public.is_financeiro((select auth.uid()))) with check (public.is_financeiro((select auth.uid())));

-- Mensalidades / formas de pagamento
create policy "contabilidade le plano pagamento" on public.paciente_planos_pagamento for select to authenticated
  using (public.is_financeiro((select auth.uid())));
create policy "contabilidade edita plano pagamento" on public.paciente_planos_pagamento for update to authenticated
  using (public.is_financeiro((select auth.uid()))) with check (public.is_financeiro((select auth.uid())));

-- Nomes dos profissionais (relatório por profissional) e dados da clínica (nota fiscal)
create policy "contabilidade le profissionais" on public.profissionais for select to authenticated
  using (public.has_role((select auth.uid()), 'contabilidade'));
create policy "contabilidade le config" on public.clinic_settings for select to authenticated
  using (public.has_role((select auth.uid()), 'contabilidade'));

-- Comprovantes no storage
drop policy "arquivos: admin le financeiro" on storage.objects;
create policy "arquivos: financeiro le financeiro" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'financeiro'
         and (public.is_financeiro((select auth.uid())) or owner_id = (select auth.uid())::text));
drop policy "arquivos: staff envia financeiro" on storage.objects;
create policy "arquivos: equipe e contabilidade envia financeiro" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = 'financeiro'
              and (public.is_staff((select auth.uid())) or public.is_financeiro((select auth.uid()))));

-- Pacientes para a contabilidade: só as colunas permitidas.
create or replace function public.pacientes_contabilidade()
returns table (id uuid, nome text, cpf text, email text, endereco text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_financeiro(auth.uid()) then raise exception 'Sem permissão'; end if;
  return query select p.id, p.nome, p.cpf, p.email, p.endereco from public.pacientes p order by p.nome;
end $$;
revoke execute on function public.pacientes_contabilidade() from public, anon;
grant execute on function public.pacientes_contabilidade() to authenticated;
