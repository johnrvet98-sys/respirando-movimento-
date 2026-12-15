import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, Field, NativeSelect } from "@/components/kit";
import { fmtDateTime } from "@/lib/format";
import { gerenciarPortal, listarAcessosPortal, listarRelatosPortal } from "@/lib/portal-exercicios.functions";

export function ControlePortalExercicios({ pacienteId, planoId }: { pacienteId: string; planoId: string }) {
  const qc = useQueryClient();
  const chave = ["portal-exercicios-acessos", pacienteId];
  const consulta = useQuery({ queryKey: chave, queryFn: () => listarAcessosPortal({ data: { pacienteId } }) });
  const [link, setLink] = useState<{ url: string; validade: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const emOperacao = useRef(false);
  const campoLink = useRef<HTMLInputElement>(null);
  const acesso = consulta.data?.find((item) => item.plano_id === planoId);
  const ativo = acesso && !acesso.revogado_em && Date.parse(acesso.expira_em) > Date.now();
  const url = !busy && link && ativo && consulta.isSuccess && Date.parse(link.validade) === Date.parse(acesso.expira_em)
    ? link.url
    : "";

  async function alterar(operacao: "liberar" | "revogar") {
    if (emOperacao.current) return;
    if (ativo && !window.confirm(operacao === "revogar"
      ? "Encerrar o acesso do paciente a este link?"
      : "Gerar um novo link e encerrar o acesso pelo link anterior?")) return;
    emOperacao.current = true;
    setBusy(true);
    try {
      const resultado = await gerenciarPortal({ data: { pacienteId, planoId, operacao } });
      setLink(resultado ? { url: `${window.location.origin}/portal#${resultado.token}`, validade: resultado.validade } : null);
      toast.success(resultado ? "Link do paciente gerado." : "Acesso encerrado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerenciar o acesso.");
    } finally {
      await qc.cancelQueries({ queryKey: chave, exact: true });
      await qc.invalidateQueries({ queryKey: chave, exact: true });
      emOperacao.current = false;
      setBusy(false);
    }
  }

  async function copiar() {
    if (!url || !acesso) return;
    if (Date.parse(acesso.expira_em) <= Date.now()) {
      toast.error("O acesso expirou. Gere um novo link.");
      void consulta.refetch();
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copiado. Compartilhe somente com o paciente.");
    } catch {
      const campo = campoLink.current;
      if (campo?.value !== url) return;
      campo.focus();
      campo.select();
      toast.info("Link selecionado para copiar manualmente.");
    }
  }

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-medium">Portal do paciente</h4>
        <Button asChild variant="ghost" size="sm">
          <Link to="/pacientes/$id" params={{ id: pacienteId }} search={{ aba: "assistente", painel: "acompanhamento" }}>
            Ver relatos
          </Link>
        </Button>
      </div>
      {consulta.isPending ? (
        <p role="status" className="text-muted-foreground">Consultando o acesso desta prescrição…</p>
      ) : consulta.isError ? (
        <>
          <p role="alert">Não foi possível consultar o acesso.</p>
          <Button type="button" size="sm" variant="outline" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>
            Tentar novamente
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            {ativo ? `Acesso válido até ${fmtDateTime(acesso.expira_em)}.`
              : acesso?.revogado_em ? "Acesso encerrado."
                : acesso ? "O link anterior expirou." : "Nenhum link foi liberado para esta prescrição."}
            {" "}Cada link vale 14 dias. Compartilhe somente com o paciente.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void alterar("liberar")}>
              {acesso ? "Gerar novo link" : "Liberar no portal"}
            </Button>
            {ativo && (
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void alterar("revogar")}>
                Encerrar acesso
              </Button>
            )}
          </div>
        </>
      )}
      {url && (
        <div className="flex flex-wrap items-center gap-2">
          <Input ref={campoLink} readOnly value={url} aria-label="Link individual do paciente" className="min-w-0 flex-1" />
          <Button type="button" size="sm" onClick={() => void copiar()}>Copiar link</Button>
        </div>
      )}
    </div>
  );
}

export function RelatosPortalExercicios({ pacienteId, planos = [] }: {
  pacienteId: string;
  planos?: readonly { id: string; created_at: string }[];
}) {
  const [filtro, setFiltro] = useState("");
  const consulta = useQuery({
    queryKey: ["portal-exercicios-relatos", pacienteId],
    queryFn: () => listarRelatosPortal({ data: { pacienteId } }),
  });
  const relatos = consulta.data ?? [];
  const titulos = new Map(relatos.map(({ plano_id, plano_titulo }) => [plano_id, plano_titulo]));
  const versoes = new Map(planos.map(({ id, created_at }) => [id, created_at]));
  const selecionado = titulos.has(filtro) ? filtro : "";
  const visiveis = selecionado ? relatos.filter(({ plano_id }) => plano_id === selecionado) : relatos;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Relatos enviados pelo paciente</h2>
        <Button type="button" size="sm" variant="outline" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>
          {consulta.isError ? "Tentar novamente" : "Atualizar"}
        </Button>
      </div>
      {consulta.isLoading ? <p role="status" className="text-sm">Carregando relatos…</p>
        : consulta.isError ? <p role="alert" className="text-sm">Não foi possível carregar os relatos.</p>
          : relatos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum relato recebido pelo portal.</p>
            : (
              <>
                {titulos.size > 1 && (
                  <Field label="Filtrar relatos por prescrição" className="sm:max-w-md">
                    <NativeSelect value={selecionado} onChange={(event) => setFiltro(event.target.value)}>
                      <option value="">Todas as prescrições</option>
                      {[...titulos].map(([id, titulo]) => (
                        <option key={id} value={id}>{titulo}{versoes.has(id) ? ` · ${fmtDateTime(versoes.get(id))}` : ""}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                )}
                {visiveis.map((relato) => (
                  <article key={`${relato.plano_id}:${relato.id}`} className="space-y-1 rounded-lg border p-3 text-sm">
                    <p className="font-medium">{relato.plano_titulo}</p>
                    {versoes.has(relato.plano_id) && <p className="text-muted-foreground">Prescrição de {fmtDateTime(versoes.get(relato.plano_id))}</p>}
                    <p className="text-muted-foreground">Relato enviado em {fmtDateTime(relato.created_at)}</p>
                    <p>{relato.concluidos.length} de {relato.total} exercícios marcados como concluídos</p>
                    {relato.concluidos.length > 0 && <p className="text-muted-foreground">{relato.concluidos.join(", ")}</p>}
                    {relato.dificuldade && <p className="whitespace-pre-wrap break-words">{relato.dificuldade}</p>}
                  </article>
                ))}
              </>
            )}
    </Card>
  );
}
