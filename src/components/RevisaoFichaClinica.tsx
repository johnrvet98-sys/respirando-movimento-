import { useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Field, Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { AssistenteBibliotecaRow } from "@/integrations/supabase/types";
import { useMe } from "@/lib/session";

type FichaProps = { ficha: AssistenteBibliotecaRow };

function atualizarBiblioteca(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["assistente-biblioteca"] }),
    queryClient.invalidateQueries({ queryKey: ["exercicios-validados"] }),
    queryClient.invalidateQueries({ queryKey: ["protocolos-validados"] }),
    queryClient.invalidateQueries({ queryKey: ["materiais-validados"] }),
    queryClient.invalidateQueries({ queryKey: ["condutas-validadas"] }),
    queryClient.invalidateQueries({ queryKey: ["testes-validados"] }),
  ]);
}

function mensagemDeErro(erro: unknown, alternativa: string) {
  if (erro && typeof erro === "object" && "message" in erro && typeof erro.message === "string") {
    return erro.message;
  }
  return alternativa;
}

function podeRevisar(me: ReturnType<typeof useMe>) {
  return me.isClinico && !!me.profissional?.ativo && !!me.profissional.registro?.trim();
}

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function RevisaoFichaClinica({ ficha }: FichaProps) {
  const me = useMe();
  const queryClient = useQueryClient();
  const [emRevisao, setEmRevisao] = useState<AssistenteBibliotecaRow | null>(null);
  const [parecer, setParecer] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [busy, setBusy] = useState(false);

  async function aprovar() {
    if (!emRevisao || busy || !podeRevisar(me) || !confirmado || parecer.trim().length < 30) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("aprovar_ficha_clinica", {
        _id: emRevisao.id,
        _parecer: parecer.trim(),
        _versao: emRevisao.versao_edicao,
      });
      if (error) throw error;
      await atualizarBiblioteca(queryClient);
      setEmRevisao(null);
      toast.success("Revisão registrada.");
    } catch (erro) {
      toast.error(mensagemDeErro(erro, "Não foi possível registrar a revisão."));
      void atualizarBiblioteca(queryClient);
    } finally {
      setBusy(false);
    }
  }

  if (!podeRevisar(me) || ficha.estado !== "rascunho") return null;
  const conteudo = emRevisao?.conteudo;
  const campos = conteudo && typeof conteudo === "object" && !Array.isArray(conteudo)
    ? Object.entries(conteudo)
    : [];
  const versaoMudou = emRevisao !== null && emRevisao.versao_edicao !== ficha.versao_edicao;

  return (
    <>
      <Button
        type="button"
        disabled={!ficha.referencia.trim()}
        onClick={() => {
          setEmRevisao(ficha);
          setParecer("");
          setConfirmado(false);
        }}
      >
        Registrar revisão profissional
      </Button>
      <Modal
        open={emRevisao !== null}
        onClose={() => { if (!busy) setEmRevisao(null); }}
        title="Revisão científica e clínica"
        wide
      >
        {emRevisao && (
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void aprovar(); }}>
            <h3 className="font-semibold">{emRevisao.titulo}</h3>
            <p className="text-sm text-muted-foreground">{emRevisao.categoria} · {emRevisao.regiao}</p>
            <dl className="grid gap-2 sm:grid-cols-2">
              {campos.map(([campo, valor]) => (
                <div key={campo} className="rounded-lg bg-muted/60 p-3">
                  <dt className="text-xs font-semibold">{campo}</dt>
                  <dd className="whitespace-pre-wrap break-words text-sm">{String(valor ?? "")}</dd>
                </div>
              ))}
            </dl>
            <p className="break-words text-sm">Referência · {emRevisao.referencia}</p>
            <p className="text-sm">Responsável · {me.profissional?.nome} · Registro {me.profissional?.registro}</p>
            {emRevisao.versao_anterior_id && (
              <p className="text-sm text-muted-foreground">A aprovação libera a nova versão e preserva a ficha anterior no histórico.</p>
            )}
            {versaoMudou && <p role="alert" className="text-sm">A ficha foi alterada. Feche e volte a abrir a versão atual.</p>}
            <fieldset disabled={busy || versaoMudou} className="space-y-3">
              <Field label="Parecer técnico (mínimo 30 caracteres)">
                <Textarea
                  required
                  minLength={30}
                  rows={6}
                  value={parecer}
                  onChange={(event) => setParecer(event.target.value)}
                  placeholder="Fonte consultada, indicação, contraindicações, limitações, licença e conclusão."
                />
              </Field>
              <label className="flex items-start gap-2 text-sm">
                <input required type="checkbox" checked={confirmado} onChange={(event) => setConfirmado(event.target.checked)} />
                Declaro que sou profissional habilitado e conferi integralmente a ficha e a aplicabilidade das fontes.
              </label>
              <Button type="submit" disabled={!confirmado || parecer.trim().length < 30}>Aprovar ficha e registrar parecer</Button>
            </fieldset>
          </form>
        )}
      </Modal>
    </>
  );
}

