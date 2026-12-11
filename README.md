# Respirando Movimento — Fisioterapia e Pilates

Sistema de gestão da clínica: pacientes, agenda por profissional, fichas de avaliação personalizáveis, CRM (funil de vendas) e WhatsApp.

A interface usa TanStack Start, React e Tailwind no Cloudflare Workers. O Supabase mantém os dados e a autenticação, e o gateway do WhatsApp roda no Railway.

## O que tem

| Módulo | Resumo |
|---|---|
| **Agenda** | Visão dia (uma coluna por profissional) e semana. Filtro por profissional. O banco bloqueia dois atendimentos no mesmo horário para o mesmo profissional. Status: agendado, confirmado, compareceu, faltou, cancelado. |
| **Pacientes** | Cadastro completo, histórico de agenda, avaliações, conversa do WhatsApp e autorização (LGPD) para receber mensagens. |
| **Fichas de avaliação** | Editor de modelos: seções e perguntas de texto, texto longo, número, data, sim/não, escolha única, múltipla escolha e escala de dor 0–10. Já vem com Anamnese inicial, Avaliação fisioterapêutica e Avaliação de Pilates. Cada avaliação guarda uma cópia do modelo, então editar o modelo não altera as antigas. Impressão/PDF com assinatura do profissional. |
| **Ficha por link** | Gera um link (14 dias, uso único) para o paciente ou lead preencher no celular; a resposta cai direto na ficha dele. |
| **CRM / Funil** | Quadro Kanban com etapas configuráveis (arrastar e soltar). Quem manda mensagem no WhatsApp vira lead automaticamente, com resposta de boas-vindas. Conversa, histórico, anotações, “virar paciente” e “agendar avaliação”. |
| **WhatsApp** | Conversas em tempo real, fila de envio, lembrete automático X horas antes da consulta (o paciente responde “CONFIRMO” e a agenda confirma sozinha), modo simulado e modo teste. |
| **Prontuário** | Diagnóstico, exame físico (sinais vitais, EVA, cirurgias, medicamentos, ADM, força, testes) e plano terapêutico. Cada alteração guarda a versão anterior. Só administradores e profissionais acessam (sigilo clínico). |
| **Evoluções** | Linha do tempo por sessão, com profissional, atendimento relacionado, EVA e fotos/anexos. Histórico completo em PDF. |
| **Assistente Clínico** | Biblioteca com fluxo de revisão profissional, atalhos de atendimento e ferramentas para mapa corporal, decisão, medidas e prescrição no prontuário. |
| **Documentos** | Atestado, declaração de comparecimento, encaminhamento, termos, orientações, recibo… o texto já vem preenchido; sai em papel timbrado com a assinatura digitalizada do profissional. |
| **Arquivos do paciente** | Exames, laudos e fotos guardados de forma privada (links temporários). |
| **Financeiro** | Recebimentos com comprovante e controle de nota fiscal (copia nome/CPF/endereço), mensalidades com vencimento e botão de cobrança no WhatsApp, despesas a pagar, relatório por mês/ano/período (por profissional, forma de pagamento e categoria). A equipe lança; só o admin vê tudo. |
| **Agendamento online** | Página pública `/agendar`: o paciente escolhe serviço, profissional e um horário livre (calculado pelos horários de atendimento de cada profissional). O pedido cai em “Aguardando aprovação”; ao confirmar, entra na agenda e o lembrete é programado. |
| **Usuários** | Papéis admin, profissional e recepção. O primeiro cadastro vira admin; os demais aguardam liberação. |

## Banco de dados

Projeto Supabase **Respirando Movimento** (`rhjdxiireqesqqczukjp`, região São Paulo). As migrações em `supabase/migrations/` já foram aplicadas. Todas as tabelas têm RLS: só usuários com papel acessam dados; a escrita das conversas e da fila é feita apenas pelo servidor.

## Rodar localmente

```sh
cp .env.example .env      # preencha SUPABASE_SERVICE_ROLE_KEY (Supabase → Project Settings → API)
bun install               # ou npm install
bun run dev
```

## Publicar

O workflow **Publicar na Cloudflare** publica a interface no Worker `sistema` a cada push na `main`. Confira a execução no GitHub Actions e a versão entregue no aplicativo. [Abrir o Respirando Movimento](https://sistema.respirandomovimento.workers.dev/login)

O [guia de operação](docs/operacao-producao.md) descreve configuração, publicação, verificação por perfil, rollback e recuperação. Para o catálogo clínico, consulte a [auditoria de referências](docs/auditoria-clinica.md) e a [matriz de revisão por ficha](docs/matriz-revisao-clinica.md).

## Conectar o WhatsApp (Meta — API oficial)

1. Em developers.facebook.com crie um app do tipo **Business** e adicione o produto **WhatsApp**. Cadastre o número da clínica.
2. Gere um **token permanente** (usuário do sistema no Business Manager) → `WHATSAPP_ACCESS_TOKEN`. Copie o **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`. O **App secret** → `META_APP_SECRET`. Invente uma senha qualquer → `WHATSAPP_VERIFY_TOKEN`.
3. Em WhatsApp → Configuração, coloque a URL do webhook (aparece no sistema em WhatsApp → Conexão) e o verify token; assine o campo **messages**.
4. Crie e aprove o template do lembrete (categoria Utilidade) com 4 variáveis: paciente, data, hora, profissional. Coloque o nome dele em WhatsApp → Mensagens automáticas.
5. No sistema: WhatsApp → Conexão → **Testar**, depois provedor “Meta”, ligue o envio e use o modo teste com seu número antes de liberar para os pacientes.

Regra da Meta: texto livre só é entregue até 24 h depois da última mensagem do contato. Fora dessa janela, use template (o lembrete já usa).
