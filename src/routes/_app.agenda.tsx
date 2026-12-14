import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Grid2X2, List, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { distribuirSobreposicoes } from "@/lib/agenda-grade";
import { addDaysISO, fmtTime, localToISO, startOfWeekISO, STATUS_AGENDAMENTO, todayISO, weekdayLabel } from "@/lib/format";
import { Empty, NativeSelect, PageHeader, Pill } from "@/components/kit";
import { AgendamentoModal, draftFromRow, type AgendamentoDraft } from "@/components/AgendamentoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/agenda")({ component: Agenda });

const INICIO_H = 6;
const FIM_H = 22;
const PX_POR_MIN = 1.1;
const ALTURA_MIN_CARTAO = 22;
const TEMPO_MIN_CARTAO = ALTURA_MIN_CARTAO / PX_POR_MIN;
const SLOT = 30;
const TELA_ESTREITA = "(max-width: 767px)";

function observarTelaEstreita(callback: () => void) {
  const media = window.matchMedia(TELA_ESTREITA);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function dataLonga(data: string) {
  return new Date(data + "T12:00:00-03:00").toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo",
  });
}

function minutosDoDia(iso: string) {
  const [h, m] = fmtTime(iso).split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function duracaoMinutos({ inicio, fim }: { inicio: string; fim: string }) {
  return (Date.parse(fim) - Date.parse(inicio)) / 60_000;
}

function formatarMinutos(minutos: number) {
  const h = String(Math.floor(minutos / 60)).padStart(2, "0");
  const m = String(minutos % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function Agenda() {
  const me = useMe();
  const profissionais = useProfissionais();
  const profs = profissionais.data ?? [];
  const [data, setData] = useState(todayISO);
  const [visao, setVisao] = useState<"dia" | "semana">("dia");
  const [formato, setFormato] = useState<"lista" | "grade" | null>(null);
  const telaEstreita = useSyncExternalStore(
    observarTelaEstreita, () => window.matchMedia(TELA_ESTREITA).matches, () => false,
  );
  const visualizacao = formato ?? (telaEstreita ? "lista" : "grade");
  const [filtroProf, setFiltroProf] = useState<string>(me.profissional?.id ?? "todos");
  const [draft, setDraft] = useState<AgendamentoDraft | null>(null);

  const dias = useMemo(() => {
    if (visao === "dia") return [data];
    const seg = startOfWeekISO(data);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(seg, i));
  }, [data, visao]);

  const de = localToISO(dias[0] ?? data, "00:00");
  const ate = localToISO(addDaysISO(dias[dias.length - 1] ?? data, 1), "00:00");

  const consulta = useQuery({
    queryKey: ["agenda", de, ate],
    queryFn: ({ signal }) =>
      unwrap(
        supabase
          .from("agendamentos")
          .select("*, pacientes(nome, telefone, telefone_e164), servicos(nome, cor), profissionais(nome, cor)")
          .gte("inicio", de)
          .lt("inicio", ate)
          .order("inicio")
          .abortSignal(signal),
      ),
  });

  const visiveis = (consulta.data ?? []).filter(
    (a) => a.status !== "cancelado" && (filtroProf === "todos" || a.profissional_id === filtroProf),
  );
  const porDia = new Map<string, typeof visiveis>();
  for (const agendamento of visiveis) {
    const dia = todayISO(new Date(agendamento.inicio));
    const lista = porDia.get(dia);
    if (lista) lista.push(agendamento);
    else porDia.set(dia, [agendamento]);
  }

  // Colunas: na visão "dia" cada profissional é uma coluna; na "semana" cada dia é uma coluna.
  const profsColunas = filtroProf === "todos" ? profs : profs.filter((p) => p.id === filtroProf);
  const colunas =
    visao === "dia"
      ? profsColunas.map((p) => ({ key: p.id, titulo: p.nome, cor: p.cor, dia: data, profId: p.id as string | null }))
      : dias.map((d) => ({ key: d, titulo: weekdayLabel(d), cor: undefined as string | undefined, dia: d, profId: filtroProf === "todos" ? null : filtroProf }));

  const primeiroHorario = Math.min(INICIO_H, ...visiveis.map((item) => Math.floor(minutosDoDia(item.inicio) / 60)));
  const ultimoHorario = Math.min(24, Math.max(FIM_H, ...visiveis.map((item) => Math.ceil((
    minutosDoDia(item.inicio) + Math.max(TEMPO_MIN_CARTAO, duracaoMinutos(item))
  ) / 60))));
  const horas = Array.from({ length: ultimoHorario - primeiroHorario }, (_, i) => primeiroHorario + i);
  const altura = (ultimoHorario - primeiroHorario) * 60 * PX_POR_MIN;

  function novoNoSlot(dia: string, minutos: number, profId: string | null) {
    setDraft({ data: dia, hora: formatarMinutos(minutos), ...(profId ? { profissional_id: profId } : {}) });
  }

  const passo = visao === "dia" ? 1 : 7;

  return (
    <div>
      <PageHeader
        title="Agenda"
        actions={
          <Button onClick={() => setDraft({ data, ...(filtroProf !== "todos" ? { profissional_id: filtroProf } : {}) })}>
            <Plus /> Novo agendamento
          </Button>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="flex shrink-0 items-center gap-1">
              <Button size="icon" variant="outline" onClick={() => setData(addDaysISO(data, -passo))} aria-label={visao === "dia" ? "Dia anterior" : "Semana anterior"}>
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button variant="outline" onClick={() => setData(todayISO())}>Hoje</Button>
              <Button size="icon" variant="outline" onClick={() => setData(addDaysISO(data, passo))} aria-label={visao === "dia" ? "Próximo dia" : "Próxima semana"}>
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            <Input type="date" aria-label="Data da agenda" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className="min-w-0 max-w-44 flex-1 sm:w-40" />
          </div>
          <div role="group" aria-label="Período da agenda" className="flex rounded-md border p-0.5">
            {(["dia", "semana"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={visao === v}
                onClick={() => setVisao(v)}
                className={`min-h-8 rounded px-3 text-sm capitalize ${visao === v ? "bg-primary text-primary-foreground" : ""}`}
              >
                {v}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Formato da agenda" className="flex rounded-md border p-0.5">
            {([{ id: "lista", rotulo: "Lista", Icon: List }, { id: "grade", rotulo: "Grade", Icon: Grid2X2 }] as const).map(({ id, rotulo, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={visualizacao === id}
                onClick={() => setFormato(id)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded px-3 text-sm ${visualizacao === id ? "bg-primary text-primary-foreground" : ""}`}
              >
                <Icon aria-hidden="true" className="size-3.5" />{rotulo}
              </button>
            ))}
          </div>
          <NativeSelect aria-label="Filtrar por profissional" value={filtroProf} onChange={(e) => setFiltroProf(e.target.value)} className="sm:w-56">
            <option value="todos">Todos os profissionais</option>
            {profs.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </NativeSelect>
        </div>
        <p className="text-sm font-medium capitalize text-muted-foreground">
          {visao === "dia" ? dataLonga(data) : `${weekdayLabel(dias[0] ?? data)} – ${weekdayLabel(dias[dias.length - 1] ?? data)}`}
        </p>
      </div>

      {consulta.isPending || profissionais.isPending ? (
        <p role="status" className="py-6 text-sm text-muted-foreground">Carregando a agenda…</p>
      ) : consulta.isError || profissionais.isError ? (
        <div role="alert" className="card-elegant flex flex-wrap items-center gap-3 p-4">
          <p className="text-sm">Não foi possível carregar a agenda.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => {
            if (consulta.isError) void consulta.refetch();
            if (profissionais.isError) void profissionais.refetch();
          }}>Tentar novamente</Button>
        </div>
      ) : visualizacao === "lista" ? (
        porDia.size === 0 ? (
          <Empty>{filtroProf === "todos" ? "Nenhum agendamento neste período." : "Nenhum agendamento para este profissional no período."}</Empty>
        ) : (
          <div className="space-y-4" aria-label="Atendimentos por dia">
            {[...porDia].map(([dia, agendamentos]) => (
              <section key={dia} className="card-elegant overflow-hidden">
                {visao === "semana" && <h2 className="border-b bg-rm-blue-soft/50 px-4 py-3 text-sm font-semibold capitalize">{dataLonga(dia)}</h2>}
                <ul className="divide-y">
                  {agendamentos.map((a) => {
                    const status = STATUS_AGENDAMENTO[a.status];
                    return (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => setDraft(draftFromRow(a))}
                          className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 px-4 py-3 text-left hover:bg-muted/40 focus-visible:outline-ring sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
                        >
                          <span className="flex min-w-14 flex-col border-r pr-3 text-sm font-semibold tabular-nums">
                            <time dateTime={a.inicio}>{fmtTime(a.inicio)}</time>
                            <time dateTime={a.fim} className="text-xs font-normal text-muted-foreground">{fmtTime(a.fim)}</time>
                          </span>
                          <span className="min-w-0">
                            <span className="block break-words text-sm font-semibold">{a.pacientes?.nome ?? "Paciente"}</span>
                            <span className="mt-0.5 block break-words text-xs text-muted-foreground">
                              {a.servicos?.nome ?? "Atendimento"}{a.profissionais ? ` · ${a.profissionais.nome}` : ""}
                            </span>
                          </span>
                          {status && <Pill className={`col-start-2 justify-self-start sm:col-auto ${status.cls}`}>{status.label}</Pill>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : colunas.length === 0 ? (
        <Empty>Cadastre profissionais para começar a agendar.</Empty>
      ) : (
        <div className="overflow-x-auto card-elegant">
          <div className="flex min-w-max">
            <div className="sticky left-0 z-10 w-14 shrink-0 border-r bg-card">
              <div className="h-10 border-b" />
              <div className="relative" style={{ height: altura }}>
                {horas.map((h) => (
                  <div key={h} className="absolute right-1 -translate-y-2 text-[11px] text-muted-foreground" style={{ top: (h - primeiroHorario) * 60 * PX_POR_MIN }}>
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>
            </div>

            {colunas.map((col) => {
              const doCol = (porDia.get(col.dia) ?? []).filter((a) => col.profId === null || a.profissional_id === col.profId);
              const posicoes = distribuirSobreposicoes(doCol, TEMPO_MIN_CARTAO * 60_000);
              const faixas = Math.max(1, ...posicoes.map(({ total }) => total));
              return (
                <div key={col.key} className="w-48 shrink-0 border-r last:border-r-0 sm:w-56"
                  style={faixas > 1 ? { minWidth: faixas * 136 } : undefined}>
                  <div className="flex h-10 items-center gap-2 border-b px-3 text-sm font-semibold">
                    {col.cor && <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.cor }} />}
                    <span title={col.titulo} className="truncate capitalize">{col.titulo}</span>
                  </div>
                  <div className="relative" style={{ height: altura }}>
                    {Array.from({ length: ((ultimoHorario - primeiroHorario) * 60) / SLOT }, (_, i) => {
                      const minutos = primeiroHorario * 60 + i * SLOT;
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-label={`Agendar em ${weekdayLabel(col.dia)} às ${formatarMinutos(minutos)}${visao === "dia" ? ` com ${col.titulo}` : ""}`}
                          className={`absolute inset-x-0 hover:bg-primary-soft/60 ${i % 2 === 0 ? "border-t" : "border-t border-dashed border-border/50"}`}
                          style={{ top: i * SLOT * PX_POR_MIN, height: SLOT * PX_POR_MIN }}
                          onClick={() => novoNoSlot(col.dia, minutos, col.profId)}
                        />
                      );
                    })}
                    {posicoes.map(({ agendamento: a, faixa, total }) => {
                      const ini = minutosDoDia(a.inicio) - primeiroHorario * 60;
                      const dur = duracaoMinutos(a);
                      const p = a.profissionais;
                      const st = STATUS_AGENDAMENTO[a.status];
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setDraft(draftFromRow(a))}
                          title={`${fmtTime(a.inicio)} · ${a.pacientes?.nome ?? "Paciente"} · ${a.servicos?.nome ?? "Atendimento"}`}
                          className={`absolute overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm ring-1 hover:ring-primary ${a.status === "solicitado" ? "bg-warning-soft/70 ring-warning/40 ring-dashed" : "bg-white ring-black/5"}`}
                          style={{
                            top: Math.max(0, ini * PX_POR_MIN),
                            height: Math.max(ALTURA_MIN_CARTAO, dur * PX_POR_MIN - 2),
                            left: `calc(${(faixa * 100) / total}% + 4px)`,
                            width: `calc(${100 / total}% - 8px)`,
                            borderLeftColor: p?.cor ?? "#0784CC",
                          }}
                        >
                          <div className="truncate font-semibold">{a.pacientes?.nome}</div>
                          <div className="truncate text-muted-foreground">
                            {fmtTime(a.inicio)} · {a.servicos?.nome ?? "Atendimento"}
                            {visao === "semana" && filtroProf === "todos" && p ? ` · ${p.nome.split(" ")[0]}` : ""}
                          </div>
                          {st && a.status !== "agendado" && <div className={`mt-0.5 inline-block rounded px-1 text-[10px] ${st.cls}`}>{st.label}</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AgendamentoModal draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}
