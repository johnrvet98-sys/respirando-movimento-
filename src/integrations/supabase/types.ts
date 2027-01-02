// Gerado a partir do banco Supabase "Respirando Movimento" (supabase gen types).
// Para regenerar: npx supabase gen types typescript --project-id rhjdxiireqesqqczukjp > src/integrations/supabase/types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ForeignKey<
  TableName extends string,
  Column extends string,
  ReferencedTable extends string,
  IsOneToOne extends boolean = false,
  Name extends string = `${TableName}_${Column}_fkey`,
> = {
  foreignKeyName: Name;
  columns: [Column];
  isOneToOne: IsOneToOne;
  referencedRelation: ReferencedTable;
  referencedColumns: ["id"];
};

type Table<R, I, Relationships = [], U = Partial<I>> = { Row: R; Insert: I; Update: U; Relationships: Relationships };

export type AgendamentoStatus = "solicitado" | "agendado" | "confirmado" | "compareceu" | "faltou" | "cancelado";
export type AppRole = "admin" | "profissional" | "recepcao" | "contabilidade";

export type AgendamentoRow = {
  created_at: string; created_by: string | null; fim: string; id: string; inicio: string;
  observacoes: string | null; paciente_id: string; profissional_id: string; servico_id: string | null;
  status: AgendamentoStatus; updated_at: string; serie_id: string | null;
};
export type AvaliacaoLinkRow = {
  avaliacao_id: string | null; created_at: string; created_by: string | null; expira_em: string; id: string;
  lead_id: string | null; modelo_id: string; nome_destinatario: string | null; paciente_id: string | null;
  token: string; usado_em: string | null;
};
export type AvaliacaoModeloRow = {
  ativo: boolean; categoria: string; created_at: string; created_by: string | null; descricao: string | null;
  estrutura: Json; id: string; nome: string; permite_link_publico: boolean; updated_at: string;
};
export type AvaliacaoRow = {
  created_at: string; created_by: string | null; data: string; id: string; modelo_id: string | null;
  modelo_nome: string; modelo_snapshot: Json; origem: string; paciente_id: string; profissional_id: string | null;
  respostas: Json; status: string; updated_at: string; revisada_em: string | null; revisada_por: string | null;
};
export type ClinicSettingsRow = {
  boas_vindas_template_name: string | null; boas_vindas_texto: string; crm_criar_lead_automatico: boolean;
  endereco: string | null; id: number; lembrete_ativo: boolean; lembrete_horas_antes: number;
  lembrete_template_name: string | null; lembrete_texto: string; nome: string; subtitulo: string;
  telefone: string | null; updated_at: string; whatsapp_envio_ativo: boolean; whatsapp_modo_teste: boolean;
  whatsapp_numero_teste: string | null; whatsapp_provider: string; whatsapp_template_language: string;
  cidade: string | null; cnpj: string | null; agendamento_online_ativo: boolean; agendamento_antecedencia_horas: number;
  agendamento_dias_max: number;
};
export type CrmEtapaRow = {
  cor: string; created_at: string; id: string; nome: string; ordem: number; tipo: string;
  chave: string | null; descricao: string | null; acao_padrao: string | null; acao_prazo_horas: number; dias_alerta: number | null;
};
export type CrmMotivoPerdaRow = { id: string; nome: string; ordem: number; ativo: boolean };
export type CrmMensagemProntaRow = { id: string; etapa_chave: string | null; titulo: string; texto: string; ordem: number; ativo: boolean };
export type LeadAtividadeRow = {
  created_at: string; created_by: string | null; descricao: string; id: string; lead_id: string; tipo: string;
};
export type LeadRow = {
  created_at: string; email: string | null; etapa_id: string; id: string; interesse: string | null;
  motivo_perda: string | null; nao_lidas: number; nome: string; observacoes: string | null; origem: string;
  paciente_id: string | null; responsavel_id: string | null; telefone: string | null; telefone_e164: string | null;
  ultima_interacao_at: string; updated_at: string; valor_estimado: number | null;
  etapa_desde: string; etapa_max_ordem: number; proxima_acao: string | null; proxima_acao_em: string | null;
  aguardando_desde: string | null; primeira_mensagem_em: string | null; primeira_resposta_em: string | null;
  tentativas_sem_resposta: number; fechado_em: string | null;
};
export type MessageLogRow = {
  attempt: number; created_at: string; detail: string | null; id: string; message_id: string | null;
  provider: string | null; status: string;
};
export type MessageQueueRow = {
  agendamento_id: string | null; attempts: number; corpo_preview: string | null; created_at: string; id: string;
  idempotency_key: string; last_error: string | null; lead_id: string | null; paciente_id: string | null;
  provider: string | null; provider_message_id: string | null; scheduled_for: string; sent_at: string | null;
  status: string; telefone_e164: string | null; tipo: string; updated_at: string;
};
export type PacienteRow = {
  ativo: boolean; apelido: string | null; consentimento_whatsapp_at: string | null; contato_emergencia: string | null; cpf: string | null;
  created_at: string; created_by: string | null; data_nascimento: string | null; email: string | null;
  endereco: string | null; id: string; nome: string; observacoes: string | null; origem: string | null;
  profissao: string | null; profissional_responsavel_id: string | null; sexo: string | null; telefone: string | null;
  telefone_e164: string | null; updated_at: string;
};
export type ProfileRow = { created_at: string; email: string | null; id: string; nome: string };
export type ProfissionalRow = {
  ativo: boolean; cor: string; created_at: string; email: string | null; especialidade: string | null; id: string;
  nome: string; registro: string | null; telefone: string | null; updated_at: string; user_id: string | null;
  cpf: string | null; endereco: string | null; foto_path: string | null; assinatura_path: string | null;
  rg: string | null; registro_uf: string | null; cep: string | null; numero: string | null; complemento: string | null;
  bairro: string | null; cidade: string | null; uf: string | null;
};
export type SolicitacaoAcessoRow = {
  id: string; user_id: string; nome: string; email: string | null; cpf: string | null; telefone: string | null;
  registro: string | null; registro_uf: string | null; especialidade: string | null;
  status: "pendente" | "aprovado" | "recusado"; motivo_recusa: string | null; nivel: AppRole | null;
  profissional_id: string | null; revisado_por: string | null; revisado_em: string | null; created_at: string;
};
export type ProfissionalHorarioRow = { dia_semana: number; fim: string; id: string; inicio: string; profissional_id: string };
export type ServicoRow = {
  ativo: boolean; cor: string; created_at: string; duracao_min: number; id: string; nome: string; valor: number | null;
  descricao: string | null; agendamento_online: boolean;
};
export type UserRoleRow = { id: string; role: AppRole; user_id: string };
export type WhatsappMensagemRow = {
  corpo: string | null; created_at: string; direcao: string; enviado_por: string | null; erro: string | null;
  id: string; lead_id: string | null; paciente_id: string | null; status: string; telefone_e164: string;
  tipo: string; wa_message_id: string | null; origem: "sistema" | "celular" | "automatica";
};
export type CrmContatoIgnoradoRow = { telefone_e164: string; nome: string | null; motivo: string | null; created_by: string | null; created_at: string };

