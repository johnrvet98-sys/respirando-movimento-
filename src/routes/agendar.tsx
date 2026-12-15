import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarCheck2, CheckCircle2, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { dadosAgendamentoOnline, horariosDisponiveis, solicitarAgendamento } from "@/lib/agendamento-online.functions";
import { addDaysISO, fmtDate, fmtMoney, fmtTime, todayISO, weekdayLabel } from "@/lib/format";
import { Field } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/agendar")({
  loader: () => dadosAgendamentoOnline(),
  errorComponent: FalhaAgendamento,
  head: () => ({
    meta: [
      { title: "Agende seu horário — Respirando Movimento" },
      { name: "description", content: "Agende sua sessão de fisioterapia ou Pilates na Respirando Movimento." },
    ],
  }),
  component: Agendar,
});

const dadosIniciais = { nome: "", telefone: "", email: "", nascimento: "", observacoes: "", consentimento: false };
const diasPorPagina = 7;

type Slot = { inicio: string; profissional_id: string; profissional_nome: string };
type Disponibilidade = { chave: string; slots: Slot[] } | { chave: string; erro: true };

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <main className="silk-surface min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <header className="mb-5 flex items-center gap-3 px-1">
          <img src="/logo.png" alt="" className="size-14 object-contain" />
          <p className="font-display text-lg font-bold">Respirando Movimento</p>
        </header>
        {children}
      </div>
    </main>
  );
}

