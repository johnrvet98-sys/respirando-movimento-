import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, PenLine, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { DocumentoRow, PacienteRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDate, fmtDateTime, todayISO } from "@/lib/format";
import { esc, imprimir, localEData, paragrafos } from "@/lib/print";
import { assinaturaDe } from "@/lib/profissional";
import { Card, Empty, Field, Modal, NativeSelect, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AssinaturasDoRegistro } from "@/components/prontuario/AssinaturasDoRegistro";
import { imagemAssinaturaPaciente } from "@/components/prontuario/CapturaAssinaturaPaciente";

export const TIPOS_DOCUMENTO = [
  "Atestado",
  "Declaração de comparecimento",
  "Solicitação de exames",
  "Parecer fisioterapêutico",
  "Relatório fisioterapêutico",
  "Encaminhamento",
  "Termo de consentimento",
  "Termo de uso de imagem",
  "Orientações domiciliares",
  "Recibo",
  "Outro",
] as const;

function modeloTexto(tipo: string, p: Pick<PacienteRow, "nome" | "cpf">, clinica: string): string {
  const cpf = p.cpf ? `, CPF ${p.cpf}` : "";
  switch (tipo) {
    case "Atestado":
      return `Atesto, para os devidos fins, que ${p.nome}${cpf}, esteve sob meus cuidados fisioterapêuticos nesta data, necessitando de afastamento de suas atividades por ___ dia(s).`;
    case "Declaração de comparecimento":
      return `Declaro, para os devidos fins, que ${p.nome}${cpf}, compareceu a atendimento fisioterapêutico na ${clinica} nesta data, no horário das ___ às ___.`;
    case "Solicitação de exames":
      return `Solicito, para ${p.nome}, a realização dos seguintes exames:\n\n- \n\nIndicação clínica: `;
    case "Encaminhamento":
      return `Encaminho ${p.nome}${cpf} para avaliação com ___________________.\n\nMotivo: `;
    case "Termo de consentimento":
      return `Eu, ${p.nome}${cpf}, declaro que fui informado(a) sobre os procedimentos fisioterapêuticos propostos, seus objetivos, benefícios e possíveis desconfortos, e autorizo a realização do tratamento na ${clinica}.`;
    case "Termo de uso de imagem":
      return `Eu, ${p.nome}${cpf}, autorizo a ${clinica} a utilizar minha imagem (fotos e vídeos) para fins de acompanhamento clínico e divulgação institucional, sem qualquer ônus, podendo revogar esta autorização a qualquer momento.`;
    case "Orientações domiciliares":
      return `Orientações para ${p.nome}:\n\n1. \n2. \n3. \n\nEm caso de dor ou desconforto, interrompa e entre em contato com a clínica.`;
    case "Recibo":
      return `Recebi de ${p.nome}${cpf} a importância de R$ ______ (________________________), referente a atendimento(s) de fisioterapia/Pilates.`;
    default:
      return "";
  }
}

type Form = { id?: string; tipo: string; titulo: string; data: string; profissional_id: string; conteudo: string };

