import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal, Field, NativeSelect } from "@/components/kit";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { AssistenteRegistroRow, PacienteRow } from "@/integrations/supabase/types";
import { textoRegistro } from "@/lib/exportar-registro";
import { fmtDateTime, normalizePhoneBR } from "@/lib/format";
import { imprimir, paragrafos } from "@/lib/print";
import { useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";

export function ExportarRegistro({
  registro,
  paciente,
}: { registro: AssistenteRegistroRow; paciente: PacienteRow }) {
  const me = useMe();
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const [modal, setModal] = useState<"whatsapp" | "entrega" | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [canal, setCanal] = useState("");
  const [busy, setBusy] = useState(false);
  const telefone = normalizePhoneBR(paciente.telefone_e164 ?? paciente.telefone ?? "");
  const material = registro.categoria === "Materiais para pacientes";
  const telefoneAutorizado = !!telefone && !!paciente.consentimento_whatsapp_at;
  const podeCompartilhar = telefoneAutorizado && (material || registro.categoria === "Exercícios");
  const dados = registro.dados;
  const entregaRegistrada = dados && typeof dados === "object" && !Array.isArray(dados)
    && typeof dados["material_entregue_id"] === "string";
  const texto = textoRegistro(registro);

  if (!me.isClinico || entregaRegistrada) return null;

  function pdf() {
    if (!settings || (material && !texto)) return;
    imprimir({
      titulo: registro.titulo,
      corpoHtml: paragrafos([
        `Paciente: ${paciente.nome}`,
        `Registro: ${fmtDateTime(registro.created_at)}`,
        `Categoria: ${registro.categoria}`,
        "",
        texto,
      ].join("\n")),
      timbre: { clinica: settings.nome, subtitulo: settings.subtitulo, endereco: settings.endereco, telefone: settings.telefone },
    });
  }

  function compartilhar() {
    if (!podeCompartilhar || !mensagem.trim()) return;
    if (!window.confirm("Confirma que este conteúdo pode ser compartilhado com o paciente e que o telefone está correto?")) return;
    window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(mensagem.trim())}`, "_blank", "noopener,noreferrer");
    setModal(null);
    toast.info("Revise e envie a mensagem no WhatsApp.");
  }

  async function registrarEntrega() {
    if (!material || busy || !canal || (canal === "WhatsApp" && !telefoneAutorizado)) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("assistente_registros").insert({
        paciente_id: paciente.id,
        categoria: "Materiais para pacientes",
        titulo: `Entrega de material · ${registro.titulo}`,
        dados: {
          Canal: canal,
          "Material entregue": registro.titulo,
          "Confirmação": "Entrega registrada pelo profissional",
          material_entregue_id: registro.id,
        },
      });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["assistente-registros", paciente.id] });
      setModal(null);
      toast.success("Entrega registrada no prontuário.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível registrar a entrega.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button variant="outline" size="sm" disabled={!settings || (material && !texto)} onClick={pdf}>
        Imprimir / PDF
      </Button>
      {podeCompartilhar && (
        <Button variant="outline" size="sm" onClick={() => { setMensagem(""); setModal("whatsapp"); }}>
          Preparar WhatsApp
        </Button>
      )}
      {material && (
        <Button variant="outline" size="sm" onClick={() => { setCanal(""); setModal("entrega"); }}>
          Registrar entrega
        </Button>
      )}
      <Modal open={modal === "whatsapp"} onClose={() => setModal(null)} title="Preparar mensagem ao paciente" wide>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Destinatário · {paciente.nome} · {telefone}. Inclua somente as orientações necessárias ao paciente.
          </p>
          <Field label="Mensagem revisada">
            <Textarea rows={8} value={mensagem} onChange={(event) => setMensagem(event.target.value)} />
          </Field>
          <Button disabled={!mensagem.trim() || !podeCompartilhar} onClick={compartilhar}>Abrir WhatsApp</Button>
        </div>
      </Modal>
      <Modal open={modal === "entrega"} onClose={() => { if (!busy) setModal(null); }} title="Registrar entrega de material">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Confirme o canal após entregar as orientações ao paciente.
          </p>
          <Field label="Canal de entrega">
            <NativeSelect disabled={busy} value={canal} onChange={(event) => setCanal(event.target.value)}>
              <option value="">Selecione</option>
              <option>Impresso</option>
              {telefoneAutorizado && <option>WhatsApp</option>}
              <option>Outro canal autorizado</option>
            </NativeSelect>
          </Field>
          <Button disabled={busy || !canal} onClick={() => void registrarEntrega()}>Confirmar entrega</Button>
        </div>
      </Modal>
    </div>
  );
}
