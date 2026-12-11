-- Reforço aditivo da revisão clínica. Não libera conteúdo automaticamente.
alter table public.assistente_biblioteca add column parecer_revisao text;
alter table public.assistente_biblioteca add column registro_revisor text;
-- Aprovações anteriores sem parecer formal precisam de nova revisão.
update public.assistente_biblioteca
set estado='rascunho', revisado_por=null, revisado_em=null
where estado='validado';
alter table public.assistente_biblioteca add constraint assistente_parecer_obrigatorio
check (estado <> 'validado' or (
  length(trim(coalesce(parecer_revisao,''))) >= 30
  and length(trim(coalesce(registro_revisor,''))) > 0
));
drop policy "admin revisa biblioteca" on public.assistente_biblioteca;
create policy "admin edita rascunho biblioteca" on public.assistente_biblioteca
for update to authenticated
using (public.has_role((select auth.uid()), 'admin') and estado='rascunho')
with check (public.has_role((select auth.uid()), 'admin') and estado='rascunho' and revisado_por is null and revisado_em is null);

-- Aprovação exclusiva via RPC: autor identificado e ficha imutável depois da revisão.
create function public.aprovar_ficha_clinica(_id uuid, _parecer text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  _uid uuid := auth.uid();
  _registro text;
  _ficha public.assistente_biblioteca%rowtype;
begin
  if _uid is null or not public.is_clinico(_uid) then
    raise exception 'Acesso clínico obrigatório';
  end if;
  select trim(registro) into _registro from public.profissionais
  where user_id=_uid and ativo=true and length(trim(coalesce(registro,'')))>0;
  if coalesce(_registro,'')='' then raise exception 'Cadastro profissional ativo com registro obrigatório'; end if;
  if length(trim(coalesce(_parecer,'')))<30 then raise exception 'Parecer de revisão insuficiente'; end if;
  select * into _ficha from public.assistente_biblioteca where id=_id for update;
  if not found or _ficha.estado<>'rascunho' or length(trim(_ficha.referencia))=0 then
    raise exception 'Ficha indisponível ou sem referência';
  end if;
  update public.assistente_biblioteca set estado='validado', revisado_por=_uid,
    revisado_em=now(), parecer_revisao=trim(_parecer), registro_revisor=_registro where id=_id;
  return _id;
end;
$$;
revoke all on function public.aprovar_ficha_clinica(uuid,text) from public, anon;
grant execute on function public.aprovar_ficha_clinica(uuid,text) to authenticated;
-- Categoria descontinuada: preservar registros existentes, impedir novos.
alter table public.assistente_biblioteca add constraint assistente_categoria_ativa
check (categoria <> 'Redes sociais') not valid;
