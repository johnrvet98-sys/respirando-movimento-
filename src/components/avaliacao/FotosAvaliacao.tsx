import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ImageOff, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { enviarArquivo, urlAssinada } from "@/lib/storage";

const tiposFoto = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const limiteFoto = 20 * 1024 * 1024;
type Pendente = { arquivo: File; enviada?: Awaited<ReturnType<typeof enviarArquivo>> };

export function FotosAvaliacao({ avaliacaoId, pacienteId }: { avaliacaoId: string; pacienteId: string }) {
  const qc = useQueryClient();
  const me = useMe();
  const legendaId = useId();
  const campoFoto = useRef<HTMLInputElement>(null);
  const gravando = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [erro, setErro] = useState("");
  const pasta = `pacientes/${pacienteId}/avaliacoes/${avaliacaoId}`;
  const chave = ["avaliacao-fotos", pacienteId, avaliacaoId] as const;

  const fotos = useQuery({
    queryKey: chave,
    enabled: me.isClinico,
    staleTime: 4 * 60_000,
    refetchInterval: 8 * 60_000,
    queryFn: async () => {
      const lista = await unwrap(supabase.from("paciente_arquivos").select("id, path, nome, created_at")
        .eq("paciente_id", pacienteId).eq("categoria", "foto")
        .like("path", `${pasta}/%`).order("created_at", { ascending: false }));
      return Promise.all(lista.map(async (foto) => ({
        ...foto,
        url: await urlAssinada(foto.path).catch(() => null),
      })));
    },
  });
  const lista = fotos.data ?? [];
  const fotoSemUrl = lista.some(({ url }) => !url);

  async function enviar(tarefa: Pendente) {
    if (gravando.current || !me.isClinico || !me.userId) return;
    const { arquivo } = tarefa;
    if (!tiposFoto.includes(arquivo.type)) {
      setErro("Escolha uma imagem JPEG, PNG, WebP ou AVIF.");
      return;
    }
    if (arquivo.size === 0 || arquivo.size > limiteFoto) {
      setErro("Escolha uma foto com conteúdo e até 20 MB.");
      return;
    }

    gravando.current = true;
    setEnviando(true);
    setErro("");
    setPendente(tarefa);
    let enviada = tarefa.enviada;
    try {
      enviada ??= await enviarArquivo(pasta, arquivo);
      setPendente({ arquivo, enviada });
      const { error } = await supabase.from("paciente_arquivos").upsert({
        paciente_id: pacienteId,
        categoria: "foto",
        nome: enviada.nome,
        path: enviada.path,
        mime: arquivo.type,
        tamanho: arquivo.size,
        created_by: me.userId,
      }, { onConflict: "path", ignoreDuplicates: true });
      if (error) throw error;
      setPendente(null);
      void qc.invalidateQueries({ queryKey: chave });
      void qc.invalidateQueries({ queryKey: ["arquivos", pacienteId] });
      toast.success("Foto adicionada à ficha.");
    } catch {
      setErro(enviada
        ? "A foto foi enviada, mas falta vinculá-la à ficha. Tente novamente."
        : "Não foi possível enviar a foto. Tente novamente.");
    } finally {
      gravando.current = false;
      setEnviando(false);
    }
  }

  if (!me.isClinico) return null;

  return (
    <Card className={`mb-4 space-y-3 ${lista.length ? "" : "print:hidden"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 font-semibold">
            <Camera aria-hidden="true" className="size-4 text-primary print:hidden" /> Fotos da ficha
          </h2>
          <p id={legendaId} className="text-sm text-muted-foreground print:hidden">
            JPEG, PNG, WebP ou AVIF, até 20 MB.
          </p>
        </div>
        <div className="print:hidden">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-describedby={legendaId}
            disabled={enviando || !!pendente?.enviada}
            onClick={() => campoFoto.current?.click()}
          >
            <Upload aria-hidden="true" /> {enviando ? "Enviando…" : "Adicionar foto"}
          </Button>
          <input
            ref={campoFoto}
            type="file"
            aria-label="Selecionar foto da ficha"
            accept={tiposFoto.join(",")}
            hidden
            disabled={enviando || !!pendente?.enviada}
            onChange={(event) => {
              const arquivo = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (arquivo) {
                setPendente(null);
                void enviar({ arquivo });
              }
            }}
          />
        </div>
      </div>
      {erro && (
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <p role="alert" className="text-sm text-destructive">{erro}</p>
          {pendente && (
            <Button type="button" size="sm" variant="ghost" disabled={enviando} onClick={() => void enviar(pendente)}>
              Tentar adicionar foto novamente
            </Button>
          )}
        </div>
      )}
      {fotos.isPending ? (
        <p role="status" className="text-sm text-muted-foreground print:hidden">Carregando fotos…</p>
      ) : fotos.isError || fotoSemUrl ? (
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <p role="alert" className="text-sm text-muted-foreground">Não foi possível abrir todas as fotos da ficha.</p>
          <Button type="button" size="sm" variant="ghost" disabled={fotos.isFetching} onClick={() => void fotos.refetch()}>
            Atualizar fotos
          </Button>
        </div>
      ) : !lista.length && (
        <p className="text-sm text-muted-foreground print:hidden">Nenhuma foto adicionada a esta ficha.</p>
      )}
      {!!lista.length && (
        <ul className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
          {lista.map((foto) => (
            <li key={foto.id} className="min-w-0 overflow-hidden rounded-lg border print:break-inside-avoid">
              {foto.url ? (
                <a
                  href={foto.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir foto ${foto.nome}`}
                  className="block overflow-hidden bg-muted/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  <img src={foto.url} alt={foto.nome} referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-contain print:max-h-[70mm]" />
                </a>
              ) : <div className="grid aspect-[4/3] place-items-center bg-muted/30 print:hidden"><ImageOff className="size-6 text-muted-foreground" aria-hidden="true" /></div>}
              <div className="space-y-0.5 p-3">
                <p className="break-words text-sm font-medium">{foto.nome}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(foto.created_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
