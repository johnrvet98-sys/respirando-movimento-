-- Defesa em profundidade: ficha incompleta não pode ser aprovada por API.
create function public.assistente_campos_completos(_categoria text, _conteudo jsonb)
returns boolean language sql immutable set search_path = ''
as $$
 select case when _categoria not in ('Protocolos','Conduta clínica','Guias rápidos','Decisão clínica','Exercícios','Testes especiais','Escalas clínicas','Materiais para pacientes') or jsonb_typeof(_conteudo) is distinct from 'object' then false
 else not exists (
 select 1 from unnest(case _categoria
 when 'Protocolos' then array['Patologia e indicação','Objetivos','Contraindicações','Fase aguda','Fase subaguda','Reabilitação','Retorno funcional','Critérios de progressão e alta']
 when 'Conduta clínica' then array['Objetivo da sessão','Intervenções','Dosagem','Precauções','Reavaliação']
 when 'Guias rápidos' then array['Contexto','Fazer','Evitar','Sinais de alerta','Encaminhamento']
 when 'Decisão clínica' then array['Hipóteses','Dados de avaliação','Sinais de alerta','Alternativas','Justificativa']
 when 'Exercícios' then array['Objetivo','Nível','Posição inicial','Execução','Séries','Repetições','Duração','Progressão','Precauções']
 when 'Testes especiais' then array['Objetivo','Execução','Interpretação','Limitações','Contraindicações']
 when 'Escalas clínicas' then array['Instrumento','Versão','Instruções','Pontuação','Interpretação','Licença']
 when 'Materiais para pacientes' then array['Orientações','Cuidados','Exercícios domiciliares','Quando procurar ajuda']
 else array[]::text[] end) as f(campo)
 where jsonb_typeof(_conteudo -> f.campo) is distinct from 'string'
 or length(trim(coalesce(_conteudo ->> f.campo,'')))=0
 ) end
$$;
-- NOT VALID preserva dados existentes até revisão, mas bloqueia novas gravações inválidas.
alter table public.assistente_biblioteca add constraint assistente_aprovacao_completa
check (estado <> 'validado' or public.assistente_campos_completos(categoria,conteudo)) not valid;
-- Impede que metadados de aprovação sejam preenchidos em rascunhos.
alter table public.assistente_biblioteca add constraint assistente_rascunho_sem_parecer
check (estado <> 'rascunho' or (revisado_por is null and revisado_em is null and parecer_revisao is null and registro_revisor is null)) not valid;
