import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/kit";
import { fmtDateTime } from "@/lib/format";
import { gerenciarPortal, listarAcessosPortal, listarRelatosPortal } from "@/lib/portal-exercicios.functions";

export function ControlePortalExercicios({ pacienteId, planoId }: { pacienteId: string; planoId: string }) {
  const qc = useQueryClient();
  const chave = ["portal-exercicios-acessos", pacienteId];
  const consulta = useQuery({ queryKey: chave, queryFn: () => listarAcessosPortal({ data: { pacienteId } }) });
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const acesso = consulta.data?.find((item) => item.plano_id === planoId);
  const ativo = acesso && !acesso.revogado_em && new Date(acesso.expira_em).getTime() > Date.now();

  async function alterar(operacao: "liberar" | "revogar") {
    if (ativo && !window.confirm(operacao === "revogar"
      ? "Encerrar o acesso do paciente a este link?"
      : "Gerar um novo link e encerrar o acesso pelo link anterior?")) return;
    setBusy(true);
    try {
      const resultado = await gerenciarPortal({ data: { pacienteId, planoId, operacao } });
      setLink(resultado ? `${window.location.origin}/portal#${resultado.token}` : "");
      await qc.invalidateQueries({ queryKey: chave });
      toast.success(resultado ? "Link do paciente gerado." : "Acesso encerrado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerenciar o acesso.");
    } finally {
      setBusy(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado. Compartilhe somente com o paciente.");
    } catch {
      toast.error("Selecione e copie o link no campo acima.");
    }
  }

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <h4 className="font-medium">Portal do paciente</h4>
      <p className="text-muted-foreground">
        {ativo ? `Acesso válido até ${fmtDateTime(acesso.expira_em)}.` : "Gere um link individual válido por 14 dias."} Compartilhe somente com o paciente.
      </p>
      {consulta.isError && <p role="alert">Não foi possível consultar o acesso.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy || !consulta.isSuccess} onClick={() => void alterar("liberar")}>
          {ativo ? "Gerar novo link" : "Liberar no portal"}
        </Button>
        {ativo && (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void alterar("revogar")}>
            Encerrar acesso
          </Button>
        )}
      </div>
      {link && (
        <div className="flex flex-wrap items-center gap-2">
          <Input readOnly value={link} aria-label="Link individual do paciente" className="min-w-0 flex-1" />
          <Button type="button" size="sm" onClick={() => void copiar()}>Copiar link</Button>
        </div>
      )}
    </div>
  );
}

export function RelatosPortalExercicios({ pacienteId }: { pacienteId: string }) {
  const consulta = useQuery({
    queryKey: ["portal-exercicios-relatos", pacienteId],
    queryFn: () => listarRelatosPortal({ data: { pacienteId } }),
  });

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Relatos enviados pelo paciente</h2>
        <Button type="button" size="sm" variant="outline" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>Atualizar</Button>
      </div>
      {consulta.isLoading ? <p role="status" className="text-sm">Carregando relatos…</p>
        : consulta.isError ? <p role="alert" className="text-sm">Não foi possível carregar os relatos.</p>
          : !consulta.data?.length ? <p className="text-sm text-muted-foreground">Nenhum relato recebido pelo portal.</p>
            : consulta.data.map((relato) => (
              <article key={relato.id} className="space-y-1 rounded-lg border p-3 text-sm">
                <p className="font-medium">{relato.plano_titulo} · {fmtDateTime(relato.created_at)}</p>
                <p>{relato.concluidos.length} de {relato.total} exercícios marcados como concluídos</p>
                {relato.concluidos.length > 0 && <p className="text-muted-foreground">{relato.concluidos.join(", ")}</p>}
                {relato.dificuldade && <p className="whitespace-pre-wrap break-words">{relato.dificuldade}</p>}
              </article>
            ))}
    </Card>
  );
}
