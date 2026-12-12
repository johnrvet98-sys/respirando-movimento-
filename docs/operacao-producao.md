# Operação em produção

A interface do Respirando Movimento usa o Worker `sistema` na Cloudflare. O Supabase mantém os dados e a autenticação. O gateway de WhatsApp tem publicação própria no Railway. A versão da interface pode ser conferida no [app](https://sistema.respirandomovimento.workers.dev/login) e no [histórico de publicações](https://github.com/johnrvet98-sys/respirando-movimento-/actions/workflows/deploy-cloudflare.yml).

## Publicar a interface

1. Confira o workflow **CI** no pull request. Ele instala a partir do lockfile, roda os testes e compila o app.
2. Se a entrega incluir migração, compare o histórico do projeto Supabase com `supabase/migrations/` e confirme que a nova migração funciona com a versão anterior da interface enquanto a publicação ocorre. Aplique somente a migração pendente. As migrações clínicas iniciais foram aplicadas juntas e seus efeitos precisam ser conferidos antes de qualquer ajuste no histórico.
3. O merge na `main` dispara **Publicar na Cloudflare**. O mesmo workflow pode ser acionado em **Actions** pela opção **Run workflow** para publicar o estado da branch selecionada.
4. Na execução, confira o commit, o sucesso da etapa **Publicar**, a URL e o ID de versão do Worker. A etapa de publicação pode ser pulada se faltar a configuração da conta Cloudflare. Registre a implantação que efetivamente atende o tráfego e sua antecessora no painel **Deployments** do Worker.
5. Abra o app, confira o login e valide a interface com uma conta clínica autorizada. Use registros fictícios em ambiente de teste para gravação de formulários e envio de mensagens. O teste público de login confirma a entrega da interface. A verificação dos prontuários exige um usuário autorizado.

O workflow lê `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_SERVICE_ROLE_KEY` e `CRON_SECRET` dos segredos do GitHub Actions. Para integração oficial Meta, usa `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `META_APP_SECRET` e `WHATSAPP_VERIFY_TOKEN` quando configurados. A URL e a chave pública do Supabase são usadas na compilação e no Worker. Chaves de serviço e segredos ficam no servidor. Consulte a configuração no [workflow](../.github/workflows/deploy-cloudflare.yml).

## Reverter a interface

1. Confira o estado de incidentes e execuções pendentes. Aguarde uma execução em curso ou interrompa a publicação que voltaria a promover a versão problemática.
2. No Worker `sistema`, abra **Deployments** e selecione a versão funcional registrada na implantação anterior. Confira a compatibilidade com o banco atual e as configurações que a versão usava.
3. Reimplante essa versão pelo painel Cloudflare. Abra o app, verifique a versão servida e refaça os testes da funcionalidade afetada.
4. Abra a correção ou um revert do commit na `main`. O workflow voltará a publicar a branch quando ela mudar. Registre o incidente, os IDs das versões e os resultados dos testes.

A reversão do Worker atua sobre a interface. Se o Worker voltar a uma versão anterior ao versionamento clínico, a aprovação antiga retorna um aviso para recarregar. A consulta e os registros históricos continuam acessíveis. Use uma correção compatível com a migração para retomar a aprovação versionada. Mudanças no banco e no gateway seguem os respectivos procedimentos de recuperação. [Reversão de Cloudflare Workers](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)

## Backups e recuperação

A organização do Supabase usa o plano Free, conforme conferência de 12 de dezembro de 2026. A restauração gerenciada para um projeto novo exige plano pago e backups físicos habilitados. Para o plano atual, a documentação do Supabase orienta exportações lógicas regulares com a CLI e cópias externas protegidas. A exportação do banco requer uma conexão PostgreSQL autorizada. O destino deve ter acesso restrito, com armazenamento separado dos objetos privados. [Backups do Supabase](https://supabase.com/docs/guides/platform/backups) · [Restaurar em um novo projeto](https://supabase.com/docs/guides/platform/clone-project)

- No painel do Supabase, confira a retenção, a data do último backup recuperável e se o plano oferece recuperação para um ponto no tempo. Registre a data da conferência.
- Inventarie os buckets privados e as cópias dos seus objetos. Os backups do Postgres abrangem o banco. Os arquivos do Storage exigem cópia e recuperação próprias.
- Em um ambiente separado, restaure uma cópia autorizada e confira schema, migrações, políticas RLS, permissões e vínculos com arquivos. Use o mínimo de dados sensíveis necessário para o ensaio.
- Registre o tempo de recuperação, o ponto recuperado, quem executou o teste e quais verificações passaram. Uma restauração em produção exige autorização específica e planejamento da perda de dados posteriores ao ponto de recuperação.

### Ensaio com dados sintéticos

Em 12 de dezembro de 2026, foram reaplicadas as 16 migrações em PostgreSQL local. O ensaio gerou um backup compactado de 5,5 MB e o restaurou em uma instância separada. A comparação confirmou os dados de nove tabelas, incluindo prontuário, histórico, assinaturas, biblioteca e metadados de arquivo. Um objeto sintético foi recuperado separadamente e conferido por SHA-256. No banco restaurado, as assinaturas continuaram visíveis ao perfil clínico e bloqueadas para recepção e acesso anônimo.

O tempo local de 0,5 s mede apenas os dados sintéticos. A retenção, o ponto recuperável e o tempo de restauração do backup gerenciado do projeto exigem conferência no painel do Supabase e autorização para restaurar em um destino isolado.

Consulte o procedimento aplicável ao plano e ao projeto no [manual de backups do Supabase](https://supabase.com/docs/guides/platform/backups).

## Homologação por perfil

| Perfil | Resultado a conferir |
|---|---|
| Sem sessão | Redirecionamento para login nas rotas da equipe e ausência de dados clínicos. |
| Recepção | Acesso às rotinas administrativas permitidas e bloqueio do Assistente Clínico e do prontuário clínico. |
| Contabilidade | Acesso ao financeiro conforme o papel e bloqueio dos módulos clínicos. |
| Profissional | Biblioteca, mapa corporal, registros de paciente, prescrição, medidas e exportação conforme as permissões existentes. A aprovação editorial depende de profissional ativo com registro e parecer. |
| Administrador | Administração e operação clínica conforme as permissões existentes. A aprovação editorial segue os mesmos requisitos de habilitação e parecer. |

Em testes autenticados, confirme a persistência após recarregar, o histórico e a identificação do profissional. Exercite valores zero e limites nas medidas, rascunho e aprovação na biblioteca, PDF sem identificadores técnicos e WhatsApp com número de teste e consentimento. Faça a checagem em computador e celular. Registre versão, perfil e resultado de cada teste.

O ensaio com as migrações verificou também o usuário autenticado sem papel e profissionais sem registro ou inativos. Recepção manteve acesso às fichas de avaliação e ficou sem acesso ao prontuário, às assinaturas e ao Assistente Clínico. Contabilidade consultou somente a projeção cadastral autorizada e os dados financeiros. A aprovação editorial exigiu papel clínico, profissional ativo e registro preenchido. Essa matriz foi executada com identidades fictícias.

Em 12 de dezembro de 2026, uma consulta transacional somente leitura ao banco de produção confirmou papel e acesso clínico para uma conta de administração e uma conta profissional. Também confirmou que o acesso anônimo não tem permissão de leitura dos registros do Assistente nem das assinaturas. O banco ainda não tinha contas com os papéis recepção e contabilidade. A consulta verifica a autorização no banco e a matriz com identidades fictícias cobre os perfis adicionais. O teste de login autenticado usa uma sessão de teste no aplicativo.

### Assinatura manuscrita no atendimento

Em **Documentos** ou **Evoluções**, abra a assinatura do registro salvo. Em **Fichas**, finalize a avaliação antes de abrir as assinaturas. Confira com o paciente ou responsável a versão mostrada, escolha quem assina e solicite que a própria pessoa faça o traço e confirme o registro.

A assinatura fica vinculada à versão conferida. Depois de uma edição, a assinatura anterior continua no histórico e a versão atual requer nova assinatura. A captura registra uma assinatura manuscrita no atendimento. Ela não emite certificado digital.

Na homologação, registre um traço fictício em cada um dos três fluxos. Verifique que ele aparece somente na versão correspondente, que o registro anterior permanece após edição e que os perfis sem acesso clínico e a ficha pública não exibem a assinatura.
