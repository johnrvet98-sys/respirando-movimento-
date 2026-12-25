
## 23/12/2026 19:45
- Respira aprendeu: "quem está às 17h", "turma/grupo das 8h", "quantos pacientes amanhã", "agenda do Gabriel" (sem precisar de "com"), "semana que vem/próxima semana", "encaixar" como agendar.

## 23/12/2026 20:05
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (quedas 500/503 a cada ~50 min com reconexão automática em 3s); fila sem falhas nem atrasos (214 lembretes agendados para datas futuras); sem leads aguardando; advisors sem novidades; 54 erros 400 em agendamentos eram conflitos de horário anteriores à migração das aulas em grupo (já tratados com mensagem amigável).
- Corrigido: a Respira tratava "ontem" como hoje (ex.: "quem faltou ontem" mostrava as faltas de hoje); "R$ 80,50" perdia os centavos; "dia 20/12" deixava uma "/" no nome do pagamento.
- Melhoria: resposta de faltas sugere "Telefone de <paciente>" (até 3) para ligar e remarcar, e "Faltas da semana" quando o dia está sem faltas.
- Respira aprendeu: "ontem"/"anteontem" (faltas, agenda, quanto entrou), "recebi 150 da Alice no pix" / "recebemos 200 reais da Ana" (registra pagamento com cartão de Confirmar).

## 23/12/2026 21:05
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 20:31 com reconexão em 2s); fila sem falhas nem atrasos (214 lembretes futuros); nenhuma mensagem de WhatsApp com falha nas últimas 6h; sem leads aguardando nem mensagens não lidas; Supabase sem erros na última hora; advisors iguais aos anteriores (avisos já conhecidos).
- Corrigido: "marcar presença da Alice" era entendido como AGENDAR (abria cartão de novo agendamento); agora marca comparecimento (com cartão de Confirmar).
- Melhoria: botões de sugestão da Respira com área de toque maior no celular (mín. 36px) e contorno de foco visível para teclado.
- Respira aprendeu: "marcar/dar/registrar presença de X [ontem]", "qual o whats da Alice", "pacientes que sumiram"/"quem sumiu há 2 meses", "o que tem pra hoje / amanhã / na sexta / essa semana / dia 28/12" (agenda). "O que tem no financeiro" continua sem virar agenda.

