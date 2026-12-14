import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ProfissionalRow } from "@/integrations/supabase/types";
import { errMsg } from "@/lib/format";
import { enviarArquivo, urlAssinada } from "@/lib/storage";

type Foto = Pick<ProfissionalRow, "foto_path" | "cor" | "nome">;
export type FotoPendente = { arquivo: File; path: string | null; mensagem: string };
const formatosFoto = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const limiteFoto = 20 * 1024 * 1024;

export function FotoProfissional({ prof, size = 44 }: { prof: Foto; size?: number }) {
  const [imagem, setImagem] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    const path = prof.foto_path;
    if (path) {
      void urlAssinada(path).then((url) => {
        if (vivo) setImagem(url ? { path, url } : null);
      }).catch(() => {
        if (vivo) setImagem(null);
      });
    }
    return () => { vivo = false; };
  }, [prof.foto_path]);

  return imagem && imagem.path === prof.foto_path ? (
    <img
      src={imagem.url}
      alt=""
      className="shrink-0 rounded-full object-cover"
      onError={() => setImagem(null)}
      style={{ width: size, height: size, boxShadow: `0 0 0 2px #fff, 0 0 0 4px ${prof.cor}` }}
    />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.36, background: prof.cor }}>
      {prof.nome.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

export async function enviarFotoProfissional(id: string, arquivo: File) {
  const { path } = await enviarArquivo(`profissionais/${id}`, arquivo);
  return path;
}

export async function vincularFotoProfissional(id: string, path: string) {
  const { error } = await supabase.from("profissionais").update({ foto_path: path }).eq("id", id).select("id").single();
  if (error) throw error;
}

function CampoArquivoFoto({
  label, disabled, onSelect,
}: { label: string; disabled?: boolean; onSelect: (arquivo: File) => void }) {
  const [erro, setErro] = useState("");
  return (
    <div className="space-y-1">
      <label className="inline-flex">
        <input
          type="file"
          accept={formatosFoto.join(",")}
          disabled={disabled}
          className="peer sr-only"
          onChange={(event) => {
            const arquivo = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!arquivo) return;
            if (!formatosFoto.includes(arquivo.type)) {
              setErro("Escolha uma imagem JPG, PNG, WebP, GIF ou AVIF.");
              return;
            }
            if (arquivo.size === 0 || arquivo.size > limiteFoto) {
              setErro("Escolha uma imagem válida de até 20 MB.");
              return;
            }
            setErro("");
            onSelect(arquivo);
          }}
        />
        <span className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium text-primary hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-wait peer-disabled:opacity-50">
          <Camera className="size-4" aria-hidden="true" /> {label}
        </span>
      </label>
      {erro && <p role="alert" className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

export function SeletorFotoProfissional({
  arquivo, disabled, onChange,
}: { arquivo: File | null; disabled?: boolean; onChange: (arquivo: File | null) => void }) {
  const [preview, setPreview] = useState<{ arquivo: File; url: string } | null>(null);
  useEffect(() => {
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    setPreview({ arquivo, url });
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      {preview && preview.arquivo === arquivo && <img src={preview.url} alt="Prévia da foto" className="size-14 shrink-0 rounded-full object-cover" />}
      <div className="min-w-0 space-y-1">
        <CampoArquivoFoto label={arquivo ? "Escolher outra foto" : "Adicionar foto"} disabled={disabled ?? false} onSelect={onChange} />
        {arquivo ? (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="break-all">{arquivo.name}</span>
            <button type="button" disabled={disabled} onClick={() => onChange(null)} className="text-primary underline">Remover seleção</button>
          </div>
        ) : <p className="text-xs text-muted-foreground">A foto será adicionada ao salvar o cadastro.</p>}
      </div>
    </div>
  );
}

export function EditorFotoProfissional({
  prof, onChange, size = 44, fotoPendente = null,
}: { prof: Foto & { id: string }; onChange?: (path: string) => void; size?: number; fotoPendente?: FotoPendente | null }) {
  const qc = useQueryClient();
  const ocupada = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState(fotoPendente);
  const [fotoEnviada, setFotoEnviada] = useState<string | null>(null);
  const fotoAtual = fotoEnviada ?? prof.foto_path;

  async function salvar(arquivo: File, pathEnviado: string | null = null) {
    if (ocupada.current) return;
    ocupada.current = true;
    setOcupado(true);
    setFalha(null);
    let path = pathEnviado;
    try {
      path ??= await enviarFotoProfissional(prof.id, arquivo);
      await vincularFotoProfissional(prof.id, path);
      setFotoEnviada(path);
      onChange?.(path);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      toast.success("Foto atualizada");
    } catch (error) {
      setFalha({ arquivo, path, mensagem: errMsg(error) });
    } finally {
      ocupada.current = false;
      setOcupado(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <FotoProfissional prof={{ ...prof, foto_path: fotoAtual }} size={size} />
      <div className="min-w-0 space-y-1">
        <CampoArquivoFoto label={fotoAtual ? "Trocar foto" : "Adicionar foto"} disabled={ocupado} onSelect={(arquivo) => void salvar(arquivo)} />
        {ocupado && <p role="status" className="text-xs text-muted-foreground">Salvando foto…</p>}
        {falha && (
          <div className="space-y-1">
            <p role="alert" className="text-xs text-destructive">{falha.mensagem}</p>
            <button type="button" className="text-xs text-primary underline" onClick={() => void salvar(falha.arquivo, falha.path)}>
              Tentar salvar foto novamente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function FotoAssinatura({
  prof, onChange, fotoPendente = null,
}: { prof: ProfissionalRow; onChange: (p: Partial<ProfissionalRow>) => void; fotoPendente?: FotoPendente | null }) {
  const qc = useQueryClient();
  const [assinUrl, setAssinUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void urlAssinada(prof.assinatura_path).then((url) => { if (vivo) setAssinUrl(url); });
    return () => { vivo = false; };
  }, [prof.assinatura_path]);

  async function enviarAssinatura(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Envie uma imagem (PNG ou JPG)");
    try {
      const up = await enviarArquivo(`profissionais/${prof.id}`, file);
      const alteracao = { assinatura_path: up.path };
      const { error } = await supabase.from("profissionais").update(alteracao).eq("id", prof.id);
      if (error) throw error;
      onChange(alteracao);
      void qc.invalidateQueries({ queryKey: ["profissionais"] });
      toast.success("Assinatura atualizada");
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <EditorFotoProfissional key={prof.id} prof={prof} fotoPendente={fotoPendente} onChange={(path) => onChange({ foto_path: path })} />
      <div>
        <div className="mb-1 text-xs text-muted-foreground">Assinatura digitalizada (sai nos documentos)</div>
        <div className="flex items-center gap-3">
          {assinUrl ? <img src={assinUrl} alt="Assinatura" className="h-12 max-w-40 rounded border bg-white object-contain" /> : <span className="text-xs text-muted-foreground">Nenhuma</span>}
          <label className="cursor-pointer text-sm font-medium text-primary hover:underline">
            Enviar
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => void enviarAssinatura(e.target.files?.[0])} />
          </label>
        </div>
      </div>
    </div>
  );
}
