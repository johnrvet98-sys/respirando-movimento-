import { useState } from "react";
import { toast } from "sonner";
import { Copy, MessageCircle, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useModelos, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, firstName, waLink } from "@/lib/format";
import { enviarWhatsApp } from "@/lib/whatsapp.functions";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Gera um link de ficha para o paciente/lead preencher pelo celular e envia no WhatsApp. */
export function EnviarFichaModal({
  open,
  onClose,
  destino,
}: {
  open: boolean;
  onClose: () => void;
  destino: { pacienteId?: string | null; leadId?: string | null; nome: string; telefone: string | null };
}) {
  const me = useMe();
  const { data: modelos = [] } = useModelos();
  const { data: settings } = useSettings();
  const publicos = modelos.filter((m) => m.permite_link_publico);
  const [modeloId, setModeloId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [busy, setBusy] = useState(false);

  async function gerar() {
    const id = modeloId || publicos[0]?.id;
    if (!id) return void toast.error("Nenhuma ficha liberada para link. Ative em Fichas de avaliação.");
    setBusy(true);
    const { data, error } = await supabase
      .from("avaliacao_links")
      .insert({
        modelo_id: id,
        paciente_id: destino.pacienteId ?? null,
        lead_id: destino.leadId ?? null,
        nome_destinatario: destino.nome,
        created_by: me.userId,
      })
      .select("token")
      .single();
    setBusy(false);
    if (error || !data) return void toast.error(errMsg(error));
    const url = `${window.location.origin}/ficha/${data.token}`;
    setLink(url);
    const nomeModelo = publicos.find((m) => m.id === id)?.nome ?? "ficha";
    setTexto(
      `Olá ${firstName(destino.nome)}! Aqui é da ${settings?.nome ?? "clínica"}. Para agilizar seu atendimento, preencha sua ${nomeModelo.toLowerCase()} por este link: ${url}`,
    );
  }

  async function enviarPeloSistema() {
    if (!destino.telefone) return void toast.error("Sem telefone cadastrado");
    setBusy(true);
    try {
      const r = await enviarWhatsApp({
        data: { telefone: destino.telefone, texto, leadId: destino.leadId ?? null, pacienteId: destino.pacienteId ?? null },
      });
      if (r.ok) {
        toast.success(r.provider === "simulated" ? "Registrado (modo simulado — nenhuma mensagem real saiu)" : "Enviado pelo WhatsApp");
        fechar();
      } else toast.error(r.error);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  function fechar() {
    setLink(null);
    setTexto("");
    setModeloId("");
    onClose();
  }

  const wa = destino.telefone ? waLink(destino.telefone, texto) : null;

  return (
    <Modal open={open} onClose={fechar} title={`Enviar ficha para ${destino.nome}`}>
      {!link ? (
        <div className="space-y-4">
          <Field label="Ficha">
            <NativeSelect value={modeloId} onChange={(e) => setModeloId(e.target.value)}>
              {publicos.map((m) => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </NativeSelect>
          </Field>
          {publicos.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhuma ficha está liberada para link. Edite uma ficha e ative “Paciente pode preencher por link”.</p>
          )}
          <p className="text-xs text-muted-foreground">O link vale por 14 dias e só pode ser respondido uma vez. A resposta cai direto na ficha do paciente.</p>
          <Button onClick={() => void gerar()} disabled={busy || publicos.length === 0}>Gerar link</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Mensagem">
            <Textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void enviarPeloSistema()} disabled={busy || !destino.telefone}>
              <Send /> Enviar pelo sistema
            </Button>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                <MessageCircle className="h-4 w-4" /> Abrir no WhatsApp
              </a>
            )}
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(link);
                toast.success("Link copiado");
              }}
            >
              <Copy /> Copiar link
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
