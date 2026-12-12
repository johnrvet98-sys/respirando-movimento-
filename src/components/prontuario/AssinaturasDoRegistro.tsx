import { useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer, Signature } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, Modal, Pill } from "@/components/kit";
import {
  CapturaAssinaturaPaciente,
  imagemAssinaturaPaciente,
  type AssinaturaPacienteRascunho,
} from "@/components/prontuario/CapturaAssinaturaPaciente";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, fmtDateTime } from "@/lib/format";
import { imprimir, esc } from "@/lib/print";
import { unwrap, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";

type RegistroAssinavel = "avaliacoes" | "evolucoes" | "documentos";

type Props = {
  tipo: RegistroAssinavel;
  registroId: string;
  pacienteId: string;
  pacienteNome: string;
  versao: string;
  titulo: string;
  onClose: () => void;
  children: ReactNode;
};

export function AssinaturasDoRegistro({ tipo, registroId, pacienteId, pacienteNome, versao, titulo, onClose, children }: Props) {
  const me = useMe();
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const registro = useRef<HTMLDivElement>(null);
  const [rascunho, setRascunho] = useState<AssinaturaPacienteRascunho | null>(null);
  const [busy, setBusy] = useState(false);
  const [registrada, setRegistrada] = useState(false);
  const chave = ["assinaturas-paciente", me.userId, tipo, registroId] as const;
  const consulta = useQuery({
    queryKey: chave,
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase.from("assinaturas_paciente")
      .select("id, versao, nome, papel, tracos, created_at")
      .eq("tipo", tipo)
      .eq("registro_id", registroId)
      .eq("paciente_id", pacienteId)
      .order("created_at", { ascending: false })),
  });
  const assinaturas = consulta.data ?? [];
  const assinaturaAtual = assinaturas.find((assinatura) => assinatura.versao === versao);
  const podeRegistrar = consulta.isSuccess && !assinaturaAtual && !registrada;

  async function registrar() {
    if (!me.isClinico || !podeRegistrar || !rascunho || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("registrar_assinatura_paciente", {
        _tipo: tipo,
        _registro_id: registroId,
        _paciente_id: pacienteId,
        _versao: versao,
        _nome: rascunho.nome,
        _papel: rascunho.papel,
        _tracos: rascunho.tracos,
        _confirmado: true,
      });
      if (error) throw error;
      setRegistrada(true);
      setRascunho(null);
      toast.success("Assinatura registrada no prontuário.");
      await qc.invalidateQueries({ queryKey: chave });
    } catch (error) {
      toast.error(errMsg(error));
      await qc.invalidateQueries({ queryKey: chave });
    } finally {
      setBusy(false);
    }
  }

  function imprimirRegistro() {
    if (!me.isClinico || !assinaturaAtual || !settings || !registro.current) return;
    const imagem = imagemAssinaturaPaciente(assinaturaAtual.tracos);
    if (!imagem) return void toast.error("O traçado desta assinatura está indisponível.");
    imprimir({
      titulo,
      corpoHtml: `<p><strong>Paciente:</strong> ${esc(pacienteNome)}<br><strong>Versão:</strong> ${esc(fmtDateTime(versao))}</p>` + registro.current.innerHTML,
      timbre: { clinica: settings.nome, subtitulo: settings.subtitulo, endereco: settings.endereco, telefone: settings.telefone },
      assinatura: {
        nome: assinaturaAtual.nome,
        registro: `${assinaturaAtual.papel === "paciente" ? "Paciente" : "Responsável legal"} · ${fmtDateTime(assinaturaAtual.created_at)}`,
        assinaturaUrl: imagem,
      },
    });
  }

  if (!me.isClinico) return null;
  return (
    <Modal open onClose={() => { if (!busy) onClose(); }} title="Assinaturas do paciente" wide>
      <div className="space-y-4">
        <div>
          <p className="font-semibold">{titulo}</p>
          <p className="text-sm text-muted-foreground">{pacienteNome} · Versão de {fmtDateTime(versao)}</p>
        </div>
        <details className="rounded-lg border p-3" open={podeRegistrar}>
          <summary className="cursor-pointer text-sm font-semibold">Conferir o registro</summary>
          <div className="mt-3" ref={registro}>{children}</div>
        </details>
        {consulta.isPending ? <p className="text-sm text-muted-foreground" role="status">Carregando assinaturas…</p>
          : consulta.isError ? (
            <Empty>
              <p>Não foi possível carregar as assinaturas.</p>
              <Button type="button" size="sm" variant="outline" className="mt-2" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>Tentar novamente</Button>
            </Empty>
          ) : assinaturas.length > 0 ? (
            <ul className="space-y-2">
              {assinaturas.map((assinatura) => {
                const imagem = imagemAssinaturaPaciente(assinatura.tracos);
                const atual = assinatura.versao === versao;
                return (
                  <li key={assinatura.id} className="space-y-2 rounded-lg border p-3 text-sm">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <p className="font-semibold">{assinatura.nome}</p>
                      <Pill className={atual ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground"}>
                        {atual ? "Versão atual" : "Versão anterior"}
                      </Pill>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {assinatura.papel === "paciente" ? "Paciente" : "Responsável legal"} · {fmtDateTime(assinatura.created_at)}
                    </p>
                    {imagem && <img src={imagem} alt="Assinatura manuscrita" className="max-h-24 w-full max-w-sm rounded border bg-white object-contain" />}
                  </li>
                );
              })}
            </ul>
          ) : !registrada ? <p className="text-sm text-muted-foreground">Nenhuma assinatura registrada.</p> : null}
        {assinaturaAtual && settings && (
          <Button type="button" variant="outline" onClick={imprimirRegistro}>
            <Printer aria-hidden="true" /> Imprimir registro assinado
          </Button>
        )}
        {podeRegistrar && (
          <>
            <CapturaAssinaturaPaciente pacienteNome={pacienteNome} onChange={setRascunho} disabled={busy} />
            <Button type="button" disabled={busy || !rascunho} onClick={() => void registrar()}>
              <Signature aria-hidden="true" /> {busy ? "Registrando…" : "Registrar assinatura desta versão"}
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}
