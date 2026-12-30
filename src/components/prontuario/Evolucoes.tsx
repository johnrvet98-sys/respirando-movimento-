import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, ImagePlus, Paperclip, Pencil, Plus, Printer, Signature, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { EvolucaoRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDate, fmtTime, todayISO } from "@/lib/format";
import { abrirArquivo, enviarArquivo } from "@/lib/storage";
import { esc, imprimir, paragrafos } from "@/lib/print";
import { Card, Empty, Field, Modal, NativeSelect, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AssinaturasDoRegistro } from "@/components/prontuario/AssinaturasDoRegistro";
import { GraficosEvolucao } from "@/components/prontuario/GraficosEvolucao";

type AnexoPendente = { arquivo: File; enviado?: Awaited<ReturnType<typeof enviarArquivo>> };
type Form = {
  id?: string;
  versao: string;
  conflito?: boolean;
  gravado?: boolean;
  data: string;
  profissional_id: string;
  agendamento_id: string;
  conduta: string;
  dor_eva: number | null;
  arquivos: AnexoPendente[];
};

export function Evolucoes({ pacienteId, pacienteNome, novaParaAgendamento, aoAbrirNova }: {
  pacienteId: string;
  pacienteNome: string;
  /** Vindo do botão "Escrever evolução" do agendamento: abre a nova evolução já ligada a esse atendimento. */
  novaParaAgendamento?: string;
  aoAbrirNova?: () => void;
}) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const [f, setF] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const gravando = useRef(false);
  const [assinaturaId, setAssinaturaId] = useState<string | null>(null);

  const evolucoes = useQuery({
    queryKey: ["evolucoes", pacienteId],
    queryFn: () => unwrap(supabase.from("evolucoes").select("*").eq("paciente_id", pacienteId).is("deleted_at", null).order("data", { ascending: false }).order("created_at", { ascending: false })),
  });
  const anexos = useQuery({
    queryKey: ["evolucao-anexos", pacienteId],
    queryFn: () => unwrap(supabase.from("paciente_arquivos").select("*").eq("paciente_id", pacienteId).not("evolucao_id", "is", null)),
  });
  const atendimentos = useQuery({
    queryKey: ["evolucao-atendimentos", pacienteId],
    queryFn: () =>
      unwrap(supabase.from("agendamentos").select("id, inicio, status, servicos(nome)").eq("paciente_id", pacienteId).in("status", ["compareceu", "confirmado", "agendado"]).order("inicio", { ascending: false }).limit(40)),
  });

  const profNome = (id: string | null) => profs.find((p) => p.id === id)?.nome ?? "—";

  const abriuAtalho = useRef<string | null>(null);
  useEffect(() => {
    if (!novaParaAgendamento || abriuAtalho.current === novaParaAgendamento || atendimentos.isLoading) return;
    abriuAtalho.current = novaParaAgendamento;
    const at = atendimentos.data?.find((a) => a.id === novaParaAgendamento);
    setF({
      versao: "",
      data: at ? todayISO(new Date(at.inicio)) : todayISO(),
      profissional_id: me.profissional?.id ?? "",
      agendamento_id: at?.id ?? "",
      conduta: "",
      dor_eva: null,
      arquivos: [],
    });
    aoAbrirNova?.();
  }, [novaParaAgendamento, atendimentos.isLoading, atendimentos.data, me.profissional?.id, aoAbrirNova]);

  function abrirNova() {
    // já liga ao atendimento de hoje deste paciente, se houver
    const deHoje = (atendimentos.data ?? []).find((a) => todayISO(new Date(a.inicio)) === todayISO());
    setF({ versao: "", data: todayISO(), profissional_id: me.profissional?.id ?? "", agendamento_id: deHoje?.id ?? "", conduta: "", dor_eva: null, arquivos: [] });
  }
  function abrirEdicao(e: EvolucaoRow) {
    setF({ id: e.id, versao: e.updated_at, data: e.data, profissional_id: e.profissional_id ?? "", agendamento_id: e.agendamento_id ?? "", conduta: e.conduta, dor_eva: e.dor_eva, arquivos: [] });
  }

  function fecharEditor() {
    if (!gravando.current) setF(null);
  }

  async function salvar() {
    if (!f || gravando.current || f.conflito) return;
    if (!f.data) return void toast.error("Informe a data da evolução");
    if (!f.conduta.trim()) return void toast.error("Descreva a conduta realizada");
    gravando.current = true;
    setBusy(true);
    let evolucaoId = f.id;
    let registroGravado = Boolean(f.gravado);
    let anexosGravados = false;
    try {
      if (!registroGravado) {
        const row = {
          paciente_id: pacienteId,
          data: f.data,
          profissional_id: f.profissional_id || null,
          agendamento_id: f.agendamento_id || null,
          conduta: f.conduta.trim(),
          dor_eva: f.dor_eva,
        };
        const res = evolucaoId
          ? await supabase.from("evolucoes").update(row).eq("id", evolucaoId).eq("paciente_id", pacienteId).eq("updated_at", f.versao).is("deleted_at", null).select("id").maybeSingle()
          : await supabase.from("evolucoes").insert({ ...row, created_by: me.userId }).select("id").single();
        if (res.error) throw res.error;
        if (!res.data) {
          setF((atual) => atual && { ...atual, conflito: true });
          void qc.invalidateQueries({ queryKey: ["evolucoes", pacienteId] });
          return;
        }
        const idGravado = res.data.id;
        evolucaoId = idGravado;
        registroGravado = true;
        setF((atual) => atual && { ...atual, id: idGravado, gravado: true });
        void qc.invalidateQueries({ queryKey: ["evolucoes", pacienteId] });
      }

      if (!evolucaoId) throw new Error("Não foi possível identificar a evolução.");
      for (const { arquivo, enviado } of f.arquivos) {
        const upload = enviado ?? await enviarArquivo(`pacientes/${pacienteId}`, arquivo);
        if (!enviado) {
          setF((atual) => atual && {
            ...atual,
            arquivos: atual.arquivos.map((item) => item.arquivo === arquivo ? { arquivo, enviado: upload } : item),
          });
        }
        const { error } = await supabase.from("paciente_arquivos").upsert({
          paciente_id: pacienteId,
          evolucao_id: evolucaoId,
          categoria: arquivo.type.startsWith("image/") ? "foto" : "documento",
          nome: upload.nome,
          path: upload.path,
          mime: arquivo.type || null,
          tamanho: arquivo.size,
          created_by: me.userId,
        }, { onConflict: "path", ignoreDuplicates: true });
        if (error) throw error;
        anexosGravados = true;
        setF((atual) => atual && {
          ...atual,
          arquivos: atual.arquivos.filter((item) => item.arquivo !== arquivo),
        });
      }
      toast.success(f.gravado ? "Anexos enviados" : "Evolução salva");
      setF(null);
    } catch (e) {
      if (registroGravado) toast.error(`A evolução foi salva. Os anexos pendentes continuam no editor. ${errMsg(e)}`);
      else toast.error(errMsg(e));
    } finally {
      if (anexosGravados) {
        void qc.invalidateQueries({ queryKey: ["evolucao-anexos", pacienteId] });
        void qc.invalidateQueries({ queryKey: ["arquivos", pacienteId] });
      }
      gravando.current = false;
      setBusy(false);
    }
  }

  async function excluir(e: EvolucaoRow) {
    if (!confirm("Excluir esta evolução? Ela fica guardada no histórico do prontuário.")) return;
    try {
      const { data, error } = await supabase.from("evolucoes")
        .update({ deleted_at: new Date().toISOString(), deleted_by: me.userId })
        .eq("id", e.id).eq("paciente_id", pacienteId).eq("updated_at", e.updated_at).is("deleted_at", null)
        .select("id").maybeSingle();
      if (error) throw error;
      if (!data) toast.error("A evolução mudou ou já foi excluída. Confira a lista atualizada.");
      else toast.success("Evolução excluída.");
      void qc.invalidateQueries({ queryKey: ["evolucoes", pacienteId] });
    } catch (error) {
      toast.error(errMsg(error));
    }
  }

  function imprimirHistorico() {
    if (!settings) return;
    const lista = [...(evolucoes.data ?? [])].reverse();
    const corpo =
      `<p><strong>Paciente:</strong> ${esc(pacienteNome)} · <strong>Sessões registradas:</strong> ${lista.length}</p>` +
      lista
        .map(
          (e, i) =>
            `<div class="evo"><h2>Sessão ${i + 1} — ${esc(fmtDate(e.data))}</h2><div class="meta">${esc(profNome(e.profissional_id))}${e.dor_eva != null ? ` · Dor (EVA): ${e.dor_eva}/10` : ""}</div>${paragrafos(e.conduta)}</div>`,
        )
        .join("");
    imprimir({ titulo: "Evolução do paciente", corpoHtml: corpo, timbre: { clinica: settings.nome, subtitulo: settings.subtitulo, endereco: settings.endereco, telefone: settings.telefone } });
  }

  const lista = evolucoes.data ?? [];
  /** Conduta da evolução mais recente, para repetir numa sessão parecida e só ajustar o que mudou. */
  const ultimaConduta = lista[0]?.conduta ?? "";
  const evolucaoAssinada = lista.find((e) => e.id === assinaturaId);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={abrirNova}><Plus /> Nova evolução</Button>
        {evolucoes.isSuccess && lista.length > 0 && <Button variant="outline" onClick={imprimirHistorico}><Printer /> Histórico em PDF</Button>}
      </div>

      <GraficosEvolucao
        pacienteId={pacienteId}
        evolucoes={lista}
        carregandoEvolucoes={evolucoes.isPending}
        erroEvolucoes={evolucoes.isError}
      />

      {evolucoes.isPending ? (
        <p role="status" className="py-3 text-sm text-muted-foreground">Carregando evoluções…</p>
      ) : evolucoes.isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar as evoluções.</p>
          <Button type="button" size="sm" variant="outline" disabled={evolucoes.isFetching} onClick={() => void evolucoes.refetch()}>Tentar novamente</Button>
        </div>
      ) : lista.length === 0 ? (
        <Empty>Nenhuma evolução registrada.</Empty>
      ) : (
        <ol className="relative space-y-4 border-l-2 border-rm-blue/20 pl-5">
          {lista.map((e) => {
            const fotos = (anexos.data ?? []).filter((a) => a.evolucao_id === e.id);
            return (
              <li key={e.id} className="relative">
                <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-white bg-rm-green ring-2 ring-rm-green/30" />
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold">{fmtDate(e.data)}</div>
                      <div className="text-xs text-muted-foreground">{profNome(e.profissional_id)}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      {e.dor_eva != null && <Pill className="bg-primary-soft text-primary">EVA {e.dor_eva}/10</Pill>}
                      <Button size="icon" variant="ghost" onClick={() => abrirEdicao(e)} aria-label="Editar"><Pencil /></Button>
                      {me.isAdmin && <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void excluir(e)} aria-label="Excluir"><Trash2 /></Button>}
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{e.conduta}</p>
                  {me.isClinico && (
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setAssinaturaId(e.id)}>
                      <Signature aria-hidden="true" /> Assinaturas do paciente
                    </Button>
                  )}
                  {fotos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {fotos.map((a) => (
                        <button key={a.id} type="button" onClick={() => void abrirArquivo(a.path)} className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border px-2 py-1 text-left text-xs hover:bg-muted">
                          <Paperclip aria-hidden="true" className="h-3 w-3 shrink-0" /> <span className="min-w-0 break-words">{a.nome}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {me.isClinico && evolucaoAssinada && (
        <AssinaturasDoRegistro
          key={`${evolucaoAssinada.id}:${evolucaoAssinada.updated_at}`}
          tipo="evolucoes"
          registroId={evolucaoAssinada.id}
          pacienteId={pacienteId}
          pacienteNome={pacienteNome}
          versao={evolucaoAssinada.updated_at}
          titulo={`Evolução de ${fmtDate(evolucaoAssinada.data)}`}
          onClose={() => setAssinaturaId(null)}
        >
          <div className="space-y-2 text-sm">
            <p>Profissional · {profNome(evolucaoAssinada.profissional_id)}{evolucaoAssinada.dor_eva != null && ` · EVA ${evolucaoAssinada.dor_eva}/10`}</p>
            <p className="whitespace-pre-wrap break-words">{evolucaoAssinada.conduta}</p>
          </div>
        </AssinaturasDoRegistro>
      )}

      <Modal open={f !== null} onClose={fecharEditor} title={f?.gravado ? "Anexos da evolução" : f?.id ? "Editar evolução" : "Nova evolução"} wide>
        {f && (
          <div className="space-y-4">
            <fieldset disabled={busy || f.gravado} className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Field label="Data"><Input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></Field>
              <Field label="Fisioterapeuta">
                <NativeSelect value={f.profissional_id} onChange={(e) => setF({ ...f, profissional_id: e.target.value })}>
                  <option value="">—</option>
                  {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Atendimento relacionado" className="sm:col-span-2">
                <NativeSelect value={f.agendamento_id} onChange={(e) => setF({ ...f, agendamento_id: e.target.value })}>
                  <option value="">Nenhum</option>
                  {(atendimentos.data ?? []).map((a) => (
                    <option key={a.id} value={a.id}>{fmtDate(a.inicio)} {fmtTime(a.inicio)} — {a.servicos?.nome ?? "Atendimento"}</option>
                  ))}
                </NativeSelect>
              </Field>
              {!f.id && !f.conduta.trim() && ultimaConduta && (
                <div className="sm:col-span-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setF({ ...f, conduta: ultimaConduta })}>
                    <Copy aria-hidden="true" /> Copiar a última evolução
                  </Button>
                  <span className="ml-2 text-xs text-muted-foreground">Traz o texto da sessão anterior para você só ajustar o que mudou.</span>
                </div>
              )}
              <Field label="Conduta / evolução" className="sm:col-span-2">
                <Textarea rows={6} placeholder="Descreva as condutas realizadas durante o atendimento e a resposta do paciente." value={f.conduta} onChange={(e) => setF({ ...f, conduta: e.target.value })} />
              </Field>
              <Field label="Dor ao final (EVA)" className="sm:col-span-2">
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: 11 }, (_, n) => (
                    <button key={n} type="button" aria-pressed={f.dor_eva === n} onClick={() => setF({ ...f, dor_eva: f.dor_eva === n ? null : n })} className={`size-10 rounded-md border text-sm ${f.dor_eva === n ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{n}</button>
                  ))}
                </div>
              </Field>
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">Fotos / anexos</span>
                <span className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
                  <ImagePlus aria-hidden="true" className="h-4 w-4" />
                  {f.arquivos.length ? `${f.arquivos.length} arquivo(s) selecionado(s)` : "Adicionar fotos ou PDF"}
                  <input type="file" multiple accept="image/*,application/pdf" aria-label="Selecionar fotos ou PDF" className="sr-only" onChange={(e) => {
                    const arquivos = Array.from(e.target.files ?? [], (arquivo) => ({ arquivo }));
                    setF((atual) => atual && { ...atual, arquivos });
                  }} />
                </span>
              </label>
            </fieldset>
            {f.gravado && (
              <p role="status" className="text-sm text-muted-foreground">
                A evolução foi salva. {f.arquivos.length === 1 ? "Há 1 anexo pendente." : `Há ${f.arquivos.length} anexos pendentes.`}
              </p>
            )}
            {f.conflito && <p role="alert" className="text-sm text-destructive">A evolução mudou ou foi excluída. Copie o conteúdo em edição, feche e consulte a lista atualizada.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={busy} onClick={fecharEditor}>{f.gravado ? "Fechar" : "Cancelar"}</Button>
              <Button disabled={busy || f.conflito} onClick={() => void salvar()}>
                {busy ? "Salvando…" : f.gravado ? "Reenviar anexos pendentes" : "Salvar evolução"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
