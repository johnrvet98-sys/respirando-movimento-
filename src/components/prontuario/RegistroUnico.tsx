import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { History, Pencil, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDateTime, todayISO } from "@/lib/format";
import { esc, imprimir, localEData } from "@/lib/print";
import { assinaturaDe } from "@/lib/profissional";
import { Card, Field, Modal, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type CampoPront = {
  key: string;
  label: string;
  tipo: "texto" | "texto_longo" | "numero" | "sim_nao" | "eva";
  largo?: boolean;
  placeholder?: string;
  /** Só mostra quando o campo sim/não indicado for "sim". */
  dependeDe?: string;
};

type Tabela = "prontuario_exame_fisico" | "prontuario_diagnostico" | "prontuario_plano";
type Valor = string | number | boolean | null;
type VersaoEmEdicao = { id: string; atualizadoEm: string } | null;
const avisoConflito = "O registro mudou ou está indisponível. Copie suas alterações, feche o editor e confira o registro antes de tentar novamente.";

function textoValor(c: CampoPront, v: Valor | undefined): string {
  if (v == null || v === "") return "—";
  if (c.tipo === "sim_nao") return v ? "Sim" : "Não";
  if (c.tipo === "eva") return `${v}/10`;
  return String(v);
}

/** Exame físico, diagnóstico e plano: um registro atual por paciente, com histórico de versões. */
export function RegistroUnico({
  tabela,
  titulo,
  campos,
  pacienteId,
  pacienteNome,
}: {
  tabela: Tabela;
  titulo: string;
  campos: CampoPront[];
  pacienteId: string;
  pacienteNome: string;
}) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais(false);
  const { data: settings } = useSettings();
  const key = [tabela, pacienteId];
  const consulta = useQuery({
    queryKey: key,
    queryFn: () => unwrap(supabase.from(tabela).select("*").eq("paciente_id", pacienteId).maybeSingle()),
  });
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState<Record<string, Valor>>({});
  const [profId, setProfId] = useState("");
  const [historico, setHistorico] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [conflito, setConflito] = useState(false);
  const gravando = useRef(false);
  const versaoOriginal = useRef<VersaoEmEdicao>(null);

  const reg = consulta.data;
  const row = reg as Record<string, Valor> | null | undefined;

  function abrirEdicao() {
    if (!consulta.isSuccess) return;
    const base: Record<string, Valor> = {};
    for (const c of campos) base[c.key] = row?.[c.key] ?? null;
    versaoOriginal.current = reg ? { id: reg.id, atualizadoEm: reg.updated_at } : null;
    setF(base);
    setProfId(reg?.profissional_id ?? me.profissional?.id ?? "");
    setConflito(false);
    setEdit(true);
  }

  function fecharEdicao() {
    if (!gravando.current) setEdit(false);
  }

  const versoes = useQuery({
    queryKey: ["versoes", tabela, row?.["id"]],
    enabled: historico && Boolean(row?.["id"]),
    queryFn: () =>
      unwrap(supabase.from("prontuario_versoes").select("*").eq("tabela", tabela).eq("registro_id", String(row?.["id"])).order("created_at", { ascending: false })),
  });

  async function salvar() {
    if (gravando.current || conflito) return;
    const payload: Record<string, Valor> = { paciente_id: pacienteId, profissional_id: profId || null, updated_by: me.userId };
    for (const c of campos) {
      const v = f[c.key];
      payload[c.key] = v === "" ? null : (v ?? null);
    }

    gravando.current = true;
    setSalvando(true);
    try {
      const versao = versaoOriginal.current;
      const tabelaAtual = supabase.from(tabela);
      const resultado = versao
        ? await tabelaAtual.update(payload as never)
          .eq("paciente_id", pacienteId).eq("id", versao.id).eq("updated_at", versao.atualizadoEm)
          .select("id").maybeSingle()
        : await tabelaAtual.insert(payload as never).select("id").single();
      if ((!versao && resultado.error?.code === "23505") || (!resultado.error && !resultado.data)) {
        setConflito(true);
        void qc.invalidateQueries({ queryKey: key });
        return;
      }
      if (resultado.error) throw resultado.error;
      toast.success(`${titulo} salvo`);
      void qc.invalidateQueries({ queryKey: key });
      setEdit(false);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      gravando.current = false;
      setSalvando(false);
    }
  }

  async function imprimirRegistro() {
    if (!row || !settings) return;
    const prof = profs.find((p) => p.id === row["profissional_id"]);
    const corpo = `<dl><dt>Paciente</dt><dd>${esc(pacienteNome)}</dd><dt>Profissional</dt><dd>${esc(prof?.nome ?? "—")}</dd>${campos
      .filter((c) => !c.dependeDe || row[c.dependeDe])
      .map((c) => `<div class="${c.largo || c.tipo === "texto_longo" ? "full" : ""}"><dt>${esc(c.label)}</dt><dd>${esc(textoValor(c, row[c.key]))}</dd></div>`)
      .join("")}</dl>`;
    imprimir({
      titulo,
      corpoHtml: corpo,
      timbre: { clinica: settings.nome, subtitulo: settings.subtitulo, endereco: settings.endereco, telefone: settings.telefone },
      assinatura: prof ? await assinaturaDe(prof) : null,
      local: localEData(settings.cidade, todayISO()),
    });
  }

  const profNome = (id: unknown) => profs.find((p) => p.id === id)?.nome ?? "—";

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base">{titulo}</h3>
          {row && (
            <p className="text-xs text-muted-foreground">
              {profNome(row["profissional_id"])} · atualizado em {fmtDateTime(String(row["updated_at"]))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {row && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setHistorico(true)}><History /> Histórico</Button>
              <Button size="sm" variant="outline" onClick={() => void imprimirRegistro()}><Printer /> Imprimir</Button>
            </>
          )}
          {consulta.isSuccess && <Button size="sm" onClick={abrirEdicao}><Pencil /> {row ? "Editar" : "Preencher"}</Button>}
        </div>
      </div>

      {consulta.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">Carregando registro…</p>
      ) : consulta.isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar o registro.</p>
          <Button type="button" size="sm" variant="outline" disabled={consulta.isFetching} onClick={() => void consulta.refetch()}>Tentar novamente</Button>
        </div>
      ) : !row ? (
        <p className="text-sm text-muted-foreground">Ainda não preenchido.</p>
      ) : (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {campos
            .filter((c) => !c.dependeDe || row[c.dependeDe])
            .map((c) => (
              <div key={c.key} className={c.largo || c.tipo === "texto_longo" ? "sm:col-span-2" : ""}>
                <dt className="text-xs text-muted-foreground">{c.label}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm">{textoValor(c, row[c.key])}</dd>
              </div>
            ))}
        </dl>
      )}

      <Modal open={edit} onClose={fecharEdicao} title={titulo} wide>
        <fieldset disabled={salvando} className="min-w-0 grid gap-3 sm:grid-cols-2">
          <Field label="Profissional" className="sm:col-span-2">
            <NativeSelect value={profId} onChange={(e) => setProfId(e.target.value)}>
              <option value="">—</option>
              {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </NativeSelect>
          </Field>
          {campos
            .filter((c) => !c.dependeDe || f[c.dependeDe])
            .map((c) => (
              <Field key={c.key} label={c.label} className={c.largo || c.tipo === "texto_longo" ? "sm:col-span-2" : ""}>
                {c.tipo === "texto_longo" ? (
                  <Textarea rows={3} placeholder={c.placeholder} value={(f[c.key] as string) ?? ""} onChange={(e) => setF((atual) => ({ ...atual, [c.key]: e.target.value }))} />
                ) : c.tipo === "numero" ? (
                  <Input type="number" step="any" placeholder={c.placeholder} value={(f[c.key] as number | null) ?? ""} onChange={(e) => setF((atual) => ({ ...atual, [c.key]: e.target.value === "" ? null : Number(e.target.value) }))} />
                ) : c.tipo === "sim_nao" ? (
                  <div className="flex gap-2">
                    {[true, false].map((b) => (
                      <button
                        key={String(b)}
                        type="button"
                        aria-pressed={f[c.key] === b}
                        onClick={() => setF((atual) => ({ ...atual, [c.key]: atual[c.key] === b ? null : b }))}
                        className={`rounded-full border px-4 py-1.5 text-sm ${f[c.key] === b ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                      >
                        {b ? "Sim" : "Não"}
                      </button>
                    ))}
                  </div>
                ) : c.tipo === "eva" ? (
                  <div className="flex flex-wrap gap-1">
                    {Array.from({ length: 11 }, (_, n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={f[c.key] === n}
                        onClick={() => setF((atual) => ({ ...atual, [c.key]: atual[c.key] === n ? null : n }))}
                        className={`size-10 rounded-md border text-sm ${f[c.key] === n ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Input placeholder={c.placeholder} value={(f[c.key] as string) ?? ""} onChange={(e) => setF((atual) => ({ ...atual, [c.key]: e.target.value }))} />
                )}
              </Field>
            ))}
        </fieldset>
        {conflito && <p role="alert" className="mt-4 text-sm text-destructive">{avisoConflito}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" disabled={salvando} onClick={fecharEdicao}>Cancelar</Button>
          <Button disabled={salvando || conflito} onClick={() => void salvar()}>{salvando ? "Salvando…" : "Salvar"}</Button>
        </div>
      </Modal>

      <Modal open={historico} onClose={() => setHistorico(false)} title={`Histórico — ${titulo}`} wide>
        {versoes.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando histórico…</p>
        ) : versoes.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar o histórico.</p>
            <Button type="button" size="sm" variant="outline" disabled={versoes.isFetching} onClick={() => void versoes.refetch()}>Tentar novamente</Button>
          </div>
        ) : (versoes.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma alteração anterior.</p>
        ) : (
          <div className="space-y-4">
            {(versoes.data ?? []).map((v) => {
              const d = v.dados as Record<string, Valor>;
              return (
                <div key={v.id} className="rounded-lg border p-3">
                  <div className="mb-2 text-xs text-muted-foreground">Versão substituída em {fmtDateTime(v.created_at)}</div>
                  <dl className="grid gap-2 text-sm sm:grid-cols-2">
                    {campos.filter((c) => d[c.key] != null && d[c.key] !== "").map((c) => (
                      <div key={c.key} className="min-w-0"><dt className="text-xs text-muted-foreground">{c.label}</dt><dd className="whitespace-pre-wrap break-words">{textoValor(c, d[c.key])}</dd></div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </Card>
  );
}

export const CAMPOS_EXAME: CampoPront[] = [
  { key: "pressao_arterial", label: "Pressão arterial (mmHg)", tipo: "texto", placeholder: "120/80" },
  { key: "freq_cardiaca", label: "Frequência cardíaca (bpm)", tipo: "numero" },
  { key: "freq_respiratoria", label: "Frequência respiratória (irpm)", tipo: "numero" },
  { key: "temperatura", label: "Temperatura (°C)", tipo: "numero" },
  { key: "peso", label: "Peso (kg)", tipo: "numero" },
  { key: "altura", label: "Altura (m)", tipo: "numero" },
  { key: "dor_eva", label: "Dor — EVA (0 a 10)", tipo: "eva", largo: true },
  { key: "dor_obs", label: "Observações sobre a dor", tipo: "texto_longo", placeholder: "Localização, característica, irradiação, fatores de melhora/piora." },
  { key: "fez_cirurgia", label: "Realizou cirurgia?", tipo: "sim_nao" },
  { key: "cirurgias", label: "Qual(is) cirurgia(s)?", tipo: "texto_longo", dependeDe: "fez_cirurgia" },
  { key: "usa_medicamentos", label: "Usa medicamentos atualmente?", tipo: "sim_nao" },
  { key: "medicamentos", label: "Quais medicamentos?", tipo: "texto_longo", dependeDe: "usa_medicamentos" },
  { key: "tem_exames", label: "Possui exames complementares?", tipo: "sim_nao" },
  { key: "exames", label: "Quais exames complementares?", tipo: "texto_longo", dependeDe: "tem_exames" },
  { key: "apresentacao", label: "Apresentação do paciente", tipo: "texto_longo" },
  { key: "inspecao_palpacao", label: "Inspeção e palpação", tipo: "texto_longo" },
  { key: "marcha", label: "Marcha", tipo: "texto" },
  { key: "adm", label: "Amplitude de movimento (ADM)", tipo: "texto_longo" },
  { key: "forca", label: "Força muscular", tipo: "texto_longo" },
  { key: "testes_especiais", label: "Testes especiais / ortopédicos", tipo: "texto_longo" },
  { key: "semiologia", label: "Semiologia", tipo: "texto_longo" },
  { key: "observacoes", label: "Observações", tipo: "texto_longo" },
];

export const CAMPOS_DIAGNOSTICO: CampoPront[] = [
  { key: "queixa_principal", label: "Queixa principal", tipo: "texto_longo" },
  { key: "diagnostico_clinico", label: "Diagnóstico clínico (médico)", tipo: "texto_longo" },
  { key: "cid", label: "CID", tipo: "texto" },
  { key: "diagnostico_fisio", label: "Diagnóstico fisioterapêutico", tipo: "texto_longo" },
];

export const CAMPOS_PLANO: CampoPront[] = [
  { key: "objetivos", label: "Objetivos do tratamento", tipo: "texto_longo" },
  { key: "recursos", label: "Recursos terapêuticos", tipo: "texto_longo", placeholder: "Cinesioterapia, eletroterapia, Pilates, terapia manual…" },
  { key: "conduta", label: "Conduta", tipo: "texto_longo" },
  { key: "frequencia", label: "Frequência", tipo: "texto", placeholder: "2x por semana" },
  { key: "sessoes_previstas", label: "Sessões previstas", tipo: "numero" },
];
