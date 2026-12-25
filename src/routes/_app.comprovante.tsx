import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { PacientePicker } from "@/components/PacientePicker";
import { ComprovanteServico } from "@/components/ComprovanteServico";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/queries";

export const Route = createFileRoute("/_app/comprovante")({ component: Comprovante });

function Comprovante() {
  const [escolha, setEscolha] = useState<{ id: string; nome: string } | null>(null);
  // "/comprovante?busca=Ana" (link da Respira: "recibo da Ana") já abre com a busca preenchida
  const buscaPedida = useLocation({ select: (l) => (l.search as Record<string, unknown>)["busca"] });
  const buscaInicial = typeof buscaPedida === "string" ? buscaPedida.slice(0, 80) : "";
  const paciente = useQuery({
    queryKey: ["paciente", escolha?.id],
    enabled: !!escolha,
    queryFn: () => unwrap(supabase.from("pacientes").select("*").eq("id", escolha!.id).single()),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Comprovante" subtitle="Selecione um paciente para preparar um recibo de serviço." />
      <Card className="max-w-xl">
        <PacientePicker key={buscaInicial} value={escolha} onChange={setEscolha} permitirCadastro={false} buscaInicial={buscaInicial} />
      </Card>
      {escolha && paciente.isPending && <p role="status" className="text-sm">Carregando cadastro…</p>}
      {escolha && paciente.isError && (
        <Card className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm">Não foi possível carregar o cadastro.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void paciente.refetch()}>Tentar novamente</Button>
        </Card>
      )}
      {escolha && paciente.isSuccess && <ComprovanteServico key={paciente.data.id} paciente={paciente.data} />}
    </div>
  );
}
