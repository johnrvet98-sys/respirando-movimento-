// Respira: bolinha flutuante (arrastável para os cantos) que abre o chat da assistente.
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarCheck, CalendarX, Check, ExternalLink, Loader2, MessageCircle, Mic, MicOff, Send, Sparkles, Trash2, UserCheck, Wallet, X } from "lucide-react";
import { conversarRespira, executarAcaoRespira, type AcaoRespira, type Link as LinkRespira } from "@/lib/respira.functions";
import { useNavigate } from "@tanstack/react-router";
import { errMsg } from "@/lib/format";
import { useMe } from "@/lib/session";

type EstadoAcao = "executando" | "ok" | "cancelada" | "erro";
type Msg = { role: "user" | "assistant"; content: string; sugestoes?: string[]; links?: LinkRespira[]; acoes?: (AcaoRespira & { estado?: EstadoAcao; info?: string })[]; erro?: boolean };
type Canto = "tl" | "tr" | "bl" | "br";

const TITULO_CARTAO: Record<AcaoRespira["tipo"], string> = {
  agendar: "Novo agendamento",
  agendar_serie: "Agendamento fixo semanal",
  remarcar: "Remarcar",
  cancelar: "Cancelar atendimento",
  status: "Atualizar atendimento",
  whatsapp: "Enviar WhatsApp",
  lembretes: "Enviar lembretes",
  mover_lead: "Mover no CRM",
  pagamento: "Registrar pagamento",
  atualizar_telefone: "Atualizar telefone",
};

const TAM = 58;
const MARGEM = 16;
const CHAVE_CANTO = "respira-canto";

function lerCanto(): Canto {
  try {
    const valor: unknown = JSON.parse(localStorage.getItem(CHAVE_CANTO) ?? "null");
    if (valor === "tl" || valor === "tr" || valor === "bl" || valor === "br") return valor;
  } catch {
    // Preferência antiga ou indisponível.
  }
  return "br";
}
function gravar(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* modo privado */
  }
}

function posicaoDoCanto(c: Canto) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const baixo = h - TAM - MARGEM - 8;
  return { x: c.endsWith("l") ? MARGEM : w - TAM - MARGEM, y: c.startsWith("t") ? MARGEM + 64 : baixo };
}

function medirPainel(canto: Canto) {
  const viewport = window.visualViewport;
  const alturaVisivel = viewport?.height ?? window.innerHeight;
  const topoVisivel = (viewport?.offsetTop ?? 0) + 8;
  const fimVisivel = topoVisivel + alturaVisivel - 16;
  const ancora = posicaoDoCanto(canto).y;
  const abaixoDaBolha = canto.startsWith("t");
  let topo = abaixoDaBolha ? Math.max(topoVisivel, ancora + TAM + 10) : topoVisivel;
  let fim = abaixoDaBolha ? fimVisivel : Math.min(fimVisivel, ancora - 6);
  const compacto = fim - topo < 180;
  if (compacto) {
    topo = topoVisivel;
    fim = fimVisivel;
  }
  const height = Math.max(0, Math.min(fim - topo, 600, compacto ? alturaVisivel : alturaVisivel * 0.78));
  return { top: abaixoDaBolha ? topo : fim - height, height };
}

