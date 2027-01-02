import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, FileUp, Plus, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { filtroNomeOuApelido, prepararBuscaPacientes } from "@/lib/busca-pacientes";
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
const porPagina = 25;
const inicioDaLista = { termo: "", pagina: 0 };

function usePaginaPacientes(termo: string, pagina: number, enabled: boolean, excluidos = false) {
  return useQuery({
    queryKey: ["pacientes", "pagina", termo, pagina, excluidos],
    enabled,
    queryFn: async ({ signal }) => {
      const busca = prepararBuscaPacientes(termo);
      if (busca.tipo === "invalida") return { pacientes: [], total: 0 };

      const inicio = pagina * porPagina;
      let consulta = supabase.from("pacientes")
        .select("id,nome,apelido,telefone,telefone_e164,data_nascimento,created_at", { count: "exact" })
        .eq("ativo", !excluidos)
        .order("nome")
        .order("id")
        .range(inicio, inicio + porPagina - 1)
        .abortSignal(signal);
      if (busca.tipo === "documento") consulta = consulta.or(busca.filtro);
      if (busca.tipo === "nome") {
        // cada termo precisa aparecer no nome ou no apelido ("Zé" acha o José cadastrado com apelido Zé)
        for (const padrao of busca.padroes) consulta = consulta.or(filtroNomeOuApelido(padrao));
      }

      const { data, error, count } = await consulta;
      if (error?.code === "PGRST103" && pagina > 0) return { pacientes: [], total: 0 };
      if (error) throw new Error(error.message);
      return { pacientes: data, total: count ?? data.length };
    },
  });
}

export const Route = createFileRoute("/_app/pacientes/")({
  validateSearch: (search): { aba?: AbaClinica } => {
    const { aba } = search;
    return aba === "avaliacoes" || aba === "evolucoes" || aba === "documentos" ? { aba } : {};
  },
  component: Pacientes,
});

function Pacientes() {
  const me = useMe();
  return <ListaPacientes key={me.userId} me={me} />;
}

