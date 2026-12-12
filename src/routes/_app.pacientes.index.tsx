import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, FileUp, Plus, Search } from "lucide-react";
import { usePacientesLista } from "@/lib/queries";
import { fmtDate, formatPhone, idade } from "@/lib/format";
import { Empty, PageHeader } from "@/components/kit";
import { PacienteFormModal } from "@/components/PacienteFormModal";
import { ImportarFichasModal } from "@/components/ImportarFichasModal";
import { useMe } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const destinosClinicos = {
  avaliacoes: "abrir as fichas de avaliação",
  evolucoes: "registrar ou consultar evoluções",
  documentos: "preparar ou consultar documentos e termos",
};

type AbaClinica = keyof typeof destinosClinicos;

export const Route = createFileRoute("/_app/pacientes/")({
  validateSearch: (search): { aba?: AbaClinica } => {
    const { aba } = search;
    return aba === "avaliacoes" || aba === "evolucoes" || aba === "documentos" ? { aba } : {};
  },
  component: Pacientes,
});

function Pacientes() {
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(false);
  const [importar, setImportar] = useState(false);
  const me = useMe();
  const navigate = useNavigate();
  const { data = [], isLoading } = usePacientesLista(busca);
  const { aba: destino } = Route.useSearch();
  const aba = me.isClinico ? destino : undefined;
  const search = aba ? { aba } : {};

  return (
    <div>
      {aba && (
        <Link to="/assistente-clinico" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Assistente clínico
        </Link>
      )}
      <PageHeader
        title="Pacientes"
        subtitle={`${data.length} ${data.length === 1 ? "paciente" : "pacientes"}`}
        actions={
          <>
            {me.isClinico && <Button variant="outline" onClick={() => setImportar(true)}><FileUp /> Fazer upload de dados do paciente</Button>}
            <Button onClick={() => setNovo(true)}><Plus /> Novo paciente</Button>
          </>
        }
      />
      {aba && <p className="mb-3 text-sm text-muted-foreground">Selecione um paciente para {destinosClinicos[aba]}.</p>}
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar pacientes" className="pl-9" placeholder="Buscar por nome, telefone ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {isLoading ? null : data.length === 0 ? (
        <Empty>Nenhum paciente encontrado.</Empty>
      ) : (
        <div className="overflow-hidden card-elegant">
          <table className="w-full text-sm">
            <thead className="bg-rm-blue-soft/50 text-left text-[11px] font-semibold uppercase tracking-[0.1em] tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="hidden px-4 py-3 sm:table-cell">Telefone</th>
                <th className="hidden px-4 py-3 md:table-cell">Idade</th>
                <th className="hidden px-4 py-3 md:table-cell">Cadastro</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((p) => (
                <tr key={p.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link to="/pacientes/$id" params={{ id: p.id }} search={search} className="font-medium hover:text-primary">{p.nome}</Link>
                    <div className="text-xs text-muted-foreground sm:hidden">{formatPhone(p.telefone_e164 ?? p.telefone)}</div>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">{formatPhone(p.telefone_e164 ?? p.telefone)}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{idade(p.data_nascimento) ?? "—"}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{fmtDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PacienteFormModal
        open={novo}
        onClose={() => setNovo(false)}
        onSaved={(id) => void navigate({ to: "/pacientes/$id", params: { id }, search })}
      />
      <ImportarFichasModal open={importar} onClose={() => setImportar(false)} />
    </div>
  );
}
