-- Novo nível de acesso: contabilidade (precisa de transação própria antes de ser usado).
alter type public.app_role add value if not exists 'contabilidade';
