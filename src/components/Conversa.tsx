import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useSettings } from "@/lib/queries";
import { enviarWhatsApp } from "@/lib/whatsapp.functions";
import { errMsg, fmtDateTime, variantesTelefone } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const STATUS_LABEL: Record<string, string> = {
  simulated: "simulado",
  sent: "enviado",
  delivered: "entregue",
  read: "lido",
  failed: "falhou",
};

/** Histórico de WhatsApp de um telefone, com atualização em tempo real e envio. */
export function Conversa({
  telefone,
  leadId,
  pacienteId,
  prontas,
}: {
  telefone: string;
  leadId?: string | null;
  pacienteId?: string | null;
  /** Mensagens prontas ({nome} já substituído) para inserir com um toque. */
  prontas?: { titulo: string; texto: string }[];
}) {
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const [texto, setTexto] = useState("");
  const [busy, setBusy] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const key = ["conversa", telefone];

  const { data: msgs = [] } = useQuery({
    queryKey: key,
    queryFn: () => unwrap(supabase.from("whatsapp_mensagens").select("*").in("telefone_e164", variantesTelefone(telefone)).order("created_at").limit(300)),
  });

  useEffect(() => {
    const ch = supabase
      .channel(`conversa-${telefone}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_mensagens", filter: `telefone_e164=in.(${variantesTelefone(telefone).join(",")})` }, () => {
        void qc.invalidateQueries({ queryKey: ["conversa", telefone] });
      })
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [telefone, qc]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const ultimaRecebida = [...msgs].reverse().find((m) => m.direcao === "in");
  const janelaAberta = ultimaRecebida && Date.now() - new Date(ultimaRecebida.created_at).getTime() < 24 * 3600 * 1000;

  async function enviar() {
    if (!texto.trim()) return;
    setBusy(true);
    try {
      const r = await enviarWhatsApp({ data: { telefone, texto, leadId: leadId ?? null, pacienteId: pacienteId ?? null } });
      if (!r.ok) toast.error(r.error);
      else {
        setTexto("");
        if (r.provider === "simulated") toast.info("Modo simulado: registrado, mas nenhuma mensagem real saiu.");
      }
      void qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[28rem] flex-col">
      <div className="flex-1 space-y-2 overflow-y-auto rounded-xl bg-[#ECE5DD]/60 p-3">
        {msgs.length === 0 && <p className="py-8 text-center text-xs text-muted-foreground">Nenhuma mensagem ainda.</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.direcao === "out" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm shadow-sm ${m.direcao === "out" ? "bg-[#DCF8C6]" : "bg-white"}`}>
              <div className="whitespace-pre-wrap break-words">{m.corpo}</div>
              <div className="mt-1 text-right text-[10px] text-muted-foreground">
                {fmtDateTime(m.created_at)}
                {m.direcao === "out" && ` · ${STATUS_LABEL[m.status] ?? m.status}`}
                {m.origem === "celular" && " · pelo celular"}
                {m.origem === "automatica" && " · automática"}
              </div>
              {m.erro && <div className="mt-1 text-[11px] text-destructive">{m.erro}</div>}
            </div>
          </div>
        ))}
        <div ref={fim} />
      </div>
      {!janelaAberta && settings?.whatsapp_provider === "meta_cloud" && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Pela regra da Meta, texto livre só chega se o contato tiver mandado mensagem nas últimas 24 h. Fora disso, use um modelo aprovado (lembretes) ou o botão “Abrir no WhatsApp”.
        </p>
      )}
      {prontas && prontas.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {prontas.map((m) => (
            <button
              key={m.titulo}
              type="button"
              onClick={() => setTexto(m.texto)}
              className="rounded-full border border-rm-blue/25 bg-rm-blue-soft/50 px-2.5 py-1 text-[11px] font-medium text-rm-blue-deep hover:bg-rm-blue-soft"
            >
              {m.titulo}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <Textarea
          rows={2}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escreva uma mensagem…"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void enviar();
            }
          }}
        />
        <Button onClick={() => void enviar()} disabled={busy || !texto.trim()} aria-label="Enviar">
          <Send />
        </Button>
      </div>
    </div>
  );
}
