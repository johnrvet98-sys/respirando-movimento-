import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FileUp, Plus, Search } from "lucide-react";
import { usePacientesLista } from "@/lib/queries";
import { fmtDate, formatPhone, idade } from "@/lib/format";
import { Empty, PageHeader } from "@/components/kit";
import { PacienteFormModal } from "@/components/PacienteFormModal";
import { ImportarFichasModal } from "@/components/ImportarFichasModal";
import { useMe } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/pacientes/")({ component: Pacientes });

function Pacientes() {
  const [busca, setBusca] = useState("");
  const [novo, setNovo] = useState(false);
  const [importar, setImportar] = useState(false);
  const me = useMe();
  const navigate = useNavigate();
  const { data = [], isLoading } = usePacientesLista(busca);

  return (
    <div>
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
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por nome, telefone ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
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
                    <Link to="/pacientes/$id" params={{ id: p.id }} className="font-medium hover:text-primary">{p.nome}</Link>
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
        onSaved={(id) => void navigate({ to: "/pacientes/$id", params: { id } })}
      />
      <ImportarFichasModal open={importar} onClose={() => setImportar(false)} />
    </div>
  );
}
