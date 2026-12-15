import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Printer, Signature } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AvaliacaoRow, PacienteRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { parseEstrutura, respostaVazia, type Respostas } from "@/lib/avaliacao";
import { fmtDate, idade } from "@/lib/format";
import { Card, Field, NativeSelect, Pill } from "@/components/kit";
import { AvaliacaoLeitura, FormRenderer } from "@/components/avaliacao/FormRenderer";
import { FotosAvaliacao } from "@/components/avaliacao/FotosAvaliacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AssinaturasDoRegistro } from "@/components/prontuario/AssinaturasDoRegistro";
import { useMe } from "@/lib/session";

type AvaliacaoInterna = AvaliacaoRow & { pacientes: Pick<PacienteRow, "id" | "nome" | "data_nascimento"> | null };

export const Route = createFileRoute("/_app/avaliacao/$id")({ component: AvaliacaoPage });

function consultaAvaliacao(id: string) {
  return {
    queryKey: ["avaliacao", id],
    queryFn: () => unwrap(supabase.from("avaliacoes").select("*, pacientes(id, nome, data_nascimento)").eq("id", id).single().overrideTypes<AvaliacaoInterna, { merge: false }>()),
  };
}

function AvaliacaoPage() {
  const { id } = Route.useParams();
  const av = useQuery(consultaAvaliacao(id));
  if (av.isPending) return <p role="status" className="text-sm text-muted-foreground">Carregando avaliação…</p>;
  if (!av.data) {
    return (
      <Card className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm">Não foi possível abrir esta avaliação.</p>
        <Button type="button" size="sm" variant="outline" disabled={av.isFetching} onClick={() => void av.refetch()}>Tentar novamente</Button>
        <Link to="/pacientes" className="text-sm text-primary underline">Voltar aos pacientes</Link>
      </Card>
    );
  }
  return <FichaAvaliacao key={id} a={av.data} />;
}

function prepararEdicao(a: AvaliacaoRow) {
  return {
    versao: a.updated_at,
    estrutura: a.modelo_snapshot,
    respostas: (a.respostas ?? {}) as Respostas,
    data: a.data,
    profId: a.profissional_id ?? "",
  };
}