export function Documentos({ paciente }: { paciente: PacienteRow }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const [f, setF] = useState<Form | null>(null);
  const [documentoParaAssinar, setDocumentoParaAssinar] = useState<DocumentoRow | null>(null);

  const docs = useQuery({
    queryKey: ["documentos", paciente.id],
    queryFn: () => unwrap(supabase.from("documentos").select("*").eq("paciente_id", paciente.id).is("deleted_at", null).order("data", { ascending: false })),
  });

  function novo(tipo: string) {
    setF({ tipo, titulo: tipo, data: todayISO(), profissional_id: me.profissional?.id ?? "", conteudo: modeloTexto(tipo, paciente, settings?.nome ?? "clínica") });
  }

  async function salvar() {
    if (!f) return;
    if (!f.titulo.trim()) return void toast.error("Dê um título");
    const row = { paciente_id: paciente.id, tipo: f.tipo, titulo: f.titulo.trim(), data: f.data, profissional_id: f.profissional_id || null, conteudo: f.conteudo };
    const { error } = f.id ? await supabase.from("documentos").update(row).eq("id", f.id) : await supabase.from("documentos").insert({ ...row, created_by: me.userId });
    if (error) return void toast.error(errMsg(error));
    toast.success("Documento salvo");
    void qc.invalidateQueries({ queryKey: ["documentos", paciente.id] });
    setF(null);
  }

  async function imprimirDoc(d: DocumentoRow) {
    if (!settings) return;
    const assinatura = await supabase
      .from("assinaturas_paciente")
      .select("nome,papel,tracos,created_at")
      .eq("tipo", "documentos")
      .eq("paciente_id", paciente.id)
      .eq("registro_id", d.id)
      .eq("versao", d.updated_at)
      .maybeSingle();
    if (assinatura.error) {
      toast.error("Não foi possível conferir a assinatura desta versão.");
      return;
    }
    const registro = assinatura.data;
    const imagem = imagemAssinaturaPaciente(registro?.tracos);
    if (registro && !imagem) {
      toast.error("Não foi possível exibir a assinatura desta versão.");
      return;
    }
    const assinaturaHtml = registro && imagem
      ? `<div class="assinatura"><img src="${esc(imagem)}" alt="Assinatura manuscrita no atendimento"><div class="linha"></div>${esc(registro.nome)}<br><small>${registro.papel === "responsavel" ? "Responsável legal" : "Paciente"} · ${esc(fmtDateTime(registro.created_at))}</small></div>`
      : "";
    const prof = profs.find((p) => p.id === d.profissional_id);
    imprimir({
      titulo: d.titulo,
      corpoHtml: paragrafos(d.conteudo) + assinaturaHtml,
      timbre: { clinica: settings.nome, subtitulo: settings.subtitulo, endereco: settings.endereco, telefone: settings.telefone },
      assinatura: prof ? await assinaturaDe(prof) : null,
      local: localEData(settings.cidade, d.data),
    });
  }

  async function excluir(d: DocumentoRow) {
    if (!confirm("Excluir este documento? Ele fica guardado no histórico do prontuário.")) return;
    const { error } = await supabase.from("documentos").update({ deleted_at: new Date().toISOString(), deleted_by: me.userId }).eq("id", d.id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["documentos", paciente.id] });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <NativeSelect className="w-64" value="" onChange={(e) => e.target.value && novo(e.target.value)}>
          <option value="">+ Emitir documento…</option>
          {TIPOS_DOCUMENTO.map((t) => <option key={t} value={t}>{t}</option>)}
        </NativeSelect>
      </div>
      {(docs.data ?? []).length === 0 ? (
        <Empty>Nenhum documento emitido. Escolha um tipo acima — o texto já vem preenchido com os dados do paciente.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {(docs.data ?? []).map((d) => (
            <Card key={d.id} className="p-4">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-5 w-5 text-rm-blue" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{d.titulo}</div>
                  <div className="text-xs text-muted-foreground">{fmtDate(d.data)} · {profs.find((p) => p.id === d.profissional_id)?.nome ?? "—"}</div>
                  <Pill className="mt-1 bg-primary-soft text-primary">{d.tipo}</Pill>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => void imprimirDoc(d)}><Printer /> Imprimir / PDF</Button>
                {me.isClinico && (
                  <Button size="sm" variant="outline" onClick={() => setDocumentoParaAssinar(d)}>
                    <PenLine /> Assinatura
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setF({ id: d.id, tipo: d.tipo, titulo: d.titulo, data: d.data, profissional_id: d.profissional_id ?? "", conteudo: d.conteudo })}><Pencil /> Editar</Button>
                {me.isAdmin && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void excluir(d)}><Trash2 /></Button>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {documentoParaAssinar && (
        <AssinaturasDoRegistro
          tipo="documentos"
          pacienteId={paciente.id}
          pacienteNome={paciente.nome}
          registroId={documentoParaAssinar.id}
          versao={documentoParaAssinar.updated_at}
          titulo={documentoParaAssinar.titulo}
          onClose={() => setDocumentoParaAssinar(null)}
        >
          <p className="mb-1 text-sm text-muted-foreground">
            {documentoParaAssinar.tipo} · {fmtDate(documentoParaAssinar.data)}
            {" · "}{profs.find((prof) => prof.id === documentoParaAssinar.profissional_id)?.nome ?? "Sem profissional indicado"}
          </p>
          <p className="whitespace-pre-wrap text-sm">{documentoParaAssinar.conteudo}</p>
        </AssinaturasDoRegistro>
      )}

      <Modal open={f !== null} onClose={() => setF(null)} title={f?.id ? "Editar documento" : "Novo documento"} wide>
        {f && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipo">
              <NativeSelect value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
                {TIPOS_DOCUMENTO.map((t) => <option key={t} value={t}>{t}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Data"><Input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></Field>
            <Field label="Título" className="sm:col-span-2"><Input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Field>
            <Field label="Profissional (assina o documento)" className="sm:col-span-2">
              <NativeSelect value={f.profissional_id} onChange={(e) => setF({ ...f, profissional_id: e.target.value })}>
                <option value="">—</option>
                {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Texto" className="sm:col-span-2">
              <Textarea rows={12} value={f.conteudo} onChange={(e) => setF({ ...f, conteudo: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="ghost" onClick={() => setF(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}><Plus /> Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
