import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Paperclip, Pencil, Plus, Printer, Signature, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AgendamentoRow, EvolucaoRow, ServicoRow } from "@/integrations/supabase/types";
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

type AtendimentoEvolucao = Pick<AgendamentoRow, "id" | "inicio" | "status"> & { servicos: Pick<ServicoRow, "nome"> | null };

type Form = { id?: string; data: string; profissional_id: string; agendamento_id: string; conduta: string; dor_eva: number | null; arquivos: File[] };

export function Evolucoes({ pacienteId, pacienteNome }: { pacienteId: string; pacienteNome: string }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const [f, setF] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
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
      unwrap(supabase.from("agendamentos").select("id, inicio, status, servicos(nome)").eq("paciente_id", pacienteId).in("status", ["compareceu", "confirmado", "agendado"]).order("inicio", { ascending: false }).limit(40).overrideTypes<AtendimentoEvolucao[], { merge: false }>()),
  });

  const profNome = (id: string | null) => profs.find((p) => p.id === id)?.nome ?? "—";

  function abrirNova() {
    setF({ data: todayISO(), profissional_id: me.profissional?.id ?? "", agendamento_id: "", conduta: "", dor_eva: null, arquivos: [] });
  }
  function abrirEdicao(e: EvolucaoRow) {
    setF({ id: e.id, data: e.data, profissional_id: e.profissional_id ?? "", agendamento_id: e.agendamento_id ?? "", conduta: e.conduta, dor_eva: e.dor_eva, arquivos: [] });
  }

  async function salvar() {
    if (!f) return;
    if (!f.conduta.trim()) return void toast.error("Descreva a conduta realizada");
    setBusy(true);
    try {
      const row = {
        paciente_id: pacienteId,
        data: f.data,
        profissional_id: f.profissional_id || null,
        agendamento_id: f.agendamento_id || null,
        conduta: f.conduta.trim(),
        dor_eva: f.dor_eva,
      };
      const res = f.id
        ? await supabase.from("evolucoes").update(row).eq("id", f.id).select("id").single()
        : await supabase.from("evolucoes").insert({ ...row, created_by: me.userId }).select("id").single();
      if (res.error || !res.data) throw res.error;
      for (const file of f.arquivos) {
        const up = await enviarArquivo(`pacientes/${pacienteId}`, file);
        const { error } = await supabase.from("paciente_arquivos").insert({
          paciente_id: pacienteId,
          evolucao_id: res.data.id,
          categoria: file.type.startsWith("image/") ? "foto" : "documento",
          nome: up.nome,
          path: up.path,
          mime: file.type || null,
          tamanho: file.size,
          created_by: me.userId,
        });
        if (error) throw error;
      }
      toast.success("Evolução salva");
      void qc.invalidateQueries({ queryKey: ["evolucoes", pacienteId] });
      void qc.invalidateQueries({ queryKey: ["evolucao-anexos", pacienteId] });
      void qc.invalidateQueries({ queryKey: ["arquivos", pacienteId] });
      setF(null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function excluir(e: EvolucaoRow) {
    if (!confirm("Excluir esta evolução? Ela fica guardada no histórico do prontuário.")) return;
    const { error } = await supabase.from("evolucoes").update({ deleted_at: new Date().toISOString(), deleted_by: me.userId }).eq("id", e.id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["evolucoes", pacienteId] });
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
  const evolucaoAssinada = lista.find((e) => e.id === assinaturaId);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={abrirNova}><Plus /> Nova evolução</Button>
        {lista.length > 0 && <Button variant="outline" onClick={imprimirHistorico}><Printer /> Histórico em PDF</Button>}
      </div>

      <GraficosEvolucao
        pacienteId={pacienteId}
        evolucoes={lista}
        carregandoEvolucoes={evolucoes.isPending}
        erroEvolucoes={evolucoes.isError}
      />

      {lista.length === 0 ? (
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
                  <p className="mt-2 whitespace-pre-wrap text-sm">{e.conduta}</p>
                  {me.isClinico && (
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setAssinaturaId(e.id)}>
                      <Signature aria-hidden="true" /> Assinaturas do paciente
                    </Button>
                  )}
                  {fotos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {fotos.map((a) => (
                        <button key={a.id} onClick={() => void abrirArquivo(a.path)} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                          <Paperclip className="h-3 w-3" /> {a.nome}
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
            <p className="whitespace-pre-wrap">{evolucaoAssinada.conduta}</p>
          </div>
        </AssinaturasDoRegistro>
      )}

      <Modal open={f !== null} onClose={() => setF(null)} title={f?.id ? "Editar evolução" : "Nova evolução"} wide>
        {f && (
          <div className="grid gap-3 sm:grid-cols-2">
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
            <Field label="Conduta / evolução" className="sm:col-span-2">
              <Textarea rows={6} placeholder="Descreva as condutas realizadas durante o atendimento e a resposta do paciente." value={f.conduta} onChange={(e) => setF({ ...f, conduta: e.target.value })} />
            </Field>
            <Field label="Dor ao final (EVA)" className="sm:col-span-2">
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: 11 }, (_, n) => (
                  <button key={n} type="button" onClick={() => setF({ ...f, dor_eva: f.dor_eva === n ? null : n })} className={`h-8 w-8 rounded-md border text-sm ${f.dor_eva === n ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{n}</button>
                ))}
              </div>
            </Field>
            <Field label="Fotos / anexos" className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
                <ImagePlus className="h-4 w-4" />
                {f.arquivos.length ? `${f.arquivos.length} arquivo(s) selecionado(s)` : "Adicionar fotos ou PDF"}
                <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={(e) => setF({ ...f, arquivos: Array.from(e.target.files ?? []) })} />
              </label>
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="ghost" onClick={() => setF(null)}>Cancelar</Button>
              <Button disabled={busy} onClick={() => void salvar()}>{busy ? "Salvando…" : "Salvar evolução"}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
