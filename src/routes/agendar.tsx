import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CalendarCheck2, CheckCircle2, Clock } from "lucide-react";
import { dadosAgendamentoOnline, horariosDisponiveis, solicitarAgendamento } from "@/lib/agendamento-online.functions";
import { addDaysISO, fmtDate, fmtMoney, fmtTime, todayISO, weekdayLabel } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/agendar")({
  loader: () => dadosAgendamentoOnline(),
  head: () => ({
    meta: [
      { title: "Agende seu horário — Respirando Movimento" },
      { name: "description", content: "Agende sua sessão de fisioterapia ou Pilates na Respirando Movimento." },
    ],
  }),
  component: Agendar,
});

type Slot = { inicio: string; profissional_id: string; profissional_nome: string };

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="silk-surface min-h-screen px-4 py-8">
      <div className="mx-auto max-w-xl">
        <img src="/logo.png" alt="Respirando Movimento" className="mx-auto h-36 w-36 object-contain" />
        {children}
      </div>
    </div>
  );
}

function Agendar() {
  const info = Route.useLoaderData();
  const [servicoId, setServicoId] = useState("");
  const [profId, setProfId] = useState<string>("qualquer");
  const [data, setData] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [dados, setDados] = useState({ nome: "", telefone: "", email: "", nascimento: "", observacoes: "", consentimento: true });
  const [enviando, setEnviando] = useState(false);
  const [recarregar, setRecarregar] = useState(0);
  const [feito, setFeito] = useState<{ profissional: string; servico: string } | null>(null);

  const servico = info.servicos.find((s) => s.id === servicoId);
  const dias = Array.from({ length: Math.min(info.diasMax, 21) }, (_, i) => addDaysISO(todayISO(), i));

  useEffect(() => {
    setSlot(null);
    if (!servicoId || !data) return setSlots(null);
    let vivo = true;
    setSlots(null);
    horariosDisponiveis({ data: { servicoId, profissionalId: profId === "qualquer" ? null : profId, data } })
      .then((r) => vivo && setSlots(r))
      .catch(() => vivo && setSlots([]));
    return () => {
      vivo = false;
    };
  }, [servicoId, profId, data, recarregar]);

  async function confirmar() {
    if (!slot || !servicoId) return;
    if (dados.nome.trim().length < 3) return void toast.error("Informe seu nome completo");
    if (dados.telefone.replace(/\D/g, "").length < 10) return void toast.error("Informe seu celular com DDD");
    setEnviando(true);
    try {
      const r = await solicitarAgendamento({
        data: {
          servicoId,
          profissionalId: slot.profissional_id,
          inicio: slot.inicio,
          nome: dados.nome,
          telefone: dados.telefone,
          email: dados.email,
          nascimento: dados.nascimento,
          observacoes: dados.observacoes,
          consentimento: dados.consentimento,
        },
      });
      if (r.ok) setFeito({ profissional: r.profissional, servico: r.servico });
      else {
        toast.error(r.error);
        setRecarregar((n) => n + 1);
      }
    } catch {
      toast.error("Não foi possível enviar. Verifique sua conexão.");
    } finally {
      setEnviando(false);
    }
  }

  if (!info.ativo) {
    return (
      <Moldura>
        <div className="card-elegant mt-4 p-8 text-center">
          <p>O agendamento online está indisponível no momento.</p>
          {info.clinica.telefone && <p className="mt-2 text-sm text-muted-foreground">Fale com a gente: {info.clinica.telefone}</p>}
        </div>
      </Moldura>
    );
  }

  if (feito && slot) {
    return (
      <Moldura>
        <div className="card-elegant mt-4 p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-rm-green" />
          <h1 className="mt-3 text-xl">Pedido enviado!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {feito.servico} com {feito.profissional}, {fmtDate(slot.inicio)} às {fmtTime(slot.inicio)}.
            <br />A clínica vai confirmar seu horário pelo WhatsApp em breve.
          </p>
          <Button className="mt-6" variant="outline" onClick={() => { setFeito(null); setSlot(null); setData(""); }}>Agendar outro horário</Button>
        </div>
      </Moldura>
    );
  }

  return (
    <Moldura>
      <div className="mb-6 text-center">
        <h1 className="text-2xl">Agende seu horário</h1>
        <div className="brand-rule mx-auto mt-2" />
        <p className="mt-3 text-sm text-muted-foreground">Escolha o serviço, o dia e um horário livre.</p>
      </div>

      <div className="space-y-4">
        <section className="card-elegant p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">1. Serviço</h2>
          <div className="grid gap-2">
            {info.servicos.map((s) => (
              <button
                key={s.id}
                onClick={() => setServicoId(s.id)}
                className={`rounded-xl border px-4 py-3 text-left transition ${servicoId === s.id ? "border-rm-blue bg-rm-blue-soft/60 ring-1 ring-rm-blue" : "hover:bg-muted"}`}
              >
                <div className="flex justify-between font-medium">
                  <span>{s.nome}</span>
                  {s.valor != null && <span className="text-sm text-rm-gray">{fmtMoney(Number(s.valor))}</span>}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> {s.duracao_min} min {s.descricao ? `· ${s.descricao}` : ""}</div>
              </button>
            ))}
            {info.servicos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum serviço disponível para agendamento online.</p>}
          </div>
        </section>

        {servico && (
          <section className="card-elegant p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">2. Profissional e dia</h2>
            <div className="mb-3 flex flex-wrap gap-2">
              {[{ id: "qualquer", nome: "Sem preferência" }, ...info.profissionais].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setProfId(p.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${profId === p.id ? "border-rm-blue bg-rm-blue text-white" : "hover:bg-muted"}`}
                >
                  {p.nome}
                </button>
              ))}
            </div>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {dias.map((d) => {
                const [sem, dm] = weekdayLabel(d).split(", ");
                return (
                  <button
                    key={d}
                    onClick={() => setData(d)}
                    className={`flex min-w-16 flex-col items-center rounded-xl border px-3 py-2 text-sm ${data === d ? "border-rm-blue bg-rm-blue text-white" : "hover:bg-muted"}`}
                  >
                    <span className="text-[11px] uppercase opacity-80">{sem?.replace(".", "")}</span>
                    <span className="font-semibold">{dm}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {servico && data && (
          <section className="card-elegant p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">3. Horário</h2>
            {slots === null ? (
              <p className="text-sm text-muted-foreground">Buscando horários…</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">Não há horários livres nesse dia. Escolha outra data.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((s) => (
                  <button
                    key={s.inicio + s.profissional_id}
                    onClick={() => setSlot(s)}
                    className={`rounded-lg border px-2 py-2 text-sm font-medium ${slot?.inicio === s.inicio && slot.profissional_id === s.profissional_id ? "border-rm-green-deep bg-rm-green text-white" : "hover:bg-muted"}`}
                  >
                    {fmtTime(s.inicio)}
                    {profId !== "qualquer" ? null : <span className="block truncate text-[10px] font-normal opacity-80">{s.profissional_nome.split(" ")[0]}</span>}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {slot && (
          <section className="card-elegant p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">4. Seus dados</h2>
            <div className="mb-3 rounded-lg bg-rm-blue-soft/60 px-3 py-2 text-sm">
              <CalendarCheck2 className="mr-1 inline h-4 w-4 text-rm-blue" />
              {servico?.nome} · {fmtDate(slot.inicio)} às {fmtTime(slot.inicio)} · {slot.profissional_nome}
            </div>
            <div className="space-y-3">
              <Input placeholder="Nome completo" value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })} />
              <Input placeholder="Celular / WhatsApp com DDD" inputMode="tel" value={dados.telefone} onChange={(e) => setDados({ ...dados, telefone: e.target.value })} />
              <Input placeholder="E-mail (opcional)" type="email" value={dados.email} onChange={(e) => setDados({ ...dados, email: e.target.value })} />
              <label className="block text-xs text-muted-foreground">
                Data de nascimento (opcional)
                <Input type="date" value={dados.nascimento} onChange={(e) => setDados({ ...dados, nascimento: e.target.value })} />
              </label>
              <Textarea rows={2} placeholder="Quer contar algo? (opcional)" value={dados.observacoes} onChange={(e) => setDados({ ...dados, observacoes: e.target.value })} />
              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input type="checkbox" className="mt-0.5" checked={dados.consentimento} onChange={(e) => setDados({ ...dados, consentimento: e.target.checked })} />
                Aceito receber a confirmação e lembretes do meu horário pelo WhatsApp.
              </label>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setSlot(null)}><ArrowLeft /> Voltar</Button>
                <Button className="flex-1" size="lg" disabled={enviando} onClick={() => void confirmar()}>{enviando ? "Enviando…" : "Solicitar horário"}</Button>
              </div>
            </div>
          </section>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        {info.clinica.nome}{info.clinica.endereco ? ` · ${info.clinica.endereco}` : ""}{info.clinica.telefone ? ` · ${info.clinica.telefone}` : ""}
      </p>
    </Moldura>
  );
}