function ListaPacientes({ me }: { me: ReturnType<typeof useMe> }) {
  const queryClient = useQueryClient();
  const chaveLista = useMemo(() => ["lista-pacientes-navegacao", me.userId] as const, [me.userId]);
  // O termo pode conter dados pessoais. A lista usa apenas o cache em memória da sessão.
  const { data: { termo, pagina } } = useQuery({
    queryKey: chaveLista,
    initialData: inicioDaLista,
    enabled: false,
    gcTime: 30 * 60_000,
  });
  const [busca, setBusca] = useState(termo);
  const campoBusca = useRef<HTMLInputElement>(null);
  const [novo, setNovo] = useState(false);
  const [importar, setImportar] = useState(false);
  // Administrador pode ver os cadastros excluídos (ativo = false) para abrir a ficha e reativar
  const [excluidos, setExcluidos] = useState(false);
  const navigate = useNavigate();
  const aguardandoBusca = busca.trim() !== termo;
  const consulta = usePaginaPacientes(termo, pagina, !aguardandoBusca && me.isStaff, excluidos && me.isAdmin);
  const data = consulta.data?.pacientes ?? [];
  const total = consulta.data?.total ?? 0;
  const carregando = aguardandoBusca || consulta.isPending;
  const semResultadosPorErro = consulta.isError && !consulta.data;
  const primeiraPosicao = pagina * porPagina + 1;
  const ultimaPosicao = primeiraPosicao + data.length - 1;

  useEffect(() => {
    if (!aguardandoBusca) return;
    const timer = window.setTimeout(() => {
      queryClient.setQueryData(chaveLista, { termo: busca.trim(), pagina: 0 });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [aguardandoBusca, busca, chaveLista, queryClient]);

  function alterarPagina(proxima: number) {
    queryClient.setQueryData(chaveLista, { termo, pagina: proxima });
  }

  function limparBusca() {
    setBusca("");
    queryClient.setQueryData(chaveLista, inicioDaLista);
    campoBusca.current?.focus();
  }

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
        title={excluidos && me.isAdmin ? "Cadastros excluídos" : "Pacientes"}
        subtitle={carregando || semResultadosPorErro
          ? "Consulte os pacientes da clínica."
          : `${total} ${total === 1 ? "paciente" : "pacientes"}${excluidos && me.isAdmin ? (total === 1 ? " excluído" : " excluídos") : ""}${termo ? " na busca" : ""}`}
        actions={
          <>
            {me.isClinico && <Button variant="outline" onClick={() => setImportar(true)}><FileUp /> Fazer upload de dados do paciente</Button>}
            <Button onClick={() => setNovo(true)}><Plus /> Novo paciente</Button>
          </>
        }
      />
      {aba && <p className="mb-3 text-sm text-muted-foreground">Selecione um paciente para {destinosClinicos[aba]}.</p>}
      <div className="relative mb-4 max-w-md">
        <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={campoBusca}
          aria-label="Buscar pacientes"
          autoComplete="off"
          enterKeyHint="search"
          className="px-9"
          placeholder="Buscar por nome, telefone ou CPF"
          value={busca}
          maxLength={100}
          onChange={(event) => setBusca(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && aguardandoBusca) {
              queryClient.setQueryData(chaveLista, { termo: busca.trim(), pagina: 0 });
            }
          }}
        />
        {busca && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Limpar busca"
            className="absolute inset-y-0 right-0 size-9 text-muted-foreground"
            onClick={limparBusca}
          ><X aria-hidden="true" /></Button>
        )}
      </div>
      {me.isAdmin && (
        <button
          type="button"
          className="-mt-2 mb-4 block text-xs font-medium text-primary hover:underline"
          onClick={() => { setExcluidos((x) => !x); alterarPagina(0); }}
        >
          {excluidos ? "← Voltar aos pacientes ativos" : "Ver cadastros excluídos"}
        </button>
      )}

      {carregando ? (
        <p role="status" className="py-6 text-sm text-muted-foreground">Carregando pacientes…</p>
      ) : semResultadosPorErro ? (
        <div className="card-elegant flex flex-wrap items-center gap-3 p-4">
          <p role="alert" className="text-sm">Não foi possível carregar os pacientes.</p>
          <Button type="button" variant="outline" size="sm" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>Tentar novamente</Button>
        </div>
      ) : data.length === 0 ? (
        <div className="space-y-2">
          <Empty>{pagina > 0 ? "Nenhum paciente nesta página." : termo ? "Nenhum paciente corresponde à busca." : excluidos && me.isAdmin ? "Nenhum cadastro excluído." : "Nenhum paciente ativo cadastrado."}</Empty>
          {pagina > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => alterarPagina(0)}>Ir à primeira página</Button>
          ) : termo && (
            <Button type="button" variant="outline" size="sm" onClick={limparBusca}>Mostrar todos os pacientes</Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden card-elegant">
          <table className="w-full text-sm">
            <thead className="bg-rm-blue-soft/50 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Nome</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Telefone</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Idade</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Cadastro</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((p) => (
                <tr key={p.id} className="hover:bg-muted/40">
                  <td>
                    <Link
                      to="/pacientes/$id" params={{ id: p.id }} search={search}
                      className="flex min-h-12 items-center justify-between gap-2 px-4 py-2 font-medium hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {p.nome}
                        {p.apelido && <span className="ml-1.5 text-sm font-normal text-muted-foreground">({p.apelido})</span>}
                        <span className="block text-xs font-normal text-muted-foreground sm:hidden">
                          {formatPhone(p.telefone_e164 ?? p.telefone)}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground sm:hidden" />
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    {p.telefone_e164 ? (
                      <a
                        href={`tel:+${p.telefone_e164.replace(/\D/g, "")}`}
                        aria-label={`Ligar para ${p.nome}: ${formatPhone(p.telefone_e164)}`}
                        className="underline-offset-2 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        {formatPhone(p.telefone_e164)}
                      </a>
                    ) : formatPhone(p.telefone)}
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{idade(p.data_nascimento) ?? "—"}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{fmtDate(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!aguardandoBusca && (pagina > 0 || total > porPagina) && (
        <nav aria-label="Páginas de pacientes" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" role="status">
            {data.length > 0 ? `Exibindo ${primeiraPosicao}–${ultimaPosicao} de ${total}` : `Página ${pagina + 1}`}
          </p>
          <div className="flex gap-2">
            <Button
              type="button" variant="outline" size="sm" disabled={pagina === 0 || carregando}
              onClick={() => alterarPagina(pagina - 1)}
            >Anterior</Button>
            <Button
              type="button" variant="outline" size="sm" disabled={carregando || semResultadosPorErro || !data.length || ultimaPosicao >= total}
              onClick={() => alterarPagina(pagina + 1)}
            >Próxima</Button>
          </div>
        </nav>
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
