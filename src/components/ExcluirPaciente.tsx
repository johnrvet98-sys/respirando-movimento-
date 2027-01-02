import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";

/** Status de agendamento que ainda vão acontecer (são desmarcados quando o cadastro é excluído). */
const STATUS_EM_ABERTO = ["solicitado", "agendado", "confirmado"];

/**
 * "Excluir" o cadastro de um paciente que não é mais cliente: ele sai da lista, da busca, dos aniversariantes e da
 * Respira (ativo = false), e os horários futuros são desmarcados (o que também cancela os lembretes do WhatsApp).
 * Prontuário, evoluções, documentos e financeiro ficam guardados, porque o prontuário precisa ser mantido por lei,
 * e o cadastro pode ser reativado depois.
 */
export function ExcluirPacienteModal({ open, onClose, paciente }: {
  open: boolean;
  onClose: () => void;
  paciente: { id: string; nome: string };
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const gravando = useRef(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const futuros = useQuery({
    queryKey: ["agendamentos-futuros-paciente", paciente.id],
    enabled: open,
    queryFn: async () => {
      const { count, error } = await supabase.from("agendamentos").select("id", { count: "exact", head: true })
        .eq("paciente_id", paciente.id).gte("inicio", new Date().toISOString()).in("status", STATUS_EM_ABERTO);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const n = futuros.data ?? 0;

  function fechar() {
    if (!gravando.current) { setErro(""); onClose(); }
  }

  async function excluir() {
    if (gravando.current) return;
    gravando.current = true;
    setBusy(true);
    setErro("");
    try {
      const desmarcar = await supabase.from("agendamentos").update({ status: "cancelado" })
        .eq("paciente_id", paciente.id).gte("inicio", new Date().toISOString()).in("status", STATUS_EM_ABERTO);
      if (desmarcar.error) throw desmarcar.error;
      const { data, error } = await supabase.from("pacientes").update({ ativo: false }).eq("id", paciente.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("sem permissão");
      toast.success(`Cadastro de ${paciente.nome} excluído.`);
      void qc.invalidateQueries({ queryKey: ["pacientes"] });
      void qc.invalidateQueries({ queryKey: ["paciente", paciente.id] });
      void qc.invalidateQueries({ queryKey: ["agendamentos"] });
      gravando.current = false;
      onClose();
      void navigate({ to: "/pacientes" });
    } catch {
      setErro("Não foi possível excluir o cadastro. Verifique a conexão e tente novamente.");
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={fechar} title="Excluir cadastro do paciente">
      <div className="space-y-3 text-sm">
        <p>
          <strong>{paciente.nome}</strong> vai sair da lista de pacientes, da busca, dos aniversariantes e da Respira.
        </p>
        {futuros.isPending ? (
          <p role="status" className="text-muted-foreground">Conferindo horários marcados…</p>
        ) : n > 0 ? (
          <p className="rounded-md bg-warning-soft p-2 text-warning">
            {n === 1 ? "1 horário marcado a partir de agora será desmarcado" : `${n} horários marcados a partir de agora serão desmarcados`} e os lembretes do WhatsApp serão cancelados.
          </p>
        ) : (
          <p className="text-muted-foreground">Não há horários marcados a partir de agora.</p>
        )}
        <p className="text-muted-foreground">
          Prontuário, evoluções, documentos e financeiro continuam guardados (o prontuário precisa ser mantido por lei).
          Se o paciente voltar, é só abrir a ficha pelo histórico e clicar em “Reativar cadastro”.
        </p>
        {erro && <p role="alert" className="text-destructive">{erro}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={fechar}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={busy || futuros.isPending} onClick={() => void excluir()}>
            {busy ? "Excluindo…" : "Excluir cadastro"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Volta o paciente para a lista (ativo = true). */
export async function reativarPaciente(id: string): Promise<boolean> {
  const { data, error } = await supabase.from("pacientes").update({ ativo: true }).eq("id", id).select("id").maybeSingle();
  return !error && Boolean(data);
}
