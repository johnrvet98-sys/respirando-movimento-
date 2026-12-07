// Gerado a partir do banco Supabase "Respirando Movimento" (supabase gen types).
// Para regenerar: npx supabase gen types typescript --project-id rhjdxiireqesqqczukjp > src/integrations/supabase/types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Rel = { foreignKeyName: string; columns: string[]; isOneToOne: boolean; referencedRelation: string; referencedColumns: string[] };

type Table<R, I, U = Partial<I>> = { Row: R; Insert: I; Update: U; Relationships: Rel[] };

export type AgendamentoStatus = "agendado" | "confirmado" | "compareceu" | "faltou" | "cancelado";
export type AppRole = "admin" | "profissional" | "recepcao";

export type AgendamentoRow = {
  created_at: string; created_by: string | null; fim: string; id: string; inicio: string;
  observacoes: string | null; paciente_id: string; profissional_id: string; servico_id: string | null;
  status: AgendamentoStatus; updated_at: string;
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
  respostas: Json; status: string; updated_at: string;
};
export type ClinicSettingsRow = {
  boas_vindas_template_name: string | null; boas_vindas_texto: string; crm_criar_lead_automatico: boolean;
  endereco: string | null; id: number; lembrete_ativo: boolean; lembrete_horas_antes: number;
  lembrete_template_name: string | null; lembrete_texto: string; nome: string; subtitulo: string;
  telefone: string | null; updated_at: string; whatsapp_envio_ativo: boolean; whatsapp_modo_teste: boolean;
  whatsapp_numero_teste: string | null; whatsapp_provider: string; whatsapp_template_language: string;
};
export type CrmEtapaRow = { cor: string; created_at: string; id: string; nome: string; ordem: number; tipo: string };
export type LeadAtividadeRow = {
  created_at: string; created_by: string | null; descricao: string; id: string; lead_id: string; tipo: string;
};
export type LeadRow = {
  created_at: string; email: string | null; etapa_id: string; id: string; interesse: string | null;
  motivo_perda: string | null; nao_lidas: number; nome: string; observacoes: string | null; origem: string;
  paciente_id: string | null; responsavel_id: string | null; telefone: string | null; telefone_e164: string | null;
  ultima_interacao_at: string; updated_at: string; valor_estimado: number | null;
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
  ativo: boolean; consentimento_whatsapp_at: string | null; contato_emergencia: string | null; cpf: string | null;
  created_at: string; created_by: string | null; data_nascimento: string | null; email: string | null;
  endereco: string | null; id: string; nome: string; observacoes: string | null; origem: string | null;
  profissao: string | null; profissional_responsavel_id: string | null; sexo: string | null; telefone: string | null;
  telefone_e164: string | null; updated_at: string;
};
export type ProfileRow = { created_at: string; email: string | null; id: string; nome: string };
export type ProfissionalRow = {
  ativo: boolean; cor: string; created_at: string; email: string | null; especialidade: string | null; id: string;
  nome: string; registro: string | null; telefone: string | null; updated_at: string; user_id: string | null;
};
export type ProfissionalHorarioRow = { dia_semana: number; fim: string; id: string; inicio: string; profissional_id: string };
export type ServicoRow = {
  ativo: boolean; cor: string; created_at: string; duracao_min: number; id: string; nome: string; valor: number | null;
};
export type UserRoleRow = { id: string; role: AppRole; user_id: string };
export type WhatsappMensagemRow = {
  corpo: string | null; created_at: string; direcao: string; enviado_por: string | null; erro: string | null;
  id: string; lead_id: string | null; paciente_id: string | null; status: string; telefone_e164: string;
  tipo: string; wa_message_id: string | null;
};

type Ins<R, Required extends keyof R> = Pick<R, Required> & Partial<Omit<R, Required>>;

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      agendamentos: Table<AgendamentoRow, Ins<AgendamentoRow, "fim" | "inicio" | "paciente_id" | "profissional_id">>;
      avaliacao_links: Table<AvaliacaoLinkRow, Ins<AvaliacaoLinkRow, "modelo_id">>;
      avaliacao_modelos: Table<AvaliacaoModeloRow, Ins<AvaliacaoModeloRow, "nome">>;
      avaliacoes: Table<AvaliacaoRow, Ins<AvaliacaoRow, "modelo_nome" | "modelo_snapshot" | "paciente_id">>;
      clinic_settings: Table<ClinicSettingsRow, Partial<ClinicSettingsRow>>;
      crm_etapas: Table<CrmEtapaRow, Ins<CrmEtapaRow, "nome">>;
      lead_atividades: Table<LeadAtividadeRow, Ins<LeadAtividadeRow, "descricao" | "lead_id" | "tipo">>;
      leads: Table<LeadRow, Ins<LeadRow, "etapa_id" | "nome">>;
      message_logs: Table<MessageLogRow, Ins<MessageLogRow, "status">>;
      message_queue: Table<MessageQueueRow, Ins<MessageQueueRow, "idempotency_key" | "scheduled_for" | "tipo">>;
      pacientes: Table<PacienteRow, Ins<PacienteRow, "nome">>;
      profiles: Table<ProfileRow, Ins<ProfileRow, "id">>;
      profissionais: Table<ProfissionalRow, Ins<ProfissionalRow, "nome">>;
      profissional_horarios: Table<ProfissionalHorarioRow, Ins<ProfissionalHorarioRow, "dia_semana" | "fim" | "inicio" | "profissional_id">>;
      servicos: Table<ServicoRow, Ins<ServicoRow, "nome">>;
      user_roles: Table<UserRoleRow, Ins<UserRoleRow, "role" | "user_id">>;
      whatsapp_mensagens: Table<WhatsappMensagemRow, Ins<WhatsappMensagemRow, "direcao" | "telefone_e164">>;
    };
    Views: { [_ in never]: never };
    Functions: {
      claim_due_messages: { Args: { _limit?: number }; Returns: MessageQueueRow[] };
      converter_lead_em_paciente: { Args: { _lead_id: string }; Returns: string };
      has_role: { Args: { _role: AppRole; _user_id: string }; Returns: boolean };
      is_staff: { Args: { _user_id: string }; Returns: boolean };
      registrar_whatsapp_recebido: {
        Args: { _corpo: string; _nome: string; _telefone_e164: string; _tipo: string; _wa_message_id: string };
        Returns: Json;
      };
    };
    Enums: { agendamento_status: AgendamentoStatus; app_role: AppRole };
    CompositeTypes: { [_ in never]: never };
  };
};