function FichaAvaliacao({ a }: { a: AvaliacaoInterna }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const [edicao, setEdicao] = useState(() => a.status === "rascunho" ? prepararEdicao(a) : null);
  const [busy, setBusy] = useState(false);
  const [conflitoNaGravacao, setConflitoNaGravacao] = useState(false);
  const [erro, setErro] = useState("");
  const [validarCampos, setValidarCampos] = useState(false);
  const [assinaturasAbertas, setAssinaturasAbertas] = useState(false);
  const painelEdicao = useRef<HTMLFieldSetElement>(null);
  const campoData = useRef<HTMLInputElement>(null);
  const gravando = useRef(false);
  const chave = ["avaliacao", a.id];
  const estrutura = edicao?.estrutura ?? a.modelo_snapshot;
  const secoes = useMemo(() => parseEstrutura(estrutura), [estrutura]);
  const respostas = edicao?.respostas ?? (a.respostas ?? {}) as Respostas;
  const faltando = secoes.flatMap((s) => s.campos.filter((c) => c.obrigatorio && respostaVazia(respostas[c.id])));
  const conflito = !!edicao && (conflitoNaGravacao || a.updated_at !== edicao.versao);
  const pac = a.pacientes;

  function abrirEdicao() {
    setEdicao(prepararEdicao(a));
    setValidarCampos(false);
    setConflitoNaGravacao(false);
    setErro("");
  }

  async function carregarVersaoAtual() {
    if (gravando.current || !window.confirm("Descartar as alterações desta edição e carregar a avaliação salva?")) return;
    gravando.current = true;
    setBusy(true);
    setErro("");
    try {
      const atual = await qc.fetchQuery({ ...consultaAvaliacao(a.id), staleTime: 0 });
      setEdicao(atual.status === "rascunho" ? prepararEdicao(atual) : null);
      setValidarCampos(false);
      setConflitoNaGravacao(false);
    } catch {
      setErro("Não foi possível carregar a versão atual. Tente novamente.");
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  async function salvar(finalizar: boolean) {
    if (!edicao || gravando.current || conflito) return;
    setErro("");
    if (!edicao.data) {
      setErro("Informe a data da avaliação.");
      campoData.current?.focus();
      return;
    }
    if (finalizar && faltando.length) {
      setValidarCampos(true);
      requestAnimationFrame(() => painelEdicao.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    gravando.current = true;
    setBusy(true);
    try {
      const { data: salva, error } = await supabase.from("avaliacoes").update({
        respostas: edicao.respostas,
        data: edicao.data,
        profissional_id: edicao.profId || null,
        status: finalizar ? "finalizada" : "rascunho",
      }).eq("id", a.id).eq("updated_at", edicao.versao).select("*").maybeSingle();
      if (error) throw error;
      if (!salva) {
        setConflitoNaGravacao(true);
        return;
      }
      await qc.cancelQueries({ queryKey: chave, exact: true });
      qc.setQueryData<AvaliacaoInterna>(chave, { ...salva, pacientes: pac });
      void qc.invalidateQueries({ queryKey: ["paciente-avaliacoes"] });
      setEdicao(salva.status === "rascunho" ? prepararEdicao(salva) : null);
      setValidarCampos(false);
      toast.success(a.status === "finalizada" ? "Alterações salvas" : finalizar ? "Avaliação finalizada" : "Rascunho salvo");
    } catch {
      setErro("Não foi possível salvar a avaliação. Suas alterações continuam na ficha.");
    } finally {
      gravando.current = false;
      setBusy(false);
    }
  }

  const prof = profs.find((p) => p.id === a.profissional_id);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        {pac && (
          <Link to="/pacientes/$id" params={{ id: pac.id }} search={{ aba: "avaliacoes" }} className="inline-flex min-w-0 items-center gap-1 break-words text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" /> <span className="min-w-0">{pac.nome}</span>
          </Link>
        )}
        <div className="flex flex-wrap gap-2">
          {!edicao && (
            <>
              <Button size="sm" variant="outline" onClick={abrirEdicao}><Pencil /> Editar</Button>
              {me.isClinico && pac && a.status === "finalizada" && (
                <Button type="button" size="sm" variant="outline" onClick={() => setAssinaturasAbertas(true)}>
                  <Signature aria-hidden="true" /> Assinaturas do paciente
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> Imprimir / PDF</Button>
            </>
          )}
        </div>
      </div>

      {assinaturasAbertas && me.isClinico && pac && (
        <AssinaturasDoRegistro
          key={`${a.id}:${a.updated_at}`}
          tipo="avaliacoes"
          registroId={a.id}
          pacienteId={pac.id}
          pacienteNome={pac.nome}
          versao={a.updated_at}
          titulo={a.modelo_nome}
          onClose={() => setAssinaturasAbertas(false)}
        >
          <AvaliacaoLeitura secoes={secoes} respostas={(a.respostas ?? {}) as Respostas} />
        </AssinaturasDoRegistro>
      )}

      <Card className="mb-4">
        <div className="hidden items-center gap-3 border-b pb-3 print:flex">
          <img src="/logo.png" alt="" className="h-16 w-16 object-contain" />
          <div>
            <div className="font-semibold">{settings?.nome}</div>
            <div className="text-xs text-muted-foreground">{settings?.subtitulo} {settings?.telefone ? `· ${settings.telefone}` : ""}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-2 print:mt-3">
          <div className="min-w-0 break-words">
            <h1 className="text-xl font-semibold">{a.modelo_nome}</h1>
            <div className="text-sm text-muted-foreground">
              {pac?.nome}
              {pac?.data_nascimento ? ` · ${idade(pac.data_nascimento)} anos` : ""}
            </div>
          </div>
          <Pill className={a.status === "finalizada" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}>
            {a.status === "finalizada" ? "Finalizada" : "Rascunho"}
          </Pill>
        </div>
        {edicao ? (
          <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label="Data"><Input ref={campoData} type="date" value={edicao.data} onChange={(e) => setEdicao({ ...edicao, data: e.target.value })} /></Field>
            <Field label="Profissional">
              <NativeSelect value={edicao.profId} onChange={(e) => setEdicao({ ...edicao, profId: e.target.value })}>
                <option value="">—</option>
                {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </NativeSelect>
            </Field>
          </fieldset>
        ) : (
          <div className="mt-2 text-sm text-muted-foreground">
            {fmtDate(a.data)} · {a.origem === "link_publico" ? "Preenchida pelo paciente (link)" : (prof?.nome ?? "—")}
          </div>
        )}
      </Card>

      {me.isClinico && <FotosAvaliacao key={a.id} avaliacaoId={a.id} pacienteId={a.paciente_id} />}

      {edicao ? (
        <>
          <fieldset ref={painelEdicao} disabled={busy} className="min-w-0">
            <FormRenderer secoes={secoes} respostas={respostas} onChange={(valores) => setEdicao({ ...edicao, respostas: valores })}
              invalidos={new Set(validarCampos ? faltando.map((c) => c.id) : [])} />
          </fieldset>
          <div className="sticky bottom-0 mt-4 space-y-2 border-t bg-background/95 py-3 backdrop-blur">
            {conflito && (
              <p role="alert" className="text-sm text-destructive">
                A versão salva mudou. Copie as alterações deste formulário antes de carregar a versão atual.
              </p>
            )}
            {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
            {validarCampos && !!faltando.length && <p role="alert" className="text-sm text-destructive">Preencha os campos obrigatórios marcados na avaliação.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {conflito ? (
                <Button variant="outline" disabled={busy} onClick={() => void carregarVersaoAtual()}>Carregar versão atual</Button>
              ) : a.status === "rascunho" ? (
                <Button variant="outline" disabled={busy} onClick={() => void salvar(false)}>Salvar rascunho</Button>
              ) : (
                <Button variant="outline" disabled={busy} onClick={() => {
                  setEdicao(null);
                  setValidarCampos(false);
                  setErro("");
                }}>Cancelar edição</Button>
              )}
              <Button disabled={busy || conflito} onClick={() => void salvar(true)}>
                {busy ? "Salvando…" : a.status === "finalizada" ? "Salvar alterações" : "Finalizar avaliação"}
              </Button>
            </div>
          </div>
        </>
      ) : (
        <Card>
          <AvaliacaoLeitura secoes={secoes} respostas={respostas} />
          {prof && (
            <div className="mt-10 hidden text-center text-sm print:block">
              ____________________________________<br />
              {prof.nome}{prof.registro ? ` — ${prof.registro}` : ""}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