export function VersionamentoFichaClinica({ ficha, possuiSucessora = false }: FichaProps & { possuiSucessora?: boolean }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const [revogacao, setRevogacao] = useState<AssistenteBibliotecaRow | null>(null);
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  const podePedirVersao = podeRevisar(me) && ficha.estado !== "rascunho" && !possuiSucessora;
  const podeRevogar = podeRevisar(me) && ficha.estado === "validado" && (me.isAdmin || ficha.revisado_por === me.userId);

  async function criarVersao() {
    if (!podePedirVersao || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("criar_versao_ficha_clinica", { _id: ficha.id });
      if (error) throw error;
      await atualizarBiblioteca(queryClient);
      toast.success("Nova versão criada como rascunho.");
    } catch (erro) {
      toast.error(mensagemDeErro(erro, "Não foi possível criar uma nova versão."));
    } finally {
      setBusy(false);
    }
  }

  async function revogar() {
    if (!revogacao || !podeRevogar || busy || motivo.trim().length < 10) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("revogar_ficha_clinica", {
        _id: revogacao.id,
        _motivo: motivo.trim(),
        _versao: revogacao.versao_edicao,
      });
      if (error) throw error;
      await atualizarBiblioteca(queryClient);
      setRevogacao(null);
      toast.success("Ficha retirada da biblioteca de uso clínico.");
    } catch (erro) {
      toast.error(mensagemDeErro(erro, "Não foi possível revogar a ficha."));
      void atualizarBiblioteca(queryClient);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {ficha.versao_anterior_id && <p className="text-sm text-muted-foreground">Versão vinculada a uma ficha anterior.</p>}
      {ficha.revisado_em && (
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>Revisão em {dataHora.format(new Date(ficha.revisado_em))} · Registro {ficha.registro_revisor ?? "não informado"}</p>
          <p className="whitespace-pre-wrap break-words">{ficha.parecer_revisao}</p>
        </div>
      )}
      {ficha.revogado_em && (
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>Retirada de uso em {dataHora.format(new Date(ficha.revogado_em))}</p>
          <p className="whitespace-pre-wrap break-words">{ficha.motivo_revogacao}</p>
        </div>
      )}
      {(podePedirVersao || podeRevogar) && (
        <div className="flex flex-wrap gap-2">
          {podePedirVersao && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => void criarVersao()}>Criar nova versão em rascunho</Button>
          )}
          {podeRevogar && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setMotivo(""); setRevogacao(ficha); }}>Revogar ficha</Button>
          )}
        </div>
      )}
      <Modal
        open={revogacao !== null}
        onClose={() => { if (!busy) setRevogacao(null); }}
        title="Revogar ficha clínica"
      >
        {revogacao && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void revogar(); }}>
            <p className="font-semibold">{revogacao.titulo}</p>
            <p className="text-sm text-muted-foreground">A ficha sai das opções de uso clínico. O histórico da revisão e os registros dos pacientes serão preservados.</p>
            <Field label="Motivo da revogação (mínimo 10 caracteres)">
              <Textarea
                required
                minLength={10}
                rows={4}
                disabled={busy}
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="destructive" disabled={busy || !podeRevogar || motivo.trim().length < 10}>
              Confirmar revogação
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
