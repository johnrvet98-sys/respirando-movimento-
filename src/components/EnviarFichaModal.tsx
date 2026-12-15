import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, MessageCircle, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useModelos, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, firstName, waLink } from "@/lib/format";
import { enviarWhatsApp } from "@/lib/whatsapp.functions";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Gera um link de ficha para o paciente/lead preencher pelo celular e envia no WhatsApp. */
type Props = {
  open: boolean;
  onClose: () => void;
  destino: { pacienteId?: string | null; leadId?: string | null; nome: string; telefone: string | null };
};

export function EnviarFichaModal({ open, onClose, destino }: Props) {
  return open ? <EnviarFicha key={`${destino.pacienteId ?? ""}:${destino.leadId ?? ""}`} onClose={onClose} destino={destino} /> : null;
}

function EnviarFicha({ onClose, destino }: Omit<Props, "open">) {
  const me = useMe();
  const modelos = useModelos();
  const { data: settings } = useSettings();
  const publicos = (modelos.data ?? []).filter((m) => m.permite_link_publico);
  const [modeloId, setModeloId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [busy, setBusy] = useState(false);
  const emOperacao = useRef(false);
  const ativo = useRef(true);
  const campoLink = useRef<HTMLInputElement>(null);
  const modelo = publicos.find((item) => item.id === modeloId) ?? publicos[0];

  useEffect(() => {
    ativo.current = true;
    return () => { ativo.current = false; };
  }, []);

  async function gerar() {
    if (emOperacao.current || !modelo) return;
    emOperacao.current = true;
    setBusy(true);
    try {
      const { data, error } = await supabase.from("avaliacao_links").insert({
        modelo_id: modelo.id,
        paciente_id: destino.pacienteId ?? null,
        lead_id: destino.leadId ?? null,
        nome_destinatario: destino.nome,
        created_by: me.userId,
      }).select("token").single();
      if (error || !data) throw new Error(errMsg(error));
      if (!ativo.current) return;
      const url = `${window.location.origin}/ficha/${data.token}`;
      setLink(url);
      setTexto(`Olá ${firstName(destino.nome)}! Aqui é da ${settings?.nome ?? "clínica"}. Para agilizar seu atendimento, preencha sua ${modelo.nome.toLowerCase()} por este link: ${url}`);
    } catch (error) {
      if (ativo.current) toast.error(errMsg(error));
    } finally {
      emOperacao.current = false;
      if (ativo.current) setBusy(false);
    }
  }

  const mensagem = link && !texto.includes(link) ? [texto.trim(), link].filter(Boolean).join("\n\n") : texto;
  const wa = destino.telefone ? waLink(destino.telefone, mensagem) : null;

  async function enviarPeloSistema() {
    if (emOperacao.current || !destino.telefone || !link) return;
    emOperacao.current = true;
    setBusy(true);
    try {
      const r = await enviarWhatsApp({
        data: { telefone: destino.telefone, texto: mensagem, leadId: destino.leadId ?? null, pacienteId: destino.pacienteId ?? null },
      });
      if (!ativo.current) return;
      if (r.ok) {
        toast.success(r.provider === "simulated" ? "Registrado (modo simulado — nenhuma mensagem real saiu)" : "Enviado pelo WhatsApp");
        onClose();
      } else toast.error(r.error);
    } catch (e) {
      if (ativo.current) toast.error(errMsg(e));
    } finally {
      emOperacao.current = false;
      if (ativo.current) setBusy(false);
    }
  }

  async function copiar() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      if (ativo.current) toast.success("Link copiado");
    } catch {
      campoLink.current?.focus();
      campoLink.current?.select();
      if (ativo.current) toast.info("Link selecionado para copiar manualmente.");
    }
  }

  return (
    <Modal open onClose={() => { if (!emOperacao.current) onClose(); }} title={`Enviar ficha para ${destino.nome}`}>
      {!link ? (
        <div className="space-y-4">
          <Field label="Ficha">
            <NativeSelect value={modelo?.id ?? ""} disabled={busy || !modelo} onChange={(e) => setModeloId(e.target.value)}>
              {publicos.map((m) => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </NativeSelect>
          </Field>
          {modelos.isPending ? <p role="status" className="text-xs text-muted-foreground">Carregando fichas…</p> : modelos.isError && !modelos.data ? (
            <div className="space-y-2">
              <p role="alert" className="text-xs text-destructive">Não foi possível carregar as fichas.</p>
              <Button type="button" size="sm" variant="outline" disabled={modelos.isFetching} onClick={() => void modelos.refetch()}>Tentar novamente</Button>
            </div>
          ) : publicos.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhuma ficha está liberada para link. Edite uma ficha e ative “Paciente pode preencher por link”.</p>
          )}
          <p className="text-xs text-muted-foreground">O link vale por 14 dias e só pode ser respondido uma vez. A resposta cai direto na ficha do paciente.</p>
          <Button onClick={() => void gerar()} disabled={busy || !modelo}>{busy ? "Gerando link…" : "Gerar link"}</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Link da ficha">
            <Input ref={campoLink} value={link} readOnly />
          </Field>
          <Field label="Mensagem">
            <Textarea rows={5} value={texto} disabled={busy} onChange={(e) => setTexto(e.target.value)} />
          </Field>
          {!texto.includes(link) && <p className="text-xs text-muted-foreground">O link da ficha será incluído no final da mensagem.</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void enviarPeloSistema()} disabled={busy || !destino.telefone}>
              <Send /> {busy ? "Enviando…" : "Enviar pelo sistema"}
            </Button>
            {wa && !busy && (
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 text-sm font-medium text-white">
                <MessageCircle className="h-4 w-4" /> Abrir no WhatsApp
              </a>
            )}
            <Button variant="outline" onClick={() => void copiar()}>
              <Copy /> Copiar link
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
