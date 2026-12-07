import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileImage, FileText, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { PacienteArquivoRow } from "@/integrations/supabase/types";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDate } from "@/lib/format";
import { abrirArquivo, enviarArquivo, removerArquivo } from "@/lib/storage";
import { Card, Empty, NativeSelect, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";

const CATEGORIAS: Record<string, string> = { exame: "Exame", laudo: "Laudo", foto: "Foto", documento: "Documento", outro: "Outro" };

export function Arquivos({ pacienteId }: { pacienteId: string }) {
  const qc = useQueryClient();
  const me = useMe();
  const [categoria, setCategoria] = useState("exame");
  const [filtro, setFiltro] = useState("todos");
  const [enviando, setEnviando] = useState(false);

  const arquivos = useQuery({
    queryKey: ["arquivos", pacienteId],
    queryFn: () => unwrap(supabase.from("paciente_arquivos").select("*").eq("paciente_id", pacienteId).order("created_at", { ascending: false })),
  });

  async function enviar(files: FileList | null) {
    if (!files?.length) return;
    setEnviando(true);
    try {
      for (const file of Array.from(files)) {
        const up = await enviarArquivo(`pacientes/${pacienteId}`, file);
        const { error } = await supabase.from("paciente_arquivos").insert({
          paciente_id: pacienteId,
          categoria,
          nome: up.nome,
          path: up.path,
          mime: file.type || null,
          tamanho: file.size,
          created_by: me.userId,
        });
        if (error) throw error;
      }
      toast.success("Arquivo(s) enviado(s)");
      void qc.invalidateQueries({ queryKey: ["arquivos", pacienteId] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEnviando(false);
    }
  }

  async function excluir(a: PacienteArquivoRow) {
    if (!confirm(`Excluir "${a.nome}"?`)) return;
    const { error } = await supabase.from("paciente_arquivos").delete().eq("id", a.id);
    if (error) return void toast.error(errMsg(error));
    await removerArquivo(a.path);
    void qc.invalidateQueries({ queryKey: ["arquivos", pacienteId] });
  }

  const lista = (arquivos.data ?? []).filter((a) => filtro === "todos" || a.categoria === filtro);

  return (
    <div>
      <Card className="mb-4 flex flex-wrap items-center gap-2 p-4">
        <NativeSelect value={categoria} onChange={(e) => setCategoria(e.target.value)} className="w-40">
          {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <label className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-rm-blue-deep ${enviando ? "pointer-events-none opacity-60" : ""}`}>
          <Upload className="h-4 w-4" /> {enviando ? "Enviando…" : "Enviar arquivos"}
          <input type="file" multiple className="hidden" accept="image/*,application/pdf,.doc,.docx" onChange={(e) => void enviar(e.target.files)} />
        </label>
        <span className="text-xs text-muted-foreground">Exames, laudos, fotos de postura… até 20 MB cada.</span>
        <NativeSelect value={filtro} onChange={(e) => setFiltro(e.target.value)} className="ml-auto w-36">
          <option value="todos">Todos</option>
          {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
      </Card>

      {lista.length === 0 ? (
        <Empty>Nenhum arquivo enviado.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((a) => (
            <Card key={a.id} className="flex items-center gap-3 p-3">
              {a.mime?.startsWith("image/") ? <FileImage className="h-8 w-8 shrink-0 text-rm-green" /> : <FileText className="h-8 w-8 shrink-0 text-rm-blue" />}
              <button className="min-w-0 flex-1 text-left" onClick={() => void abrirArquivo(a.path)}>
                <div className="truncate text-sm font-medium hover:text-primary">{a.nome}</div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Pill className="bg-muted text-muted-foreground">{CATEGORIAS[a.categoria] ?? a.categoria}</Pill>
                  {fmtDate(a.created_at)}
                  {a.evolucao_id && " · evolução"}
                </div>
              </button>
              {me.isAdmin && (
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void excluir(a)} aria-label="Excluir"><Trash2 /></Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
