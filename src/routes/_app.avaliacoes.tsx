import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Eye, Link2, Pencil, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AvaliacaoModeloRow } from "@/integrations/supabase/types";
import { useModelos } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { CATEGORIAS, parseEstrutura, type Respostas, type Secao } from "@/lib/avaliacao";
import { errMsg } from "@/lib/format";
import { Card, Empty, Field, Modal, NativeSelect, PageHeader, Pill } from "@/components/kit";
import { ModeloEditor, limparEstrutura } from "@/components/avaliacao/ModeloEditor";
import { FormRenderer } from "@/components/avaliacao/FormRenderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_app/avaliacoes")({ component: Modelos });

type Edit = {
  id?: string;
  nome: string;
  descricao: string;
  categoria: string;
  permite_link_publico: boolean;
  ativo: boolean;
  secoes: Secao[];
};

function fromRow(m: AvaliacaoModeloRow): Edit {
  return {
    id: m.id,
    nome: m.nome,
    descricao: m.descricao ?? "",
    categoria: m.categoria,
    permite_link_publico: m.permite_link_publico,
    ativo: m.ativo,
    secoes: parseEstrutura(m.estrutura),
  };
}

function Modelos() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: modelos = [], isLoading } = useModelos(false);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [preview, setPreview] = useState<AvaliacaoModeloRow | null>(null);
  const [respPrev, setRespPrev] = useState<Respostas>({});
  const podeEditar = me.isAdmin || me.roles.includes("profissional");

  async function salvar() {
    if (!edit) return;
    if (!edit.nome.trim()) return void toast.error("Dê um nome ao modelo");
    const estrutura = limparEstrutura(edit.secoes);
    if (estrutura.every((s) => s.campos.length === 0)) return void toast.error("Adicione pelo menos uma pergunta");
    const row = {
      nome: edit.nome.trim(),
      descricao: edit.descricao || null,
      categoria: edit.categoria,
      permite_link_publico: edit.permite_link_publico,
      ativo: edit.ativo,
      estrutura,
    };
    const { error } = edit.id
      ? await supabase.from("avaliacao_modelos").update(row).eq("id", edit.id)
      : await supabase.from("avaliacao_modelos").insert({ ...row, created_by: me.userId });
    if (error) return void toast.error(errMsg(error));
    toast.success("Modelo salvo. Avaliações já feitas não mudam.");
    void qc.invalidateQueries({ queryKey: ["modelos"] });
    setEdit(null);
  }

  return (
    <div>
      <PageHeader
        title="Fichas de avaliação"
        subtitle="Monte suas próprias fichas: anamnese, avaliação de fisioterapia, Pilates, reavaliação… Cada pergunta pode ser texto, escala de dor, múltipla escolha e mais."
        actions={
          podeEditar && (
            <Button onClick={() => setEdit({ nome: "", descricao: "", categoria: "avaliacao", permite_link_publico: false, ativo: true, secoes: [{ id: "s1", titulo: "Seção 1", campos: [] }] })}>
              <Plus /> Nova ficha
            </Button>
          )
        }
      />

      {isLoading ? null : modelos.length === 0 ? (
        <Empty>Nenhuma ficha cadastrada.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modelos.map((m) => {
            const secoes = parseEstrutura(m.estrutura);
            const total = secoes.reduce((n, s) => n + s.campos.length, 0);
            return (
              <Card key={m.id} className={m.ativo ? "" : "opacity-60"}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{m.nome}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{m.descricao}</p>
                  </div>
                  <Pill className="bg-primary-soft text-primary">{CATEGORIAS.find((c) => c.value === m.categoria)?.label ?? m.categoria}</Pill>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>{secoes.length} seções · {total} perguntas</span>
                  {m.permite_link_publico && (
                    <span className="inline-flex items-center gap-1 text-[#6E9416]"><Link2 className="h-3 w-3" /> paciente pode preencher por link</span>
                  )}
                  {!m.ativo && <span>· inativa</span>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setPreview(m); setRespPrev({}); }}>
                    <Eye /> Ver
                  </Button>
                  {podeEditar && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEdit(fromRow(m))}>
                        <Pencil /> Editar
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => {
                          const { id: _id, ...copia } = fromRow(m);
                          setEdit({ ...copia, nome: `${m.nome} (cópia)` });
                        }}>
                        <Copy /> Duplicar
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? "Editar ficha" : "Nova ficha"} wide>
        {edit && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome da ficha">
                <Input value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} />
              </Field>
              <Field label="Tipo">
                <NativeSelect value={edit.categoria} onChange={(e) => setEdit({ ...edit, categoria: e.target.value })}>
                  {CATEGORIAS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Descrição" className="sm:col-span-2">
                <Input value={edit.descricao} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={edit.permite_link_publico} onCheckedChange={(v) => setEdit({ ...edit, permite_link_publico: v })} />
                Paciente pode preencher por link (WhatsApp)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={edit.ativo} onCheckedChange={(v) => setEdit({ ...edit, ativo: v })} />
                Ativa
              </label>
            </div>
            <ModeloEditor secoes={edit.secoes} onChange={(secoes) => setEdit({ ...edit, secoes })} />
            <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-background pt-3">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}>Salvar ficha</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={preview !== null} onClose={() => setPreview(null)} title={preview?.nome ?? ""} wide>
        {preview && <FormRenderer secoes={parseEstrutura(preview.estrutura)} respostas={respPrev} onChange={setRespPrev} />}
      </Modal>
    </div>
  );
}
