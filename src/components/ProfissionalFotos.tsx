import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ProfissionalRow } from "@/integrations/supabase/types";
import { errMsg } from "@/lib/format";
import { enviarArquivo, urlAssinada } from "@/lib/storage";

export function FotoProfissional({ prof, size = 44 }: { prof: Pick<ProfissionalRow, "foto_path" | "cor" | "nome">; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void urlAssinada(prof.foto_path).then((u) => vivo && setUrl(u));
    return () => {
      vivo = false;
    };
  }, [prof.foto_path]);
  return url ? (
    <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size, boxShadow: `0 0 0 2px #fff, 0 0 0 4px ${prof.cor}` }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.36, background: prof.cor }}>
      {prof.nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function FotoAssinatura({ prof, onChange }: { prof: ProfissionalRow; onChange: (p: Partial<ProfissionalRow>) => void }) {
  const qc = useQueryClient();
  const [assinUrl, setAssinUrl] = useState<string | null>(null);
  useEffect(() => {
    void urlAssinada(prof.assinatura_path).then(setAssinUrl);
  }, [prof.assinatura_path]);

  async function enviar(campo: "foto_path" | "assinatura_path", file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Envie uma imagem (PNG ou JPG)");
    try {
      const up = await enviarArquivo(`profissionais/${prof.id}`, file);
      const alteracao = campo === "foto_path" ? { foto_path: up.path } : { assinatura_path: up.path };
      const { error } = await supabase.from("profissionais").update(alteracao).eq("id", prof.id);
      if (error) throw error;
      onChange(alteracao);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      toast.success(campo === "foto_path" ? "Foto atualizada" : "Assinatura atualizada");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <div className="flex items-center gap-3">
        <FotoProfissional prof={prof} />
        <label className="cursor-pointer text-sm font-medium text-primary hover:underline">
          Trocar foto
          <input type="file" accept="image/*" className="hidden" onChange={(e) => void enviar("foto_path", e.target.files?.[0])} />
        </label>
      </div>
      <div>
        <div className="mb-1 text-xs text-muted-foreground">Assinatura digitalizada (sai nos documentos)</div>
        <div className="flex items-center gap-3">
          {assinUrl ? <img src={assinUrl} alt="Assinatura" className="h-12 max-w-40 rounded border bg-white object-contain" /> : <span className="text-xs text-muted-foreground">Nenhuma</span>}
          <label className="cursor-pointer text-sm font-medium text-primary hover:underline">
            Enviar
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => void enviar("assinatura_path", e.target.files?.[0])} />
          </label>
        </div>
      </div>
    </div>
  );
}

