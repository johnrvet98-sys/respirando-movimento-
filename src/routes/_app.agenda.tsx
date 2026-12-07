import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { addDaysISO, fmtTime, localToISO, startOfWeekISO, STATUS_AGENDAMENTO, todayISO, weekdayLabel } from "@/lib/format";
import { NativeSelect, PageHeader } from "@/components/kit";
import { AgendamentoModal, draftFromRow, type AgendamentoDraft } from "@/components/AgendamentoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/agenda")({ component: Agenda });

const INICIO_H = 6;
const FIM_H = 22;
const PX_POR_MIN = 1.1;
const SLOT = 30;

function minutosDoDia(iso: string) {
  const [h, m] = fmtTime(iso).split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function Agenda() {
  const me = useMe();
  const { data: profs = [] } = useProfissionais();
  const [data, setData] = useState(todayISO());
  const [visao, setVisao] = useState<"dia" | "semana">("dia");
  const [filtroProf, setFiltroProf] = useState<string>(me.profissional?.id ?? "todos");
  const [draft, setDraft] = useState<AgendamentoDraft | null>(null);

  const dias = useMemo(() => {
    if (visao === "dia") return [data];
    const seg = startOfWeekISO(data);
    return Array.from({ length: 6 }, (_, i) => addDaysISO(seg, i)); // segunda a sábado
  }, [data, visao]);

  const de = localToISO(dias[0] ?? data, "00:00");
  const ate = localToISO(addDaysISO(dias[dias.length - 1] ?? data, 1), "00:00");

  const { data: ags = [] } = useQuery({
    queryKey: ["agenda", de, ate],
    queryFn: () =>
      unwrap(
        supabase
          .from("agendamentos")
          .select("*, pacientes(nome, telefone, telefone_e164), servicos(nome, cor)")
          .gte("inicio", de)
          .lt("inicio", ate)
          .order("inicio"),
      ),
  });

  const visiveis = ags.filter((a) => a.status !== "cancelado" && (filtroProf === "todos" || a.profissional_id === filtroProf));

  // Colunas: na visão "dia" cada profissional é uma coluna; na "semana" cada dia é uma coluna.
  const profsColunas = filtroProf === "todos" ? profs : profs.filter((p) => p.id === filtroProf);
  const colunas =
    visao === "dia"
      ? profsColunas.map((p) => ({ key: p.id, titulo: p.nome, cor: p.cor, dia: data, profId: p.id as string | null }))
      : dias.map((d) => ({ key: d, titulo: weekdayLabel(d), cor: undefined as string | undefined, dia: d, profId: filtroProf === "todos" ? null : filtroProf }));

  const horas = Array.from({ length: FIM_H - INICIO_H }, (_, i) => INICIO_H + i);
  const altura = (FIM_H - INICIO_H) * 60 * PX_POR_MIN;
  const profById = (id: string) => profs.find((p) => p.id === id);

  function novoNoSlot(dia: string, minutos: number, profId: string | null) {
    const h = String(Math.floor(minutos / 60)).padStart(2, "0");
    const m = String(minutos % 60).padStart(2, "0");
    setDraft({ data: dia, hora: `${h}:${m}`, ...(profId ? { profissional_id: profId } : {}) });
  }

  const passo = visao === "dia" ? 1 : 7;

  return (
    <div>
      <PageHeader
        title="Agenda"
        subtitle="Horários separados por profissional. O sistema bloqueia dois atendimentos no mesmo horário para o mesmo profissional."
        actions={
          <Button onClick={() => setDraft({ data })}>
            <Plus /> Novo agendamento
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => setData(addDaysISO(data, -passo))} aria-label="Anterior">
            <ChevronLeft />
          </Button>
          <Button variant="outline" onClick={() => setData(todayISO())}>Hoje</Button>
          <Button size="icon" variant="outline" onClick={() => setData(addDaysISO(data, passo))} aria-label="Próximo">
            <ChevronRight />
          </Button>
        </div>
        <Input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} className="w-40" />
        <div className="flex rounded-md border p-0.5">
          {(["dia", "semana"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVisao(v)}
              className={`rounded px-3 py-1 text-sm capitalize ${visao === v ? "bg-primary text-primary-foreground" : ""}`}
            >
              {v}
            </button>
          ))}
        </div>
        <NativeSelect value={filtroProf} onChange={(e) => setFiltroProf(e.target.value)} className="w-56">
          <option value="todos">Todos os profissionais</option>
          {profs.map((p) => (
            <option key={p.id} value={p.id}>{p.nome}</option>
          ))}
        </NativeSelect>
        <div className="ml-auto text-sm font-medium capitalize text-muted-foreground">
          {visao === "dia"
            ? new Date(data + "T12:00:00-03:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
            : `${weekdayLabel(dias[0] ?? data)} – ${weekdayLabel(dias[dias.length - 1] ?? data)}`}
        </div>
      </div>

      {colunas.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Cadastre os profissionais em Configurações para começar a agendar.
        </div>
      ) : (
        <div className="overflow-x-auto card-elegant">
          <div className="flex min-w-max">
            <div className="sticky left-0 z-10 w-14 shrink-0 border-r bg-card">
              <div className="h-10 border-b" />
              <div className="relative" style={{ height: altura }}>
                {horas.map((h) => (
                  <div key={h} className="absolute right-1 -translate-y-2 text-[11px] text-muted-foreground" style={{ top: (h - INICIO_H) * 60 * PX_POR_MIN }}>
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>
            </div>

            {colunas.map((col) => {
              const doCol = visiveis.filter(
                (a) => todayISO(new Date(a.inicio)) === col.dia && (col.profId === null || a.profissional_id === col.profId),
              );
              return (
                <div key={col.key} className="w-48 shrink-0 border-r last:border-r-0 sm:w-56">
                  <div className="flex h-10 items-center gap-2 border-b px-3 text-sm font-semibold">
                    {col.cor && <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.cor }} />}
                    <span className="truncate capitalize">{col.titulo}</span>
                  </div>
                  <div className="relative" style={{ height: altura }}>
                    {Array.from({ length: ((FIM_H - INICIO_H) * 60) / SLOT }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label="Agendar neste horário"
                        className={`absolute inset-x-0 hover:bg-primary-soft/60 ${i % 2 === 0 ? "border-t" : "border-t border-dashed border-border/50"}`}
                        style={{ top: i * SLOT * PX_POR_MIN, height: SLOT * PX_POR_MIN }}
                        onClick={() => novoNoSlot(col.dia, INICIO_H * 60 + i * SLOT, col.profId)}
                      />
                    ))}
                    {doCol.map((a) => {
                      const ini = minutosDoDia(a.inicio) - INICIO_H * 60;
                      const dur = (new Date(a.fim).getTime() - new Date(a.inicio).getTime()) / 60000;
                      const p = profById(a.profissional_id);
                      const st = STATUS_AGENDAMENTO[a.status];
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setDraft(draftFromRow(a))}
                          className={`absolute inset-x-1 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm ring-1 hover:ring-primary ${a.status === "solicitado" ? "bg-warning-soft/70 ring-warning/40 ring-dashed" : "bg-white ring-black/5"}`}
                          style={{ top: Math.max(0, ini * PX_POR_MIN), height: Math.max(22, dur * PX_POR_MIN - 2), borderLeftColor: p?.cor ?? "#0784CC" }}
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
