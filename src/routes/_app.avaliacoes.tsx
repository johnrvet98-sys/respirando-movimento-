import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, Eye, Link2, Pencil, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AvaliacaoModeloRow } from "@/integrations/supabase/types";
import { useModelos } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { CATEGORIAS, novoId, parseEstrutura, type Respostas, type Secao } from "@/lib/avaliacao";
import { errMsg } from "@/lib/format";
import { limparEstrutura, problemaPergunta } from "@/lib/editor-pergunta";
import { Card, Empty, Field, Modal, NativeSelect, PageHeader, Pill } from "@/components/kit";
import { ModeloEditor } from "@/components/avaliacao/ModeloEditor";
import { FormRenderer } from "@/components/avaliacao/FormRenderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_app/avaliacoes")({ component: Modelos });

type Edit = {
  versao?: { id: string; atualizadoEm: string };
  nome: string;
  descricao: string;
  categoria: string;
  permite_link_publico: boolean;
  ativo: boolean;
  secoes: Secao[];
};

function fromRow(m: AvaliacaoModeloRow): Edit {
  return {
    versao: { id: m.id, atualizadoEm: m.updated_at },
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
  const consultaModelos = useModelos(false);
  const modelos = consultaModelos.data ?? [];
  const [edit, setEdit] = useState<Edit | null>(null);
  const [previaEmEdicao, setPreviaEmEdicao] = useState(false);
  const [preview, setPreview] = useState<AvaliacaoModeloRow | null>(null);
  const [respPrev, setRespPrev] = useState<Respostas>({});
  const [respEdicao, setRespEdicao] = useState<Respostas>({});
  const [erroEdicao, setErroEdicao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const gravando = useRef(false);
  const podeEditar = me.isAdmin || me.roles.includes("profissional");
  const secoesPrevia = edit && previaEmEdicao ? limparEstrutura(edit.secoes) : [];

  function abrirEdicao(ficha: Edit) {
    setEdit(ficha);
    setPreviaEmEdicao(false);
    setRespEdicao({});
    setErroEdicao("");
  }

  function atualizarEdicao(alteracoes: Partial<Edit>) {
    setEdit((atual) => atual && { ...atual, ...alteracoes });
    setErroEdicao("");
  }

  function fecharEdicao() {
    if (!gravando.current) setEdit(null);
  }

  function novaFicha() {
    abrirEdicao({
      nome: "",
      descricao: "",
      categoria: "avaliacao",
      permite_link_publico: false,
      ativo: true,
      secoes: [
        {
          id: novoId("s"),
          titulo: "Seção 1",
          campos: [{ id: novoId(), rotulo: "", tipo: "texto" }],
        },
      ],
    });
  }

  function invalidarEdicao(mensagem: string) {
    setPreviaEmEdicao(false);
    setErroEdicao(mensagem);
  }

  async function salvar() {
    if (!edit || !podeEditar || gravando.current) return;
    if (!edit.nome.trim()) return invalidarEdicao("Dê um nome à ficha.");
    if (!edit.secoes.some((s) => s.campos.length))
      return invalidarEdicao("Adicione pelo menos uma pergunta.");

    for (const [i, secao] of edit.secoes.entries()) {
      for (const [j, pergunta] of secao.campos.entries()) {
        const problema = problemaPergunta(pergunta);
        if (problema) {
          return invalidarEdicao(`Revise a pergunta ${j + 1} da seção ${i + 1}. ${problema}`);
        }
      }
    }
    const row = {
      nome: edit.nome.trim(),
      descricao: edit.descricao.trim() || null,
      categoria: edit.categoria,
      permite_link_publico: edit.permite_link_publico,
      ativo: edit.ativo,
      estrutura: limparEstrutura(edit.secoes),
    };

    gravando.current = true;
    setSalvando(true);
    setErroEdicao("");
    try {
      const consulta = edit.versao
        ? supabase
            .from("avaliacao_modelos")
            .update(row)
            .eq("id", edit.versao.id)
            .eq("updated_at", edit.versao.atualizadoEm)
        : supabase.from("avaliacao_modelos").insert({ ...row, created_by: me.userId });
      const { data, error } = await consulta.select("id").maybeSingle();
      if (error) throw error;
      if (!data) {
        setErroEdicao(
          edit.versao
            ? "A ficha mudou ou foi removida durante a edição. Confira a lista de fichas."
            : "Não foi possível confirmar a criação da ficha.",
        );
        void qc.invalidateQueries({ queryKey: ["modelos"] });
        return;
      }
      toast.success("Ficha salva.");
      void qc.invalidateQueries({ queryKey: ["modelos"] });
      setEdit(null);
    } catch (error) {
      setErroEdicao(errMsg(error));
    } finally {
      gravando.current = false;
      setSalvando(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Fichas de avaliação"
        subtitle="Monte fichas de anamnese, avaliação e acompanhamento com perguntas personalizadas."
        actions={
          podeEditar && (
            <Button onClick={novaFicha}>
              <Plus /> Nova ficha
            </Button>
          )
        }
      />

      {consultaModelos.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando fichas…
        </p>
      ) : consultaModelos.isError && !consultaModelos.data ? (
        <Card className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm">
            Não foi possível carregar as fichas.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void consultaModelos.refetch()}
          >
            Tentar novamente
          </Button>
        </Card>
      ) : modelos.length === 0 ? (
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
                  <Pill className="bg-primary-soft text-primary">
                    {CATEGORIAS.find((c) => c.value === m.categoria)?.label ?? m.categoria}
                  </Pill>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span>
                    {secoes.length} seções · {total} perguntas
                  </span>
                  {m.permite_link_publico && (
                    <span className="inline-flex items-center gap-1 text-[#6E9416]">
                      <Link2 className="h-3 w-3" /> paciente pode preencher por link
                    </span>
                  )}
                  {!m.ativo && <span>· inativa</span>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPreview(m);
                      setRespPrev({});
                    }}
                  >
                    <Eye /> Ver
                  </Button>
                  {podeEditar && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => abrirEdicao(fromRow(m))}>
                        <Pencil /> Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const { versao: _versao, ...copia } = fromRow(m);
                          abrirEdicao({ ...copia, nome: `${m.nome} (cópia)` });
                        }}
                      >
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

      <Modal
        open={edit !== null}
        onClose={fecharEdicao}
        title={edit?.versao ? "Editar ficha" : "Nova ficha"}
        wide
      >
        {edit && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b pb-3">
              <Button
                type="button"
                size="sm"
                variant={previaEmEdicao ? "outline" : "default"}
                aria-pressed={!previaEmEdicao}
                disabled={salvando}
                onClick={() => setPreviaEmEdicao(false)}
              >
                Editar ficha
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previaEmEdicao ? "default" : "outline"}
                aria-pressed={previaEmEdicao}
                disabled={salvando}
                onClick={() => {
                  if (!previaEmEdicao) setRespEdicao({});
                  setPreviaEmEdicao(true);
                }}
              >
                <Eye /> Prévia
              </Button>
            </div>
            {previaEmEdicao ? (
              <section aria-label="Prévia da ficha" className="space-y-3">
                {secoesPrevia.some((secao) => secao.campos.length) ? (
                  <FormRenderer
                    secoes={secoesPrevia}
                    respostas={respEdicao}
                    onChange={setRespEdicao}
                  />
                ) : (
                  <Empty>Escreva uma pergunta para visualizar a ficha.</Empty>
                )}
              </section>
            ) : (
              <fieldset disabled={salvando} className="min-w-0 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nome da ficha">
                    <Input
                      value={edit.nome}
                      onChange={(e) => atualizarEdicao({ nome: e.target.value })}
                    />
                  </Field>
                  <Field label="Tipo">
                    <NativeSelect
                      value={edit.categoria}
                      onChange={(e) => atualizarEdicao({ categoria: e.target.value })}
                    >
                      {CATEGORIAS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label="Descrição" className="sm:col-span-2">
                    <Input
                      value={edit.descricao}
                      onChange={(e) => atualizarEdicao({ descricao: e.target.value })}
                    />
                  </Field>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={edit.permite_link_publico}
                      onCheckedChange={(v) => atualizarEdicao({ permite_link_publico: v })}
                    />
                    Paciente pode preencher por link (WhatsApp)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={edit.ativo}
                      onCheckedChange={(v) => atualizarEdicao({ ativo: v })}
                    />
                    Ativa
                  </label>
                </div>
                <ModeloEditor
                  secoes={edit.secoes}
                  onChange={(secoes) => atualizarEdicao({ secoes })}
                />
              </fieldset>
            )}
            <div className="sticky bottom-0 space-y-2 border-t bg-background pt-3">
              {erroEdicao && (
                <p role="alert" className="text-sm text-destructive">
                  {erroEdicao}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="ghost" disabled={salvando} onClick={fecharEdicao}>
                  Cancelar
                </Button>
                <Button type="button" disabled={salvando} onClick={() => void salvar()}>
                  {salvando ? "Salvando…" : "Salvar ficha"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.nome ?? ""}
        wide
      >
        {preview && (
          <FormRenderer
            secoes={parseEstrutura(preview.estrutura)}
            respostas={respPrev}
            onChange={setRespPrev}
          />
        )}
      </Modal>
    </div>
  );
}