function FalhaAgendamento({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [tentando, setTentando] = useState(false);

  async function tentar() {
    setTentando(true);
    try {
      await router.invalidate();
      reset();
    } finally {
      setTentando(false);
    }
  }

  return (
    <Moldura>
      <section className="card-elegant space-y-3 p-4 sm:p-5">
        <h1 className="text-xl font-semibold">Agendamento online</h1>
        <p role="alert" className="text-sm">Não foi possível carregar o agendamento agora.</p>
        <Button type="button" variant="outline" disabled={tentando} onClick={() => void tentar()}>
          {tentando ? "Carregando…" : "Tentar novamente"}
        </Button>
      </section>
    </Moldura>
  );
}

function Agendar() {
  const info = Route.useLoaderData();
  const [servicoId, setServicoId] = useState("");
  const [profId, setProfId] = useState<string>("qualquer");
  const [data, setData] = useState("");
  const [paginaDias, setPaginaDias] = useState(0);
  const [disponibilidade, setDisponibilidade] = useState<Disponibilidade | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [dados, setDados] = useState(dadosIniciais);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [conflito, setConflito] = useState("");
  const bloqueio = useRef(false);
  const tituloHorarios = useRef<HTMLHeadingElement>(null);
  const tituloDados = useRef<HTMLHeadingElement>(null);
  const tituloSucesso = useRef<HTMLHeadingElement>(null);
  const [recarregar, setRecarregar] = useState(0);
  const [feito, setFeito] = useState<{ profissional: string; servico: string } | null>(null);

  const servico = info.servicos.find((s) => s.id === servicoId);
  const hoje = todayISO();
  const ultimaPaginaDias = Math.floor(Math.max(0, info.diasMax) / diasPorPagina);
  const paginaAtual = Math.min(paginaDias, ultimaPaginaDias);
  const primeiroDia = paginaAtual * diasPorPagina;
  const dias = Array.from({ length: Math.min(diasPorPagina, info.diasMax - primeiroDia + 1) }, (_, i) => addDaysISO(hoje, primeiroDia + i));

  const chave = `${servicoId}:${profId}:${data}:${recarregar}`;
  const resultado = disponibilidade?.chave === chave ? disponibilidade : null;

  useEffect(() => {
    if (!servicoId || !data) return;
    let vivo = true;
    horariosDisponiveis({ data: { servicoId, profissionalId: profId === "qualquer" ? null : profId, data } })
      .then((slots) => { if (vivo) setDisponibilidade({ chave, slots }); })
      .catch(() => { if (vivo) setDisponibilidade({ chave, erro: true }); });
    return () => { vivo = false; };
  }, [servicoId, profId, data, chave]);

  useEffect(() => {
    if (feito) tituloSucesso.current?.focus();
    else if (slot) tituloDados.current?.focus();
    else if (conflito) tituloHorarios.current?.focus();
  }, [feito, slot, conflito]);

  function limparHorario() {
    setSlot(null);
    setConflito("");
    setErroEnvio("");
  }

  function mudarFiltro(atualizar: () => void) {
    limparHorario();
    setDisponibilidade(null);
    atualizar();
  }

  function iniciarOutroPedido() {
    limparHorario();
    setFeito(null);
    setData("");
    setPaginaDias(0);
    setDisponibilidade(null);
    setDados(dadosIniciais);
  }

  async function confirmar() {
    if (!slot || !servicoId || bloqueio.current) return;
    if (dados.nome.trim().length < 3) return setErroEnvio("Informe seu nome completo.");
    if (dados.telefone.replace(/\D/g, "").length < 10) return setErroEnvio("Informe seu celular com DDD.");
    setErroEnvio("");
    bloqueio.current = true;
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
      else if (r.conflito) {
        setConflito(r.error);
        setSlot(null);
        setRecarregar((n) => n + 1);
      } else setErroEnvio(r.error);
    } catch {
      setErroEnvio("Não foi possível enviar o pedido. Verifique sua conexão e tente novamente.");
    } finally {
      bloqueio.current = false;
      setEnviando(false);
    }
  }

  if (!info.ativo) {
    return (
      <Moldura>
        <div className="card-elegant mt-4 p-5 text-center sm:p-8">
          <p>O agendamento online está indisponível no momento.</p>
          {info.clinica.telefone && <p className="mt-2 text-sm text-muted-foreground">Fale com a gente: {info.clinica.telefone}</p>}
        </div>
      </Moldura>
    );
  }

  if (feito && slot) {
    return (
      <Moldura>
        <div className="card-elegant mt-4 p-5 text-center sm:p-8">
          <CheckCircle2 className="mx-auto h-12 w-12 text-rm-green" />
          <h1 ref={tituloSucesso} tabIndex={-1} className="mt-3 text-xl">Pedido enviado!</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {feito.servico} com {feito.profissional}, {fmtDate(slot.inicio)} às {fmtTime(slot.inicio)}.
            <br />{dados.consentimento
              ? "A clínica vai confirmar seu horário pelo WhatsApp."
              : "Aguarde a confirmação da clínica."}
          </p>
          <Button className="mt-6" variant="outline" onClick={iniciarOutroPedido}>Agendar outro horário</Button>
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

      <form onSubmit={(event) => { event.preventDefault(); void confirmar(); }}>
        <fieldset className="min-w-0 space-y-4" disabled={enviando}>
          <section className="card-elegant p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">1. Serviço</h2>
            <div className="grid gap-2">
              {info.servicos.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={servicoId === s.id}
                  onClick={() => { if (servicoId !== s.id) mudarFiltro(() => setServicoId(s.id)); }}
                  className={`rounded-xl border px-4 py-3 text-left transition ${servicoId === s.id ? "border-rm-blue bg-rm-blue-soft/60 ring-1 ring-rm-blue" : "hover:bg-muted"}`}
                >
                  <div className="flex flex-wrap justify-between gap-x-2 font-medium">
                    <span>{s.nome}</span>
                    {s.valor != null && <span className="text-sm text-rm-gray">{fmtMoney(Number(s.valor))}</span>}
                  </div>
                  <div className="flex items-start gap-1 text-xs text-muted-foreground"><Clock aria-hidden="true" className="mt-0.5 size-3 shrink-0" /> {s.duracao_min} min {s.descricao ? `· ${s.descricao}` : ""}</div>
                </button>
              ))}
              {info.servicos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum serviço disponível para agendamento online.</p>}
            </div>
          </section>

          {servico && (
            <section className="card-elegant p-4 sm:p-5">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">2. Profissional e dia</h2>
              <div className="mb-3 flex flex-wrap gap-2">
                {[{ id: "qualquer", nome: "Sem preferência" }, ...info.profissionais].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={profId === p.id}
                    onClick={() => { if (profId !== p.id) mudarFiltro(() => setProfId(p.id)); }}
                    className={`min-h-11 rounded-full border px-3 py-1.5 text-sm ${profId === p.id ? "border-rm-blue bg-rm-blue text-white" : "hover:bg-muted"}`}
                  >
                    {p.nome}
                  </button>
                ))}
              </div>
              {ultimaPaginaDias > 0 && (
                <div className="mb-2 flex justify-between gap-2" role="group" aria-label="Navegar pelas datas">
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 px-2" disabled={paginaAtual === 0} onClick={() => setPaginaDias(paginaAtual - 1)}>
                    <ChevronLeft aria-hidden="true" /> Dias anteriores
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="min-h-11 px-2" disabled={paginaAtual === ultimaPaginaDias} onClick={() => setPaginaDias(paginaAtual + 1)}>
                    Próximos dias <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              )}
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7" role="group" aria-label="Dias disponíveis para consulta">
                {dias.map((d) => {
                  const rotulo = weekdayLabel(d);
                  const [sem, dm] = rotulo.split(", ");
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-label={rotulo}
                      aria-pressed={data === d}
                      onClick={() => { if (data !== d) mudarFiltro(() => setData(d)); }}
                      className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2 text-sm ${data === d ? "border-rm-blue bg-rm-blue text-white" : "hover:bg-muted"}`}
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
            <section className="card-elegant p-4 sm:p-5">
              <h2 ref={tituloHorarios} tabIndex={-1} className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">3. Horário</h2>
              {conflito && <p role="alert" className="mb-3 text-sm font-medium text-destructive">{conflito}</p>}
              {resultado === null ? (
                <p role="status" className="text-sm text-muted-foreground">Buscando horários…</p>
              ) : "erro" in resultado ? (
                <div className="space-y-3">
                  <p role="alert" className="text-sm">Não foi possível consultar os horários.</p>
                  <Button type="button" variant="outline" onClick={() => setRecarregar((n) => n + 1)}>Tentar novamente</Button>
                </div>
              ) : resultado.slots.length === 0 ? (
                <p className="text-sm text-muted-foreground">Não há horários livres nesse dia. Escolha outra data.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {resultado.slots.map((s) => (
                    <button
                      key={s.inicio + s.profissional_id}
                      type="button"
                      aria-pressed={slot?.inicio === s.inicio && slot.profissional_id === s.profissional_id}
                      onClick={() => { setSlot(s); setConflito(""); setErroEnvio(""); }}
                      className={`min-h-11 rounded-lg border px-2 py-2 text-sm font-medium ${slot?.inicio === s.inicio && slot.profissional_id === s.profissional_id ? "border-rm-green-deep bg-rm-green text-white" : "hover:bg-muted"}`}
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
            <section className="card-elegant p-4 sm:p-5">
              <h2 ref={tituloDados} tabIndex={-1} className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-rm-gray">4. Seus dados</h2>
              <div className="mb-3 rounded-lg bg-rm-blue-soft/60 px-3 py-2 text-sm">
                <CalendarCheck2 className="mr-1 inline h-4 w-4 text-rm-blue" />
                {servico?.nome} · {fmtDate(slot.inicio)} às {fmtTime(slot.inicio)} · {slot.profissional_nome}
              </div>
              <div className="space-y-3">
                <Field label="Nome completo">
                  <Input autoComplete="name" required minLength={3} maxLength={120} value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })} />
                </Field>
                <Field label="Celular com DDD">
                  <Input type="tel" autoComplete="tel" required maxLength={30} value={dados.telefone} onChange={(e) => setDados({ ...dados, telefone: e.target.value })} />
                </Field>
                <Field label="E-mail (opcional)">
                  <Input type="email" autoComplete="email" maxLength={160} value={dados.email} onChange={(e) => setDados({ ...dados, email: e.target.value })} />
                </Field>
                <Field label="Data de nascimento (opcional)">
                  <Input type="date" autoComplete="bday" min="0001-01-01" max={hoje} value={dados.nascimento} onChange={(e) => setDados({ ...dados, nascimento: e.target.value })} />
                </Field>
                <Field label="Observações (opcional)">
                  <Textarea rows={2} maxLength={500} value={dados.observacoes} onChange={(e) => setDados({ ...dados, observacoes: e.target.value })} />
                </Field>
                <label className="flex items-start gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" className="mt-0.5" checked={dados.consentimento} onChange={(e) => setDados({ ...dados, consentimento: e.target.checked })} />
                  Aceito receber a confirmação e lembretes do meu horário pelo WhatsApp.
                </label>
                {erroEnvio && <p role="alert" className="text-sm text-destructive">{erroEnvio}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="ghost" onClick={() => { limparHorario(); tituloHorarios.current?.focus(); }}><ArrowLeft aria-hidden="true" /> Trocar horário</Button>
                  <Button className="flex-1" size="lg" type="submit">{enviando ? "Enviando…" : "Solicitar horário"}</Button>
                </div>
              </div>
            </section>
          )}
        </fieldset>
      </form>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        {info.clinica.nome}{info.clinica.endereco ? ` · ${info.clinica.endereco}` : ""}{info.clinica.telefone ? ` · ${info.clinica.telefone}` : ""}
      </p>
    </Moldura>
  );
}