## 23/12/2026 22:05
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 21:21 com reconexão automática); fila sem falhas nem atrasos (214 lembretes futuros, próximo em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta (22 não lidas antigas, de 09/12); Supabase sem erros 5xx nem erros de banco na última hora; advisors iguais aos anteriores (avisos já conhecidos).
- Corrigido: "quantos agendamentos amanhã" era entendido como AGENDAR um paciente chamado "quantos" (abria cartão de novo agendamento); agora mostra a agenda. Vale também para "quantas consultas/aulas".
- Melhoria: resposta de telefone da Respira mostra o botão "Ligar" também quando o paciente só tem telefone sem DDI; quem pede "ligar" vê "Ligar" primeiro (e, com nomes parecidos, as sugestões repetem "Ligar para …").
- Respira aprendeu: "ligar/ligue/liga pra Alice" (telefone com botão Ligar), "como está o caixa hoje", "caixa do mês/da semana", "fechamento do caixa de ontem" (total recebido), "quantos agendamentos/consultas/aulas amanhã" (agenda).

## 24/12/2026 02h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (2 quedas 500 na última hora, ambas com reconexão automática em segundos); fila sem falhas nem atrasos (214 lembretes futuros, próximo em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhuma mensagem recebida nas últimas 2h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: profissional chamada "Ana" era encontrada dentro de "semana" — "agenda da semana que vem" filtrava só a Ana (busca de nome agora respeita a palavra inteira). "Agendar Alice com o Gabriel/com a Ana" colocava o nome da profissional no nome do paciente ("alice gabriel"); agora sai certo.
- Melhoria: a resposta do caixa de um dia ("caixa de hoje", "fechamento de ontem") agora lista quem pagou, com valor e forma (até 8 nomes), para conferir o caixa.
- Respira aprendeu: "quem pagou hoje/ontem" (caixa do dia com nomes), "lista de devedores" (quem não pagou), "pacientes atendidos ontem" / "quem atendi hoje" (agenda do dia).

## 24/12/2026 03h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 02:51, reconectou em 2s); fila sem falhas nem atrasos; nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhuma mensagem recebida nas últimas 2h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "quem está agendado hoje" abria cartão de AGENDAR um paciente chamado "quem"; "quanto falta receber" virava "marcar falta" do paciente "quanto receber"; "quem confirmou amanhã" virava "confirmar presença" do paciente "quem". Agora mostram agenda, quem não pagou e agenda do dia, respectivamente.
- Melhoria: o cabeçalho da agenda mostra quantos já confirmaram (ex.: "Agenda de amanhã (12 · 8 confirmados ✓)").
- Respira aprendeu: "agendados de amanhã" / "quem tá marcado", "confirmados de hoje" / "quem confirmou", "valores a receber", "primeiro/último paciente de amanhã", "a Alice vem amanhã?" / "o Joaquim volta quando?" (próximos horários do paciente).

## 24/12/2026 04h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 03:42, reconectou na hora); fila sem falhas nem atrasos (214 lembretes futuros, próximo em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhuma mensagem recebida nas últimas 2h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "quem desmarcou hoje" / "quem cancelou ontem" abriam cartão de CANCELAR um paciente chamado "quem"; "quem não veio ontem" e "quantos faltaram essa semana" abriam "marcar falta" do paciente "quem"/"quantos". Agora mostram a lista de cancelados e a lista de faltas.
- Melhoria: "mês passado" passou a valer de verdade (antes "quanto recebi no mês passado" mostrava o mês atual); vale para caixa/recebido e faltas, inclusive na virada de ano.
- Respira aprendeu: "quem desmarcou/cancelou hoje", "cancelamentos da semana", "desmarcações de amanhã", "cancelados da semana que vem" (lista só de leitura, com atalho para o telefone); "quem não veio ontem" / "quantos faltaram"; "faltas do mês passado" / "quanto recebemos no mês passado".
## 24/12/2026 05h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 04:32, reconectou na hora); fila sem falhas nem atrasos; nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; sem erros no Postgres nas últimas 3h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "quando foi a última vez que a Alice veio?" abria cartão de MARCAR PRESENÇA para um paciente "foi vez alice"; "quem atrasou o pagamento?" e "o que tenho amanhã?" caíam na ajuda.
- Melhoria: quando o paciente não tem horário marcado, a resposta de "quando é a próxima sessão" agora sugere também "Quando X veio pela última vez?".
- Respira aprendeu: "quando foi a última vez que X veio" / "última sessão/atendimento de X" (só leitura: último atendimento, falta posterior e próximo horário, com link da ficha); "quem atrasou o pagamento" / "quem está atrasado com a mensalidade" (mensalidades vencidas); "o que tenho/o que eu tenho amanhã" (agenda do dia).

## 24/12/2026 06h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (quedas 500 a cada ~50 min, sempre reconectando em segundos — padrão já visto); fila sem falhas e sem atrasos (214 lembretes pendentes, todos agendados a partir de 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 24h; nenhum lead aguardando resposta; sem erros no Postgres nas últimas 3h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "desfazer/tirar/apagar a falta (ou presença) da Alice" abria cartão de MARCAR FALTA para o paciente "desfazer alice"; agora abre a ficha da paciente, só leitura.
- Melhoria: nesse caso a Respira explica onde corrigir ("abra o atendimento na Agenda ou pela ficha e mude o status") e sugere "Quando X veio pela última vez?".
- Respira aprendeu: "cliente(s)" como sinônimo de paciente(s) ("Próximo cliente", "Clientes de amanhã"); "mostrar a Alice" / "ver o Joaquim" / "abrir a paciente X" abrem a ficha (sem pegar "ver lembretes" e afins); "desfazer/corrigir falta de X". Testes novos em src/test/respira.test.ts; 97 frases dos testes antigos conferidas sem mudança.

## 24/12/2026 07h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (quedas 500 às 06:12 e 07:02, reconectou em 1 s — padrão já visto); fila sem falhas (214 lembretes pendentes, todos agendados a partir de 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; sem erros no Postgres desde 04h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "Quantas sessões faltam pra Alice?" abria cartão de MARCAR FALTA para o paciente "quantas alice", e "Quantas sessões a Alice tem?" mostrava a agenda de hoje; agora as duas mostram os próximos atendimentos da paciente (só leitura). "Abrir lista de pacientes" procurava um paciente chamado "lista"; agora abre a tela Pacientes.
- Melhoria: a resposta de próximos atendimentos agora diz o total ("Alice tem 8 atendimentos marcados a partir de hoje"), avisa "… e mais N" quando passa de 6 e sugere abrir a ficha.
- Respira aprendeu: "Quantas sessões/consultas X tem (marcadas)?"; "Quem chega primeiro amanhã?" / "Quem é o primeiro hoje?"; "Lista de pacientes", "Mensagens não lidas", "Abrir conversas" (navegação). Testes novos em src/test/respira.test.ts; frases antigas dos testes conferidas sem mudança.

## 24/12/2026 08h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (queda 500 às 07:52, reconectou em 1 s — padrão já visto); fila sem falhas nem atrasos; nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; sem erros no Postgres desde 06h30; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "Quem chegou hoje?", "Quem já chegou?" e "Quem veio com o Gabriel?" abriam cartão de MARCAR PRESENÇA para o paciente "quem"; agora mostram a agenda do dia (só leitura).
- Melhoria: a agenda da Respira agora marca "· veio" e "· faltou" em cada atendimento e o cabeçalho soma "N já vieram", para ver de relance quem já passou pela clínica.
- Respira aprendeu: "Quem chegou hoje?" / "Quantos vieram (ontem)?"; "Próximos pacientes" / "Próximos atendimentos de amanhã"; "Paciente novo Pedro amanhã 10h" (agendar paciente novo sem o verbo, sempre com cartão de Confirmar). Testes novos em src/test/respira.test.ts; 128 frases antigas dos testes conferidas sem mudança.

## 24/12/2026 09h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (queda 500 às 08:42, reconectou na hora — padrão já visto); fila sem falhas nem atrasos (214 lembretes futuros, próximo em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhuma mensagem recebida nas últimas 2h; sem erros no Postgres desde 08h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: perguntas como "A Alice confirmou?", "A Alice veio hoje?" e "O Joaquim faltou?" abriam cartões de CONFIRMAR PRESENÇA / MARCAR PRESENÇA / MARCAR FALTA; agora, quando terminam com "?", só mostram os próximos horários ou a última visita (só leitura). A frase sem "?" ("Alice chegou") continua abrindo o cartão como antes.
- Melhoria: na resposta de "quando a Alice veio pela última vez", se o atendimento passou mas a presença não foi marcada, aparece a sugestão "Marcar presença de Alice … dd/mm/aaaa" (um toque, sempre com cartão de Confirmar).
- Respira aprendeu: "Quem tenho agora?" / "Quem está agora?" (agenda de hoje); "Dados da Alice" / "Informações do Joaquim" / "Quem é a Alice?" / "Cadê a Alice?" (abre a ficha); "Fechamento do dia" / "Relatório do dia" / "Como foi o dia?" (resumo). Testes novos em src/test/respira.test.ts; 773 frases dos testes antigos conferidas sem mudança.

## 24/12/2026 10h (UTC) — vistoria automática
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (queda 500 às 09:32, reconectou no mesmo segundo — padrão já visto); fila sem falhas nem atrasos (214 lembretes futuros, próximo em 28/12); nenhuma mensagem de WhatsApp com falha em 24h; sem erros no Postgres desde 09h; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "Agendamentos da Alice" abria o cartão de AGENDAR a Alice; agora mostra os próximos horários dela (só leitura). "Quais pacientes vêm amanhã?" procurava um paciente chamado "quais"; agora mostra a agenda de amanhã.
- Melhoria: quando a Respira não entende um pedido, em vez de listar ~50 exemplos (lista enorme no celular), mostra só os 6 mais parecidos com o que foi escrito e indica "O que você consegue fazer?" para ver tudo.
- Respira aprendeu: "Horários da Alice" / "Consultas do Joaquim" / "Sessões da paciente Alice" (próximos atendimentos); "Quais pacientes tenho hoje?" / "Quem atendo hoje à tarde?" (agenda); "Pagamentos de hoje" / "Recebimentos de ontem" (recebido do dia). Testes novos em src/test/respira.test.ts; 216 frases dos testes antigos conferidas sem mudança.

## 24/12/2026 08:05 (11:05 UTC)
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (1 queda 500 às 10:22 UTC com reconexão no mesmo segundo — padrão já visto); fila sem falhas nem atrasos; nenhuma mensagem de WhatsApp com falha em 24h; sem leads aguardando resposta; sem erros no Postgres desde 09h30 UTC; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: nenhum erro novo encontrado.
- Melhoria: o campo de texto da Respira cresce conforme a mensagem (até ~4 linhas) em vez de ficar numa linha só, e no celular a tecla Enter do teclado aparece como "Enviar".
- Respira aprendeu: "Documentos da Alice" / "Avaliação da Alice" / "Exercícios do Joaquim" / "Mapa corporal da Alice" / "Prontuário da Alice" sem precisar de "abra"; "Tem horário amanhã de manhã?" / "Temos horário na sexta com Gabriel?" (horários livres); "Tem alguém às 8h?" (agenda do horário). "Exercícios de ombro" e "Avaliação de hoje" não viram nome de paciente. Testes novos em src/test/respira.test.ts; 356 frases dos testes e exemplos conferidas sem mudança.

## 24/12/2026 09:05 (12:05 UTC)
- Verificado: CI e Publicar na Cloudflare verdes; WhatsApp conectado (quedas 500 às 11:12 e 12:02 UTC com reconexão no mesmo segundo — padrão já visto); fila sem falhas e sem atrasos (214 mensagens pendentes são lembretes agendados para o futuro); nenhuma mensagem de WhatsApp com falha em 24h; nenhum contato aguardando resposta; sem erros no Postgres desde 11h UTC; advisors de segurança iguais aos anteriores.
- Corrigido: teste do portal "protege o relato pendente" falhava de forma intermitente no CI (verificava antes do efeito liberar a saída); agora espera o efeito. "Quem está atrasado no pagamento?" não era entendido (só aceitava "com o pagamento"); agora mostra mensalidades vencidas.
- Melhoria: botões Limpar, Fechar, Falar e Enviar da Respira ganharam anel de foco visível para quem usa teclado; o X mostra a dica "Fechar (Esc)".
- Respira aprendeu: "Mensagens para responder" / "Conversas não respondidas" / "Quem falta responder?" (quem espera resposta); "Pagamentos pendentes" / "Mensalidades pendentes" (quem não pagou; "Contas a pagar" fica de fora por ser despesa); "Histórico da Alice" / "Situação do Joaquim" / "Paciente Alice" (abre a ficha, só leitura). Testes novos em src/test/respira.test.ts; 170 frases dos testes e exemplos conferidas sem mudança.

## 24/12/2026 10:05 (13:05 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (quedas 500 às 12:02 e 12:52 UTC com reconexão no mesmo segundo — padrão já visto); fila sem falhas nem atrasos; nenhuma mensagem de WhatsApp com falha em 24h; nenhum lead aguardando resposta; sem erros no Postgres desde 12h UTC; advisors de segurança iguais aos anteriores (4 INFO de RLS sem política, 10 funções security definer, proteção de senha vazada desligada).
- Corrigido: "Pacientes faltosos", "Quem mais falta?" e "Faltosos do mês" abriam o cartão de MARCAR FALTA para um paciente inexistente; agora mostram a lista de faltas (últimos 30 dias, ou o período citado). "Quem entrou em contato hoje?" virava pedido de telefone do paciente "quem entrou"; agora mostra os leads novos do dia.
- Melhoria: a resposta de faltas de vários dias mostra no topo "Quem mais faltou: Bruno (3), Carla (2)", e os atalhos de telefone começam por quem falta mais; a lista passa a ter limite de 30 linhas (como a de cancelados).
- Respira aprendeu: "Pacientes faltosos" / "Quem mais falta?" / "Quem falta muito" / "Faltosos do mês"; "Novos contatos" / "Quem entrou em contato hoje?" / "Quem procurou a clínica ontem?". Testes novos em src/test/respira.test.ts; 226 frases dos testes e exemplos conferidas: só as frases novas mudaram.

## 24/12/2026 11:05 (14:05 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 13:42 UTC com reconexão no mesmo segundo — padrão já visto); fila sem falhas (214 pendentes são lembretes agendados para 28/12 em diante); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; sem erros no Postgres desde 13h UTC; advisors de segurança iguais aos anteriores.
- Corrigido: "Passar a Ana para sexta 10h" virava MOVER LEAD para a etapa "sexta 10h"; agora é remarcar (com cartão de Confirmar). "Confirmações de amanhã" abria cartão de CONFIRMAR sem paciente; agora lista quem falta confirmar.
- Melhoria: "Aniversariantes de janeiro" / "Quem faz aniversário em março?" / "do mês que vem" mostram o mês inteiro (antes mostravam só os próximos 7 dias); "Aniversariantes de janeiro" entrou nos exemplos.
- Respira aprendeu: "Passe o Joaquim pra amanhã às 9" (remarcar); "Contas atrasadas" / "Pendências financeiras" / "Boletos vencidos" (cobranças vencidas); "Leads parados" / "Contatos esquecidos" (ações atrasadas do CRM). Testes novos em src/test/respira.test.ts; 338 frases dos testes e exemplos conferidas antes/depois: nenhuma mudou.

## 24/12/2026 12:05 (15:05 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 14:32 UTC com reconexão em 1s — padrão já visto); fila sem falhas nem pendências atrasadas; nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; advisors de segurança iguais aos anteriores (avisos já conhecidos).
- Corrigido: "Manda o link do portal pra Ana" preparava o link de AGENDAMENTO para um paciente chamado "portal ana"; agora abre a prescrição da paciente, onde o link do portal é gerado. "A Ana tem horário marcado?" abria o cartão de AGENDAR; agora só mostra os próximos atendimentos dela.
- Melhoria: quando pedem o link do portal, a Respira explica o caminho ("Liberar no portal"/"Gerar novo link" e depois "Copiar link").
- Respira aprendeu: "Gerar acesso ao portal do Joaquim" (abre a prescrição); "O Joaquim já tem consulta agendada amanhã?" (consulta); "Horários da Carla" / "Consultas do Gabriel" / "A Carla tem horário marcado amanhã?" com nome de profissional mostram a agenda dele(a). Testes novos em src/test/respira.test.ts; 234 frases dos testes e exemplos conferidas antes/depois: nenhuma mudou.

## 24/12/2026 13:04 (16:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 15:23 UTC com reconexão automática — padrão já visto); fila sem falhas nem pendências atrasadas; nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta há mais de 2h; advisors de segurança iguais aos anteriores (4 INFO de RLS sem política, 10 funções security definer, proteção de senha vazada desligada).
- Corrigido: testando com os serviços reais da clínica, "Marcar avaliação para Pedro amanhã 9h" preparava o cartão para um paciente chamado "avaliacao pedro"; agora o paciente é "Pedro" e o serviço "Avaliação fisioterapêutica".
- Melhoria: palavras genéricas (consulta, sessão, aula, atendimento) não escolhem mais um serviço sozinhas — "Marcar consulta da Alice" escolhia "Consulta Reabilitação Vestibular"; agora deixa o serviço em aberto no cartão. "fisioterapia" passa a achar "Sessão de fisioterapia".
- CI: teste da ficha digital falhou de forma intermitente (foco dado num efeito depois do aviso aparecer); o teste agora espera o foco com waitFor.
- Respira aprendeu: "Escrever/Registrar/Nova evolução da Alice" abre a aba Evoluções (antes buscava o paciente "escrever alice"); "Endereço da Alice", "E-mail do Joaquim", "CPF da Alice", "Convênio da Alice" abrem a ficha. Testes novos em src/test/respira.test.ts; 206 frases dos testes e exemplos conferidas antes/depois: nenhuma mudou.

## 24/12/2026 14:04 (17:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (quedas 500 às 16:13 e 17:03 UTC com reconexão automática — padrão já visto); fila sem falhas e sem pendências com horário vencido (214 pendentes, todas agendadas para o futuro); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta há mais de 2h; advisors de segurança iguais aos anteriores.
- Corrigido: "Bloquear agenda sexta à tarde" e "Fechar a agenda sexta" preparavam o cartão de AGENDAR para pacientes chamados "bloquear tarde"/"fechar"; agora a Respira explica que ainda não bloqueia horários e oferece o botão "Abrir Agenda" (sem cartão). "Abrir meu perfil" abria a ficha de um paciente chamado "meu"; agora abre Meu perfil.
- Melhoria: "Obrigado"/"Valeu" recebem uma resposta curta e simpática (antes vinha "Ainda não entendi" com lista de exemplos).
- Respira aprendeu: "Lembretes de amanhã" / "Quem recebe lembrete amanhã?" / "Lembretes de hoje" (prepara o envio, sempre pelo cartão de Confirmar); "Abrir configurações"/"ajustes", "Ver equipe"/"Abrir fisioterapeutas", "Abrir comprovante"; "Folga na sexta" (explica o limite). Testes novos em src/test/respira.test.ts; 281 frases dos testes e exemplos conferidas antes/depois: só as novas mudaram. CI pegou que "Ver lembretes" (sem dia) deve continuar sem ação; ajustado no commit seguinte.

## 24/12/2026 15:04 (18:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 17:53 UTC com reconexão automática — padrão já visto); fila sem falhas nem pendências atrasadas (214 pendentes, todas futuras); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta há mais de 2h; sem erros 5xx/ERROR nos logs do Supabase na última hora; advisors de segurança iguais aos anteriores.
- Corrigido: "Marcar Alice hoje à tarde" / "Agendar Pedro amanhã de manhã" procuravam pacientes "alice tarde"/"pedro manha" (manhã/tarde/noite agora saem do nome); "Quantas sessões a Alice ainda tem no pacote?" procurava "alice ainda pacote"; "Quem marcou hoje?" / "Quem agendou essa semana?" abriam o cartão de AGENDAR para um paciente "quem" — agora mostram a agenda do período (só leitura).
- Melhoria: "Encaixe hoje à tarde" (sem paciente) pergunta o nome e já oferece o botão "Horários livres hoje" (ou do dia pedido).
- Respira aprendeu: "Quem marcou pelo site?"/"agendou online" (abre os pedidos de agendamento); "Abrir conversa com a Alice", "Conversa da Alice", "Chamar o Joaquim no zap" (mostra o contato com o botão Abrir no WhatsApp — nada é enviado). 229 frases dos testes e exemplos conferidas antes/depois: nenhuma mudou; testes novos em src/test/respira.test.ts.

## 24/12/2026 16:04 (19:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 18:43 UTC com reconexão automática — padrão já visto); fila sem falhas nem pendências atrasadas (214 pendentes, todas futuras); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta há mais de 2h; sem erros 5xx/ERROR nos logs do Supabase desde 18h UTC; advisors de segurança iguais aos anteriores (4 INFO RLS sem política, 10 funções SECURITY DEFINER, proteção de senha vazada desligada).
- Corrigido: "Evoluções pendentes" / "Quem está sem evolução?" procuravam um paciente chamado "pendentes"/"quem sem"; "Confirmar amanhã" / "Confirmar todos de amanhã" abriam o cartão de Confirmar sem paciente — agora mostram quem ainda não confirmou no dia.
- Melhoria: nova consulta (só leitura) de atendimentos com presença e sem evolução (últimos 7 dias, ou semana/mês/dia citado), com botões para abrir as Evoluções dos primeiros pacientes — só para a equipe clínica.
- Respira aprendeu: "Evoluções pendentes"; "Voltar ao início", "Página inicial", "Ir pro CRM", "Voltar para a agenda"; "Cadastrar paciente", "Novo cadastro" (leva a Pacientes → "Novo paciente"; não cria nada). 403 frases dos testes e exemplos conferidas antes/depois: só as frases novas mudaram (o 1º push quebrou o teste "Abrir cadastro da Alice", corrigido no commit seguinte); testes novos em src/test/respira.test.ts.

## 24/12/2026 17:04 (20:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit (o commit anterior a ele tinha CI vermelho, já corrigido); WhatsApp conectado (reconexão automática às 19:33 UTC — padrão já visto); fila sem falhas e sem pendências com horário vencido (214 pendentes, todas futuras); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta há mais de 2h; sem erros 5xx/ERROR nos logs do Supabase desde 19h UTC; advisors de segurança iguais aos anteriores.
- Corrigido: "Quem ainda não chegou?" abria o cartão de marcar PRESENÇA para um paciente "quem nao" — agora mostra a agenda do dia (só leitura); "Trocar horário da Alice" buscava o paciente "trocar alice" — agora prepara a remarcação (cartão de Confirmar); "Alterar a data do Joaquim para segunda" também.
- Melhoria: nova consulta (só leitura) "Pacientes novos": lista quem foi cadastrado no período (padrão: mês atual; aceita hoje/semana/mês passado), com o total exato e botões para abrir as 3 primeiras fichas.
- Respira aprendeu: "Pacientes novos este mês", "Quem começou essa semana?", "Quantos pacientes se cadastraram mês passado?"; "Quem atendeu hoje?"; "Trocar/alterar o horário (ou a data) da Alice para sexta 10h". 262 frases dos testes e exemplos conferidas antes/depois: só o exemplo novo mudou ("Quem entrou em contato" continua indo para leads novos); testes novos em src/test/respira.test.ts.

## 24/12/2026 18:04 (21:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 20:23 UTC com reconexão automática no mesmo segundo — padrão já visto); fila sem falhas e sem pendências vencidas (214 lembretes futuros); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta (última mensagem registrada em 09/12, já relatado); advisors de segurança iguais aos anteriores.
- Corrigido: "Quantos pacientes ativos?" (e "Quantos pacientes temos?") respondia com a agenda de hoje — agora conta os cadastros ativos; "Pacientes ativos" e "Total de pacientes ativos" caíam em "não entendi".
- Melhoria: nova consulta (só leitura) "Pacientes ativos": mostra quantos pacientes estão ativos e quantos cadastros estão inativos, com atalhos para "Pacientes novos este mês" e "Pacientes sumidos".
- Respira aprendeu: "Quantos pacientes ativos?", "Quantos alunos ativos temos?", "Total de pacientes ativos"; "Qual o próximo atendimento?", "Quando é a próxima sessão?" (mostram a agenda do dia; "Próxima sessão da Ana" continua consultando a paciente). 280 frases dos testes e exemplos conferidas antes/depois: só as frases novas mudaram; testes novos em src/test/respira.test.ts.

## 24/12/2026 19:04 (22:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (2 quedas 500 às 21:13 e 22:03 UTC, reconexão automática em 1s — padrão já visto); fila sem falhas e sem pendências vencidas (214 lembretes futuros); nenhuma mensagem de WhatsApp com falha nas últimas 6h; advisors de segurança iguais aos anteriores (4 RLS sem política, 10 funções security definer, proteção de senha vazada desligada).
- Corrigido: "Ana chegou em atraso"/"chegou atrasada" gravava presença para o nome "ana atraso" (paciente não encontrada) — palavras de atraso não entram mais no nome.
- Melhoria: "Pacientes em atraso" entrou nos exemplos de sugestão da Respira.
- Respira aprendeu: "Pacientes em atraso", "Quem está em atraso?", "Mensalidades em atraso" (cobranças vencidas); "Receita da semana", "Qual foi a receita do mês?", "Receita do mês passado" (quanto foi recebido; "receita de exercícios" continua fora do financeiro). 285 frases dos testes e exemplos conferidas antes/depois: nenhuma mudou; testes novos em src/test/respira.test.ts.

## 24/12/2026 20:04 (23:04 UTC)
- Verificado: CI e Publicar na Cloudflare verdes no último commit; WhatsApp conectado (1 queda 500 às 22:53 UTC com reconexão automática no mesmo segundo — padrão já visto); fila sem falhas e sem pendências vencidas (214 lembretes futuros, o primeiro em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; sem ERROR/FATAL nos logs do Postgres desde 20h UTC; advisors de segurança iguais aos anteriores (4 RLS sem política, 10 funções security definer, proteção de senha vazada desligada).
- Corrigido: "Mandar link de exercícios para Alice" preparava o link de AGENDAMENTO para um paciente "exercicios alice" — agora abre a prescrição de exercícios da paciente (onde está o link do portal). "Leads novos" usava "< 23:59" e deixava de fora quem chegou no último minuto do dia; agora vai até o início do dia seguinte.
- Melhoria: a lista de leads novos aceita período (mostra data e hora de cada lead, até 30 itens com "…e mais N no CRM").
- Respira aprendeu: "Leads da semana", "Leads do mês", "Leads novos do mês passado", "Contatos da semana"; "Mostrar leads"/"Abrir o funil" (abre o CRM); "Quais lembretes saem amanhã?", "Lembretes que vão sair sexta" (prévia pelo cartão de Confirmar). 293 frases dos testes e exemplos conferidas antes/depois: só o exemplo novo mudou; testes novos em src/test/respira.test.ts.

## 24/12/2026 21h (BRT)
- Verificado: CI e Publicar na Cloudflare verdes no último commit (e547f86); WhatsApp conectado (1 queda 500 às 23:43 UTC com reconexão automática no mesmo segundo — padrão já visto); fila sem falhas e sem pendências vencidas (214 lembretes futuros, o primeiro em 28/12); nenhuma mensagem de WhatsApp com falha nas últimas 6h; nenhum lead aguardando resposta; sem erros nos logs do Supabase desde 20h; advisors de segurança iguais aos anteriores (4 RLS sem política, 10 funções security definer, proteção de senha vazada desligada).
- Corrigido: "Quem pediu horário?" / "Quem solicitou agendamento?" mostravam a agenda do dia; agora mostram os pedidos aguardando aprovação.
- Melhoria: a lista de pacientes parados ("Quem sumiu?") diz quantos ficaram de fora ("…e mais N") e traz o botão "Abrir Pacientes"; a busca dos atendimentos passa a vir do mais recente para o mais antigo (se um dia passar do limite de linhas, perde só os mais antigos).
- Respira aprendeu: "Quanto ganhei/ganhamos essa semana?", "Quanto a clínica faturou ontem?", "Quanto arrecadamos hoje" (recebido do período); "Pacientes sem retorno", "Alunos que não voltaram" (pacientes parados). 374 frases dos testes e exemplos conferidas antes/depois (com e sem profissionais/serviços): nenhuma mudou; testes novos em src/test/respira.test.ts.
