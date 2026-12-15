-- Permite substituir somente a foto de perfil. A leitura e o primeiro envio
-- usam as políticas clínicas existentes do bucket privado.
create policy "arquivos: clinico substitui foto de perfil do paciente"
on storage.objects for update to authenticated
using (
  bucket_id = 'arquivos'
  and name ~ '^pacientes/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/perfil/avatar$'
  and public.is_clinico((select auth.uid()))
)
with check (
  bucket_id = 'arquivos'
  and name ~ '^pacientes/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/perfil/avatar$'
  and public.is_clinico((select auth.uid()))
);