const SUGESTOES = ["O que você consegue fazer?", "Resumo do dia", "Agenda de hoje", "Horários livres amanhã", "Abra o CRM"];
// No fim do dia (a partir das 17h) a pergunta mais comum passa a ser o dia seguinte: acrescenta o atalho
// "Agenda de amanhã" e "Quem não confirmou amanhã?" sem tirar os de sempre
function sugestoesDaHora(agora = new Date()): string[] {
  return agora.getHours() >= 17 ? [...SUGESTOES, "Agenda de amanhã", "Quem não confirmou amanhã?"] : SUGESTOES;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reconhecedor = any;

export function Respira() {
  const me = useMe();
  if (!me.isStaff || !me.userId) return null;
  return <RespiraBolha key={`${me.userId}:${[...me.roles].sort().join(",")}`} />;
}

function RespiraBolha() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [canto, setCanto] = useState(lerCanto);
  const painelId = useId();
  const gatilho = useRef<HTMLButtonElement>(null);
  const focoPainel = useRef<HTMLDivElement>(null);
  const arrastou = useRef(false);
  const enviando = useRef(false);
  const acoesEmCurso = useRef(new Set<string>());
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const inicioToque = useRef<{ px: number; py: number; x: number; y: number; moveu: boolean } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [medidas, setMedidas] = useState<{ top: number; height: number } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [erroVoz, setErroVoz] = useState("");
  const rec = useRef<Reconhecedor>(null);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  const temVoz = typeof window !== "undefined" && Boolean((window as Reconhecedor).SpeechRecognition || (window as Reconhecedor).webkitSpeechRecognition);

  useEffect(() => {
    const ajustar = () => setPos(posicaoDoCanto(canto));
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [canto]);

  useEffect(() => {
    if (!aberto) return;
    const ajustar = () => setMedidas(medirPainel(canto));
    const viewport = window.visualViewport;
    ajustar();
    window.addEventListener("resize", ajustar);
    viewport?.addEventListener("resize", ajustar);
    viewport?.addEventListener("scroll", ajustar);
    return () => {
      window.removeEventListener("resize", ajustar);
      viewport?.removeEventListener("resize", ajustar);
      viewport?.removeEventListener("scroll", ajustar);
    };
  }, [aberto, canto]);

  useEffect(() => {
    if (aberto) focoPainel.current?.focus();
    else rec.current?.stop();
  }, [aberto]);
  useEffect(() => () => rec.current?.abort(), []);
  useEffect(() => {
    const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fim.current?.scrollIntoView({ behavior: reduzirMovimento ? "instant" : "smooth", block: "nearest" });
  }, [msgs, pensando, aberto]);

  function fechar() {
    setAberto(false);
    gatilho.current?.focus();
  }

  // ---- arrastar ----
  function onDown(e: React.PointerEvent) {
    if (!pos || e.button !== 0 || inicioToque.current) return;
    arrastou.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    inicioToque.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, moveu: false };
  }
  function onMove(e: React.PointerEvent) {
    const t = inicioToque.current;
    if (!t) return;
    const dx = e.clientX - t.px;
    const dy = e.clientY - t.py;
    if (!t.moveu && Math.hypot(dx, dy) < 6) return;
    t.moveu = true;
    arrastou.current = true;
    setArrastando(true);
    setPos({
      x: Math.min(Math.max(4, t.x + dx), window.innerWidth - TAM - 4),
      y: Math.min(Math.max(4, t.y + dy), window.innerHeight - TAM - 4),
    });
  }
  function onUp() {
    const t = inicioToque.current;
    inicioToque.current = null;
    setArrastando(false);
    if (!t?.moveu || !pos) return;
    const c: Canto = `${pos.y + TAM / 2 < window.innerHeight / 2 ? "t" : "b"}${pos.x + TAM / 2 < window.innerWidth / 2 ? "l" : "r"}` as Canto;
    setCanto(c);
    setPos(posicaoDoCanto(c));
    gravar(CHAVE_CANTO, c);
  }

  function cancelarArrasto() {
    if (inicioToque.current?.moveu) setPos(posicaoDoCanto(canto));
    inicioToque.current = null;
    setArrastando(false);
  }

  // ---- voz ----
  function alternarVoz() {
    if (ouvindo) {
      rec.current?.stop();
      return;
    }
    const R = (window as Reconhecedor).SpeechRecognition || (window as Reconhecedor).webkitSpeechRecognition;
    if (!R) return;
    setErroVoz("");
    const r = new R();
    r.lang = "pt-BR";
    r.interimResults = true;
    r.continuous = false;
    const base = texto ? `${texto.trim()} ` : "";
    r.onresult = (ev: Reconhecedor) => {
      if (rec.current !== r) return;
      let t = "";
      for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
      setTexto(base + t);
    };
    r.onend = () => {
      if (rec.current !== r) return;
      rec.current = null;
      setOuvindo(false);
      campo.current?.focus();
    };
    function falha() {
      if (rec.current !== r) return;
      rec.current = null;
      setOuvindo(false);
      setErroVoz("Microfone indisponível. Você pode digitar a mensagem.");
    }
    r.onerror = (evento: { error: string }) => {
      if (evento.error !== "aborted" && evento.error !== "no-speech") falha();
    };
    rec.current = r;
    try {
      r.start();
      setOuvindo(true);
    } catch {
      falha();
    }
  }

  // ---- conversa ----
  async function enviar(conteudo?: string) {
    const t = (conteudo ?? texto).trim();
    if (!t || enviando.current) return;
    enviando.current = true;
    rec.current?.stop();
    setErroVoz("");
    const nova: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs(nova);
    setTexto("");
    setPensando(true);
    try {
      const historico = nova
        .filter((m) => !m.erro)
        .slice(-16)
        .map((m) => ({
          role: m.role,
          content: (m.content + (m.acoes?.length ? `\n[Cartões: ${m.acoes.map((a) => `${a.resumo} → ${a.estado === "ok" ? "confirmado" : a.estado === "cancelada" ? "descartado" : "aguardando"}`).join("; ")}]` : "")).slice(0, 4000),
        }));
      const r = await conversarRespira({ data: { mensagens: historico, origem: window.location.origin } });
      setMsgs((m) => [...m, { role: "assistant", content: r.texto, acoes: r.acoes, sugestoes: r.sugestoes, links: r.links }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", content: errMsg(e), erro: true }]);
    } finally {
      enviando.current = false;
      setPensando(false);
    }
  }

  function marcarAcao(iMsg: number, id: string, estado: EstadoAcao, info?: string) {
    setMsgs((ms) => ms.map((m, i) => {
      if (i !== iMsg || !m.acoes) return m;
      const acoes = m.acoes.map((a) =>
        a.id === id ? { ...a, estado, ...(info === undefined ? {} : { info }) } : a,
      );
      return { ...m, acoes };
    }));
  }

  async function confirmar(iMsg: number, acao: AcaoRespira) {
    if (acoesEmCurso.current.has(acao.id)) return;
    acoesEmCurso.current.add(acao.id);
    marcarAcao(iMsg, acao.id, "executando");
    try {
      const r = await executarAcaoRespira({ data: acao });
      marcarAcao(iMsg, acao.id, "ok", r.mensagem);
      void qc.invalidateQueries();
    } catch (e) {
      marcarAcao(iMsg, acao.id, "erro", errMsg(e));
    } finally {
      acoesEmCurso.current.delete(acao.id);
    }
  }

  if (!pos) return null;
  const painelDireita = canto.endsWith("r");

  return (
    <>
      <button
        ref={gatilho}
        type="button"
        aria-label={aberto ? "Fechar a Respira" : "Abrir a Respira, assistente da clínica"}
        aria-expanded={aberto}
        aria-controls={aberto ? painelId : undefined}
        onClick={(event) => {
          if (event.detail > 0 && arrastou.current) return;
          if (!aberto) setMedidas(medirPainel(canto));
          setAberto((anterior) => !anterior);
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={cancelarArrasto}
        onLostPointerCapture={cancelarArrasto}
        style={{ left: pos.x, top: pos.y, width: TAM, height: TAM, touchAction: "none" }}
        className={`fixed flex select-none items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white/70 motion-reduce:transition-none print:hidden ${aberto ? "z-[58]" : "z-[60]"} ${
          arrastando ? "scale-110 cursor-grabbing" : "cursor-pointer transition-all duration-300 ease-out hover:scale-105"
        }`}
      >
        <span className="absolute inset-0 rounded-full" style={{ background: "linear-gradient(135deg, #0784CC 0%, #8DBA1E 100%)" }} />
        {!aberto && <span className="absolute inset-0 animate-ping rounded-full bg-rm-blue/20 [animation-duration:3s] motion-reduce:animate-none" />}
        <span className="relative flex flex-col items-center leading-none">
          {aberto ? <X className="h-6 w-6" /> : <Sparkles className="h-5 w-5" />}
          {!aberto && <span className="mt-0.5 text-[9px] font-bold tracking-wide">Respira</span>}
        </span>
      </button>

      {aberto && (
        <div
          ref={focoPainel}
          id={painelId}
          role="dialog"
          aria-label="Respira"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              fechar();
            }
          }}
          className={`fixed inset-x-2 z-[59] flex flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl sm:inset-x-auto sm:w-[380px] print:hidden
            ${painelDireita ? "sm:right-4" : "sm:left-4"}`}
          style={medidas ?? undefined}
        >
          <div className="flex shrink-0 items-center gap-2 px-3 py-2 text-white" style={{ background: "linear-gradient(135deg, #0784CC 0%, #069 60%, #8DBA1E 140%)" }}>
            <Sparkles className="h-5 w-5 shrink-0" />
            <div className="flex-1 leading-tight">
              <div className="font-semibold">Respira</div>
              <div className="text-[11px] opacity-85">Assistente da clínica · agenda e pacientes</div>
            </div>
            {msgs.length > 0 && (
              <button type="button" disabled={pensando || acoesEmCurso.current.size > 0} onClick={() => setMsgs([])} className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-white/15 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Limpar conversa" title="Limpar conversa">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={fechar} className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Fechar" title="Fechar (Esc)">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div role="log" aria-label="Conversa com a Respira" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-muted/30 p-3">
            {msgs.length === 0 && (
              <div className="space-y-3 pt-2 text-sm">
                <p className="text-muted-foreground">
                  Oi! Eu sou a <strong className="text-rm-blue">Respira</strong>. Fale ou escreva comandos como os de baixo. Para agendar, remarcar ou cancelar eu preparo e você só confirma.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {sugestoesDaHora().map((s) => (
                    <button key={s} type="button" onClick={() => void enviar(s)} className="rounded-full border bg-card px-3 py-1.5 text-xs hover:border-rm-blue hover:text-rm-blue min-h-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className="min-w-0 max-w-[88%] space-y-2 [overflow-wrap:anywhere]">
                  <div
                    className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      m.role === "user" ? "rounded-br-sm bg-rm-blue text-white" : m.erro ? "rounded-bl-sm bg-danger-soft text-destructive" : "rounded-bl-sm bg-card shadow-sm"
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.links && m.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.links.map((l) =>
                        l.url ? (
                          <a
                            key={l.rotulo}
                            href={l.url}
                            target={l.url.startsWith("http") ? "_blank" : undefined}
                            rel="noreferrer"
                            onClick={(event) => {
                              if (!l.url?.startsWith("/") || l.url.startsWith("//") || event.button !== 0 ||
                                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                              event.preventDefault();
                              void navigate({ href: l.url });
                              if (window.innerWidth < 640) setAberto(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-rm-blue px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> {l.rotulo}
                          </a>
                        ) : (
                          <button
                            key={l.rotulo}
                            type="button"
                            onClick={() => {
                              void navigate({ to: l.para as never });
                              if (window.innerWidth < 640) setAberto(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-rm-blue px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> {l.rotulo}
                          </button>
                        ),
                      )}
                    </div>
                  )}
                  {i === msgs.length - 1 && m.sugestoes && m.sugestoes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.sugestoes.map((s) => (
                        <button key={s} type="button" onClick={() => void enviar(s)} className="rounded-full border border-rm-blue/40 bg-card px-3 py-1.5 text-left text-xs text-rm-blue hover:bg-rm-blue-soft min-h-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue">
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.acoes?.map((a) => (
                    <div key={a.id} className="rounded-xl border bg-card p-3 text-sm shadow-sm">
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rm-blue">
                        {a.tipo === "cancelar" ? (
                          <CalendarX className="h-3.5 w-3.5 text-destructive" />
                        ) : a.tipo === "whatsapp" || a.tipo === "lembretes" ? (
                          <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                        ) : a.tipo === "pagamento" ? (
                          <Wallet className="h-3.5 w-3.5" />
                        ) : a.tipo === "mover_lead" || a.tipo === "status" ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <CalendarCheck className="h-3.5 w-3.5" />
                        )}
                        {TITULO_CARTAO[a.tipo]}
                      </div>
                      <div>{a.resumo}</div>
                      {a.estado === "executando" ? (
                        <p role="status" className="mt-2 text-xs text-muted-foreground">Executando…</p>
                      ) : !a.estado || a.estado === "erro" ? (
                        <>
                          {a.estado === "erro" && <div className="mt-1 text-xs text-destructive">{a.info}</div>}
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void confirmar(i, a)}
                              className={`inline-flex min-h-9 items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue focus-visible:ring-offset-2 ${a.tipo === "cancelar" ? "bg-destructive" : "bg-rm-green"}`}
                            >
                              <Check className="h-3.5 w-3.5" /> {a.tipo === "whatsapp" || a.tipo === "lembretes" ? "Enviar" : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => marcarAcao(i, a.id, "cancelada")}
                              className="min-h-9 rounded-md border px-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue"
                            >
                              Descartar
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className={`mt-1.5 text-xs font-semibold ${a.estado === "ok" ? "text-rm-green-deep" : "text-muted-foreground"}`}>
                          {a.estado === "ok" ? a.info : "Descartado"}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {pensando && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Respira está pensando…
              </div>
            )}
            <div ref={fim} />
          </div>

          {erroVoz && <p role="status" className="shrink-0 px-3 py-1 text-xs text-muted-foreground">{erroVoz}</p>}
          {texto.length > 3500 && (
            // perto do limite de 4000 caracteres: avisa quanto falta, em vez de o campo parar de aceitar texto sem explicação
            <p aria-live="polite" className="shrink-0 border-t bg-card px-3 pt-1.5 text-right text-xs text-muted-foreground">
              {texto.length >= 4000 ? "Limite de 4000 caracteres atingido" : `Restam ${4000 - texto.length} caracteres`}
            </p>
          )}
          <form
            className="flex shrink-0 items-end gap-2 border-t bg-card p-2"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar();
            }}
          >
            {temVoz && (
              <button
                type="button"
                onClick={alternarVoz}
                aria-label={ouvindo ? "Parar de ouvir" : "Falar"}
                aria-pressed={ouvindo}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue focus-visible:ring-offset-2 ${ouvindo ? "animate-pulse bg-destructive text-white" : "bg-rm-blue-soft text-rm-blue"}`}
              >
                {ouvindo ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
            )}
            <textarea
              ref={campo}
              rows={1}
              aria-label="Mensagem para a Respira"
              maxLength={4000}
              enterKeyHint="send"
              autoCapitalize="sentences"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void enviar();
                }
              }}
              placeholder={ouvindo ? "Ouvindo…" : "Peça algo à Respira"}
              className="field-sizing-content max-h-28 min-h-10 min-w-0 flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-base outline-none focus:border-rm-blue sm:text-sm"
            />
            <button
              type="submit"
              disabled={!texto.trim() || pensando}
              aria-label="Enviar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rm-blue text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rm-blue focus-visible:ring-offset-2"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
