import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { urlAssinada } from "@/lib/storage";

const formatos = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const tamanhoMaximo = 20 * 1024 * 1024;

export function FotoPerfilPaciente({ pacienteId, nome }: { pacienteId: string; nome: string }) {
  const qc = useQueryClient();
  const enviando = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [imagemComErro, setImagemComErro] = useState<string | null>(null);
  const caminho = `pacientes/${pacienteId}/perfil/avatar`;
  const queryKey = ["foto-perfil-paciente", pacienteId];
  const foto = useQuery({
    queryKey,
    queryFn: () => urlAssinada(caminho),
    staleTime: 4 * 60_000,
    refetchInterval: 8 * 60_000,
  });
  const url = foto.data;

  async function salvar(arquivo: File) {
    if (enviando.current) return;
    if (!formatos.includes(arquivo.type) || arquivo.size === 0 || arquivo.size > tamanhoMaximo) {
      setErro("Escolha uma foto JPEG, PNG, WebP ou AVIF de até 20 MB.");
      return;
    }
    enviando.current = true;
    setOcupado(true);
    setErro("");
    try {
      const { error } = await supabase.storage.from("arquivos").upload(caminho, arquivo, {
        upsert: true,
        contentType: arquivo.type,
        cacheControl: "0",
      });
      if (error) throw error;
      setImagemComErro(null);
      await qc.cancelQueries({ queryKey, exact: true });
      await qc.invalidateQueries({ queryKey, exact: true });
      toast.success("Foto do paciente salva.");
    } catch {
      setErro("Não foi possível salvar a foto. Escolha o arquivo e tente novamente.");
    } finally {
      enviando.current = false;
      setOcupado(false);
    }
  }

  return (
    <div className="mb-3 space-y-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid size-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-full border border-primary/20 bg-primary-soft text-primary">
          {url && url !== imagemComErro ? (
            <img
              key={foto.dataUpdatedAt}
              src={url}
              alt={`Foto de perfil de ${nome}`}
              width={72}
              height={72}
              className="size-full object-cover"
              referrerPolicy="no-referrer"
              onError={() => setImagemComErro(url)}
            />
          ) : <UserRound className="size-8" aria-hidden="true" />}
        </div>
        <label className="inline-flex">
          <input
            type="file"
            accept={formatos.join(",")}
            disabled={ocupado}
            className="peer sr-only"
            onChange={(event) => {
              const arquivo = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (arquivo) void salvar(arquivo);
            }}
          />
          <span className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-wait peer-disabled:opacity-60">
            <Camera className="size-4" aria-hidden="true" />
            {url ? "Trocar foto" : "Adicionar foto"}
          </span>
        </label>
      </div>
      {ocupado && <p role="status" className="text-xs text-muted-foreground">Salvando foto…</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}