type Auditoria = { created_at: string; updated_at: string; updated_by: string | null };
export type ExameFisicoRow = Auditoria & {
  id: string; paciente_id: string; profissional_id: string | null; pressao_arterial: string | null;
  freq_cardiaca: number | null; freq_respiratoria: number | null; temperatura: number | null; peso: number | null;
  altura: number | null; dor_eva: number | null; dor_obs: string | null; fez_cirurgia: boolean | null; cirurgias: string | null;
  usa_medicamentos: boolean | null; medicamentos: string | null; tem_exames: boolean | null; exames: string | null;
  apresentacao: string | null; inspecao_palpacao: string | null; marcha: string | null; adm: string | null; forca: string | null;
  testes_especiais: string | null; semiologia: string | null; observacoes: string | null;
};
export type DiagnosticoRow = Auditoria & {
  id: string; paciente_id: string; profissional_id: string | null; queixa_principal: string | null;
  diagnostico_clinico: string | null; cid: string | null; diagnostico_fisio: string | null;
};
export type PlanoRow = Auditoria & {
  id: string; paciente_id: string; profissional_id: string | null; objetivos: string | null; recursos: string | null;
  conduta: string | null; frequencia: string | null; sessoes_previstas: number | null;
};
export type EvolucaoRow = Auditoria & {
  id: string; paciente_id: string; profissional_id: string | null; agendamento_id: string | null; data: string;
  conduta: string; dor_eva: number | null; deleted_at: string | null; deleted_by: string | null; created_by: string | null;
};
export type AssinaturaPacienteRow = {
  id: string; paciente_id: string; registro_id: string; tipo: "documentos" | "evolucoes" | "avaliacoes";
  versao: string; nome: string; papel: "paciente" | "responsavel"; tracos: Json; retrato: Json;
  registrado_por: string; created_at: string;
};
export type DocumentoRow = Auditoria & {
  id: string; paciente_id: string; profissional_id: string | null; tipo: string; titulo: string; conteudo: string;
  data: string; deleted_at: string | null; deleted_by: string | null; created_by: string | null;
};
export type PacienteArquivoRow = {
  id: string; paciente_id: string; evolucao_id: string | null; categoria: string; nome: string; path: string;
  mime: string | null; tamanho: number | null; created_by: string | null; created_at: string;
};
export type ProntuarioVersaoRow = {
  id: string; tabela: string; registro_id: string; paciente_id: string | null; acao: string; dados: Json;
  alterado_por: string | null; created_at: string;
};
export type RecebimentoRow = {
  id: string; data: string; paciente_id: string | null; profissional_id: string | null; agendamento_id: string | null;
  descricao: string | null; valor: number; forma: string; parcelas: number; comprovante_path: string | null;
  comprovante_nome: string | null; nota_fiscal_emitida: boolean; observacoes: string | null; created_by: string | null;
  created_at: string; updated_at: string;
};
export type DespesaRow = {
  id: string; descricao: string; fornecedor: string | null; categoria: string; valor: number; vencimento: string;
  pago: boolean; pago_em: string | null; anexo_path: string | null; anexo_nome: string | null; observacoes: string | null;
  created_by: string | null; created_at: string; updated_at: string;
};
export type PlanoPagamentoRow = {
  id: string; paciente_id: string; modalidade: string; valor: number | null; dia_semana: number | null; dia_mes: number | null;
  sessoes_pacote: number | null; proximo_vencimento: string | null; ativo: boolean; observacoes: string | null;
  updated_by: string | null; created_at: string; updated_at: string;
};

