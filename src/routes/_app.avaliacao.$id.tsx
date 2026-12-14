import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Printer, Signature } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AvaliacaoRow, PacienteRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { camposFaltando, parseEstrutura, type Respostas } from "@/lib/avaliacao";
import { errMsg, fmtDate, idade } from "@/lib/format";
import { Card, Field, NativeSelect, Pill } from "@/components/kit";
import { AvaliacaoLeitura, FormRenderer } from "@/components/avaliacao/FormRenderer";
import { FotosAvaliacao } from "@/components/avaliacao/FotosAvaliacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AssinaturasDoRegistro } from "@/components/prontuario/AssinaturasDoRegistro";
import { useMe } from "@/lib/session";

type AvaliacaoInterna = AvaliacaoRow & { pacientes: Pick<PacienteRow, "id" | "nome" | "data_nascimento"> | null };

export const Route = createFileRoute("/_app/avaliacao/$id")({ component: AvaliacaoPage });

function AvaliacaoPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const av = useQuery({
    queryKey: ["avaliacao", id],
    queryFn: () => unwrap(supabase.from("avaliacoes").select("*, pacientes(id, nome, data_nascimento)").eq("id", id).single().overrideTypes<AvaliacaoInterna, { merge: false }>()),
  });
  const [respostas, setRespostas] = useState<Respostas>({});
  const [data, setData] = useState("");
  const [profId, setProfId] = useState("");
  const [editando, setEditando] = useState(false);
  const [busy, setBusy] = useState(false);
  const [assinaturasAbertas, setAssinaturasAbertas] = useState(false);

  useEffect(() => {
    if (!av.data) return;
    setRespostas((av.data.respostas ?? {}) as Respostas);
    setData(av.data.data);
    setProfId(av.data.profissional_id ?? "");
    setEditando(av.data.status === "rascunho");
  }, [av.data]);

  if (av.isLoading || !av.data) return <div className="text-sm text-muted-foreground">Carregando…</div>;
  const a = av.data;
  const secoes = parseEstrutura(a.modelo_snapshot);
  const pac = a.pacientes;

  async function salvar(finalizar: boolean) {
    if (finalizar) {
      const faltando = camposFaltando(secoes, respostas);
      if (faltando.length) return void toast.error(`Preencha: ${faltando.join(", ")}`);
    }
    setBusy(true);
    const { error } = await supabase
      .from("avaliacoes")
      .update({
        respostas: respostas as never,
        data,
        profissional_id: profId || null,
        status: finalizar ? "finalizada" : a.status,
      })
      .eq("id", id);
    setBusy(false);
    if (error) return void toast.error(errMsg(error));
    toast.success(finalizar ? "Avaliação finalizada" : "Rascunho salvo");
    void qc.invalidateQueries({ queryKey: ["avaliacao", id] });
    void qc.invalidateQueries({ queryKey: ["paciente-avaliacoes"] });
    if (finalizar) setEditando(false);
  }

  const prof = profs.find((p) => p.id === profId);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        {pac && (
          <Link to="/pacientes/$id" params={{ id: pac.id }} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> {pac.nome}
          </Link>
        )}
        <div className="flex flex-wrap gap-2">
          {!editando && (
            <>
              <Button size="sm" variant="outline" onClick={() => setEditando(true)}><Pencil /> Editar</Button>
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
          <div>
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
        {editando ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Data"><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Field>
            <Field label="Profissional">
              <NativeSelect value={profId} onChange={(e) => setProfId(e.target.value)}>
                <option value="">—</option>
                {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </NativeSelect>
            </Field>
          </div>
        ) : (
          <div className="mt-2 text-sm text-muted-foreground">
            {fmtDate(a.data)} · {a.origem === "link_publico" ? "Preenchida pelo paciente (link)" : (prof?.nome ?? "—")}
          </div>
        )}
      </Card>

      {me.isClinico && <FotosAvaliacao key={a.id} avaliacaoId={a.id} pacienteId={a.paciente_id} />}

      {editando ? (
        <>
          <FormRenderer secoes={secoes} respostas={respostas} onChange={setRespostas} />
          <div className="sticky bottom-0 mt-4 flex justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur">
            <Button variant="outline" disabled={busy} onClick={() => void salvar(false)}>Salvar rascunho</Button>
            <Button disabled={busy} onClick={() => void salvar(true)}>Finalizar avaliação</Button>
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