type Ins<R, Required extends keyof R> = Pick<R, Required> & Partial<Omit<R, Required>>;

export type AssistenteBibliotecaRow = {
  id: string;
  categoria: string;
  regiao: string;
  titulo: string;
  conteudo: Json;
  referencia: string;
  estado: "rascunho" | "validado" | "revogado";
  versao_edicao: number;
  versao_anterior_id: string | null;
  revisado_por: string | null;
  revisado_em: string | null;
  parecer_revisao: string | null;
  registro_revisor: string | null;
  revogado_por: string | null;
  revogado_em: string | null;
  motivo_revogacao: string | null;
  created_by: string;
  created_at: string;
};
export type AssistenteRegistroRow = { id: string; paciente_id: string; categoria: string; titulo: string; dados: Json; created_by: string; created_at: string };

type PortalExerciciosAcesso = {
  plano_id: string; paciente_id: string; token_hash: string; liberado_por: string;
  expira_em: string; revogado_em: string | null;
};
type PortalExerciciosRelato = {
  plano_id: string; id: string; paciente_id: string; plano_titulo: string;
  concluidos: string[]; total: number; dificuldade: string; created_at: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      portal_exercicios_acessos: Table<PortalExerciciosAcesso, Ins<PortalExerciciosAcesso, Exclude<keyof PortalExerciciosAcesso, "revogado_em">>, [
        ForeignKey<"portal_exercicios_acessos", "plano_id", "assistente_registros", true>,
        ForeignKey<"portal_exercicios_acessos", "paciente_id", "pacientes">,
      ]>;
      portal_exercicios_relatos: Table<PortalExerciciosRelato, Ins<PortalExerciciosRelato, Exclude<keyof PortalExerciciosRelato, "created_at">>, [
        ForeignKey<"portal_exercicios_relatos", "plano_id", "portal_exercicios_acessos">,
        ForeignKey<"portal_exercicios_relatos", "paciente_id", "pacientes">,
      ]>;
      assistente_biblioteca: Table<AssistenteBibliotecaRow, Ins<AssistenteBibliotecaRow, "categoria" | "regiao" | "titulo">, [
        ForeignKey<"assistente_biblioteca", "versao_anterior_id", "assistente_biblioteca">,
      ]>;
      assistente_registros: Table<AssistenteRegistroRow, Ins<AssistenteRegistroRow, "paciente_id" | "categoria" | "titulo" | "dados">, [
        ForeignKey<"assistente_registros", "paciente_id", "pacientes">,
      ]>;
      agendamentos: Table<AgendamentoRow, Ins<AgendamentoRow, "fim" | "inicio" | "paciente_id" | "profissional_id">, [
        ForeignKey<"agendamentos", "paciente_id", "pacientes">,
        ForeignKey<"agendamentos", "profissional_id", "profissionais">,
        ForeignKey<"agendamentos", "servico_id", "servicos">,
      ]>;
      avaliacao_links: Table<AvaliacaoLinkRow, Ins<AvaliacaoLinkRow, "modelo_id">, [
        ForeignKey<"avaliacao_links", "modelo_id", "avaliacao_modelos">,
        ForeignKey<"avaliacao_links", "paciente_id", "pacientes">,
        ForeignKey<"avaliacao_links", "avaliacao_id", "avaliacoes">,
        ForeignKey<"avaliacao_links", "lead_id", "leads", false, "avaliacao_links_lead_fk">,
      ]>;
      avaliacao_modelos: Table<AvaliacaoModeloRow, Ins<AvaliacaoModeloRow, "nome">>;
      avaliacoes: Table<AvaliacaoRow, Ins<AvaliacaoRow, "modelo_nome" | "modelo_snapshot" | "paciente_id">, [
        ForeignKey<"avaliacoes", "paciente_id", "pacientes">,
        ForeignKey<"avaliacoes", "modelo_id", "avaliacao_modelos">,
        ForeignKey<"avaliacoes", "profissional_id", "profissionais">,
      ]>;
      clinic_settings: Table<ClinicSettingsRow, Partial<ClinicSettingsRow>>;
      crm_etapas: Table<CrmEtapaRow, Ins<CrmEtapaRow, "nome">>;
      crm_motivos_perda: Table<CrmMotivoPerdaRow, Ins<CrmMotivoPerdaRow, "nome">>;
      crm_contatos_ignorados: Table<CrmContatoIgnoradoRow, Ins<CrmContatoIgnoradoRow, "telefone_e164">>;
      solicitacoes_acesso: Table<SolicitacaoAcessoRow, Ins<SolicitacaoAcessoRow, "user_id" | "nome">, [
        ForeignKey<"solicitacoes_acesso", "profissional_id", "profissionais">,
      ]>;
      crm_mensagens_prontas: Table<CrmMensagemProntaRow, Ins<CrmMensagemProntaRow, "titulo" | "texto">>;
      lead_atividades: Table<LeadAtividadeRow, Ins<LeadAtividadeRow, "descricao" | "lead_id" | "tipo">, [
        ForeignKey<"lead_atividades", "lead_id", "leads">,
      ]>;
      leads: Table<LeadRow, Ins<LeadRow, "etapa_id" | "nome">, [
        ForeignKey<"leads", "etapa_id", "crm_etapas">,
        ForeignKey<"leads", "paciente_id", "pacientes">,
      ]>;
      message_logs: Table<MessageLogRow, Ins<MessageLogRow, "status">, [
        ForeignKey<"message_logs", "message_id", "message_queue">,
      ]>;
      message_queue: Table<MessageQueueRow, Ins<MessageQueueRow, "idempotency_key" | "scheduled_for" | "tipo">, [
        ForeignKey<"message_queue", "agendamento_id", "agendamentos">,
        ForeignKey<"message_queue", "paciente_id", "pacientes">,
        ForeignKey<"message_queue", "lead_id", "leads">,
      ]>;
      pacientes: Table<PacienteRow, Ins<PacienteRow, "nome">, [
        ForeignKey<"pacientes", "profissional_responsavel_id", "profissionais">,
      ]>;
      profiles: Table<ProfileRow, Ins<ProfileRow, "id">>;
      profissionais: Table<ProfissionalRow, Ins<ProfissionalRow, "nome">>;
      profissional_horarios: Table<ProfissionalHorarioRow, Ins<ProfissionalHorarioRow, "dia_semana" | "fim" | "inicio" | "profissional_id">, [
        ForeignKey<"profissional_horarios", "profissional_id", "profissionais">,
      ]>;
      servicos: Table<ServicoRow, Ins<ServicoRow, "nome">>;
      user_roles: Table<UserRoleRow, Ins<UserRoleRow, "role" | "user_id">>;
      whatsapp_mensagens: Table<WhatsappMensagemRow, Ins<WhatsappMensagemRow, "direcao" | "telefone_e164">, [
        ForeignKey<"whatsapp_mensagens", "lead_id", "leads">,
        ForeignKey<"whatsapp_mensagens", "paciente_id", "pacientes">,
      ]>;
      prontuario_exame_fisico: Table<ExameFisicoRow, Ins<ExameFisicoRow, "paciente_id">, [
        ForeignKey<"prontuario_exame_fisico", "paciente_id", "pacientes", true>,
        ForeignKey<"prontuario_exame_fisico", "profissional_id", "profissionais">,
      ]>;
      prontuario_diagnostico: Table<DiagnosticoRow, Ins<DiagnosticoRow, "paciente_id">, [
        ForeignKey<"prontuario_diagnostico", "paciente_id", "pacientes", true>,
        ForeignKey<"prontuario_diagnostico", "profissional_id", "profissionais">,
      ]>;
      prontuario_plano: Table<PlanoRow, Ins<PlanoRow, "paciente_id">, [
        ForeignKey<"prontuario_plano", "paciente_id", "pacientes", true>,
        ForeignKey<"prontuario_plano", "profissional_id", "profissionais">,
      ]>;
      evolucoes: Table<EvolucaoRow, Ins<EvolucaoRow, "paciente_id" | "conduta">, [
        ForeignKey<"evolucoes", "paciente_id", "pacientes">,
        ForeignKey<"evolucoes", "profissional_id", "profissionais">,
        ForeignKey<"evolucoes", "agendamento_id", "agendamentos">,
      ]>;
      assinaturas_paciente: Table<AssinaturaPacienteRow, never, [
        ForeignKey<"assinaturas_paciente", "paciente_id", "pacientes">,
      ], never>;
      documentos: Table<DocumentoRow, Ins<DocumentoRow, "paciente_id" | "tipo" | "titulo">, [
        ForeignKey<"documentos", "paciente_id", "pacientes">,
        ForeignKey<"documentos", "profissional_id", "profissionais">,
      ]>;
      paciente_arquivos: Table<PacienteArquivoRow, Ins<PacienteArquivoRow, "paciente_id" | "nome" | "path">, [
        ForeignKey<"paciente_arquivos", "paciente_id", "pacientes">,
        ForeignKey<"paciente_arquivos", "evolucao_id", "evolucoes">,
      ]>;
      prontuario_versoes: Table<ProntuarioVersaoRow, Ins<ProntuarioVersaoRow, "tabela" | "registro_id" | "acao" | "dados">>;
      fin_recebimentos: Table<RecebimentoRow, Ins<RecebimentoRow, "valor" | "forma">, [
        ForeignKey<"fin_recebimentos", "paciente_id", "pacientes">,
        ForeignKey<"fin_recebimentos", "profissional_id", "profissionais">,
        ForeignKey<"fin_recebimentos", "agendamento_id", "agendamentos">,
      ]>;
      fin_despesas: Table<DespesaRow, Ins<DespesaRow, "descricao" | "valor" | "vencimento">>;
      app_secrets: Table<{ chave: string; valor: string; updated_at: string }, { chave: string; valor: string; updated_at?: string }>;
      paciente_planos_pagamento: Table<PlanoPagamentoRow, Ins<PlanoPagamentoRow, "paciente_id" | "modalidade">, [
        ForeignKey<"paciente_planos_pagamento", "paciente_id", "pacientes", true>,
      ]>;
    };
    Views: { [_ in never]: never };
    Functions: {
      registrar_ficha_publica: {
        Args: { _token: string; _modelo: string; _estrutura_original: Json; _modelo_snapshot: Json; _respostas: Json };
        Returns: string;
      };
      portal_exercicios_registrar_relato: {
        Args: {
          _hash: string; _plano: string; _envio: string; _titulo: string;
          _total: number; _concluidos: string[]; _dificuldade: string;
        };
        Returns: boolean;
      };
      registrar_assinatura_paciente: {
        Args: {
          _tipo: AssinaturaPacienteRow["tipo"]; _registro_id: string; _paciente_id: string; _versao: string;
          _nome: string; _papel: AssinaturaPacienteRow["papel"]; _tracos: Json; _confirmado: boolean;
        };
        Returns: string;
      };
      aprovar_ficha_clinica: { Args: { _id: string; _parecer: string; _versao: number }; Returns: string };
      revogar_ficha_clinica: { Args: { _id: string; _motivo: string; _versao: number }; Returns: string };
      criar_versao_ficha_clinica: { Args: { _id: string }; Returns: string };
      claim_due_messages: { Args: { _limit?: number }; Returns: MessageQueueRow[] };
      converter_lead_em_paciente: { Args: { _lead_id: string }; Returns: string };
      aprovar_solicitacao_acesso: { Args: { _id: string; _nivel: AppRole; _profissional_id?: string | null; _criar_profissional?: boolean }; Returns: string | null };
      recusar_solicitacao_acesso: { Args: { _id: string; _motivo?: string | null }; Returns: undefined };
      ignorar_contato_crm: { Args: { _lead_id: string; _motivo?: string | null }; Returns: undefined };
      is_financeiro: { Args: { _user_id: string }; Returns: boolean };
      pacientes_contabilidade: { Args: Record<string, never>; Returns: { id: string; nome: string; cpf: string | null; email: string | null; endereco: string | null }[] };
      reenviar_solicitacao_acesso: { Args: Record<string, never>; Returns: undefined };
      has_role: { Args: { _role: AppRole; _user_id: string }; Returns: boolean };
      is_staff: { Args: { _user_id: string }; Returns: boolean };
      is_clinico: { Args: { _user_id: string }; Returns: boolean };
      registrar_whatsapp_recebido: {
        Args: { _corpo: string; _nome: string; _telefone_e164: string; _tipo: string; _wa_message_id: string };
        Returns: Json;
      };
      registrar_whatsapp_enviado_celular: {
        Args: { _corpo: string; _telefone_e164: string; _wa_message_id: string };
        Returns: Json;
      };
    };
    Enums: { agendamento_status: AgendamentoStatus; app_role: AppRole };
    CompositeTypes: { [_ in never]: never };
  };
};
