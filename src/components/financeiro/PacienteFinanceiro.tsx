import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Paperclip, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { PacienteRow } from "@/integrations/supabase/types";
import { unwrap } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { diasAte, errMsg, fmtDate, fmtMoney, FORMAS_PAGAMENTO, proximoVencimento, todayISO } from "@/lib/format";
import { abrirArquivo } from "@/lib/storage";
import { Card, Empty, Field, NativeSelect, Pill } from "@/components/kit";
import { RecebimentoModal, type RecebimentoDraft } from "@/components/financeiro/RecebimentoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const MODALIDADES: Record<string, string> = { sessao: "Por sessão", semanal: "Semanal", mensal: "Mensal", pacote: "Pacote de sessões" };
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function vencimentoInfo(data: string | null) {
  if (!data) return null;
  const d = diasAte(data);
  if (d < 0) return { label: `Vencido há ${-d} dia${d < -1 ? "s" : ""}`, cls: "bg-danger-soft text-destructive" };
  if (d === 0) return { label: "Vence hoje", cls: "bg-warning-soft text-warning" };
  if (d <= 3) return { label: `Vence em ${d} dia${d > 1 ? "s" : ""}`, cls: "bg-warning-soft text-warning" };
  return { label: `Vence em ${fmtDate(data)}`, cls: "bg-success-soft text-success" };
}

export function PacienteFinanceiro({ paciente }: { paciente: PacienteRow }) {
  const qc = useQueryClient();
  const me = useMe();
  const [draft, setDraft] = useState<RecebimentoDraft | null>(null);
  const plano = useQuery({
    queryKey: ["plano-pagamento", paciente.id],
    queryFn: () => unwrap(supabase.from("paciente_planos_pagamento").select("*").eq("paciente_id", paciente.id).maybeSingle()),
  });
  const recebimentos = useQuery({
    queryKey: ["paciente-recebimentos", paciente.id],
    queryFn: () => unwrap(supabase.from("fin_recebimentos").select("*").eq("paciente_id", paciente.id).order("data", { ascending: false })),
  });

  const [f, setF] = useState({ modalidade: "sessao", valor: "", dia_semana: "1", dia_mes: "10", sessoes_pacote: "10", proximo_vencimento: "", observacoes: "", ativo: true });
  useEffect(() => {
    const p = plano.data;
    if (p)
      setF({
        modalidade: p.modalidade,
        valor: p.valor != null ? String(p.valor).replace(".", ",") : "",
        dia_semana: String(p.dia_semana ?? 1),
        dia_mes: String(p.dia_mes ?? 10),
        sessoes_pacote: String(p.sessoes_pacote ?? 10),
        proximo_vencimento: p.proximo_vencimento ?? "",
        observacoes: p.observacoes ?? "",
        ativo: p.ativo,
      });
  }, [plano.data]);

  async function salvarPlano() {
    const diaSemana = f.modalidade === "semanal" ? Number(f.dia_semana) : null;
    const diaMes = f.modalidade === "mensal" ? Number(f.dia_mes) : null;
    const prox = f.proximo_vencimento || proximoVencimento(f.modalidade, todayISO(), diaSemana, diaMes);
    const { error } = await supabase.from("paciente_planos_pagamento").upsert(
      {
        paciente_id: paciente.id,
        modalidade: f.modalidade,
        valor: f.valor ? Number(f.valor.replace(/\./g, "").replace(",", ".")) : null,
        dia_semana: diaSemana,
        dia_mes: diaMes,
        sessoes_pacote: f.modalidade === "pacote" ? Number(f.sessoes_pacote) : null,
        proximo_vencimento: f.modalidade === "semanal" || f.modalidade === "mensal" ? prox : null,
        observacoes: f.observacoes || null,
        ativo: f.ativo,
        updated_by: me.userId,
      },
      { onConflict: "paciente_id" },
    );
    if (error) return void toast.error(errMsg(error));
    toast.success("Forma de pagamento salva");
    void qc.invalidateQueries({ queryKey: ["plano-pagamento", paciente.id] });
    void qc.invalidateQueries({ queryKey: ["planos-pagamento"] });
  }

  const venc = vencimentoInfo(plano.data?.proximo_vencimento ?? null);
  const total = (recebimentos.data ?? []).reduce((n, r) => n + Number(r.valor), 0);

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base">Forma de pagamento</h3>
          {venc && <Pill className={venc.cls}>{venc.label}</Pill>}
        </div>
        <div className="space-y-3">
          <Field label="Modalidade">
            <NativeSelect value={f.modalidade} onChange={(e) => setF({ ...f, modalidade: e.target.value, proximo_vencimento: "" })}>
              {Object.entries(MODALIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Valor (R$)"><Input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
          {f.modalidade === "semanal" && (
            <Field label="Dia do pagamento">
              <NativeSelect value={f.dia_semana} onChange={(e) => setF({ ...f, dia_semana: e.target.value, proximo_vencimento: "" })}>
                {DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </NativeSelect>
            </Field>
          )}
          {f.modalidade === "mensal" && (
            <Field label="Dia do mês">
              <NativeSelect value={f.dia_mes} onChange={(e) => setF({ ...f, dia_mes: e.target.value, proximo_vencimento: "" })}>
                {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
              </NativeSelect>
            </Field>
          )}
          {f.modalidade === "pacote" && (
            <Field label="Sessões no pacote"><Input type="number" min={1} value={f.sessoes_pacote} onChange={(e) => setF({ ...f, sessoes_pacote: e.target.value })} /></Field>
          )}
          {(f.modalidade === "semanal" || f.modalidade === "mensal") && (
            <Field label="Próximo vencimento"><Input type="date" value={f.proximo_vencimento} onChange={(e) => setF({ ...f, proximo_vencimento: e.target.value })} /></Field>
          )}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Ativo</label>
          <Button className="w-full" variant="outline" onClick={() => void salvarPlano()}>Salvar forma de pagamento</Button>
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base">Pagamentos</h3>
            {me.isFinanceiro && <p className="text-xs text-muted-foreground">Total recebido: {fmtMoney(total)}</p>}
          </div>
          <Button
            size="sm"
            onClick={() =>
              setDraft({
                paciente: { id: paciente.id, nome: paciente.nome },
                ...(plano.data?.valor ? { valor: Number(plano.data.valor) } : {}),
                ...(plano.data ? { descricao: MODALIDADES[plano.data.modalidade] ?? null } : {}),
              })
            }
          >
            <Plus /> Registrar pagamento
          </Button>
        </div>
        {(recebimentos.data ?? []).length === 0 ? (
          <Empty>{me.isFinanceiro ? "Nenhum pagamento registrado." : "Os pagamentos ficam visíveis só para o administrador e a contabilidade (você vê os que lançou nas últimas 24 h)."}</Empty>
        ) : (
          <ul className="divide-y text-sm">
            {(recebimentos.data ?? []).map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <span className="w-24 text-muted-foreground">{fmtDate(r.data)}</span>
                <span className="flex-1 truncate">{r.descricao ?? "Pagamento"} · {FORMAS_PAGAMENTO[r.forma] ?? r.forma}{r.parcelas > 1 ? ` ${r.parcelas}x` : ""}</span>
                {r.comprovante_path && (
                  <button onClick={() => void abrirArquivo(r.comprovante_path ?? "")} className="text-muted-foreground hover:text-primary" aria-label="Ver comprovante"><Paperclip className="h-4 w-4" /></button>
                )}
                <span className="font-semibold">{fmtMoney(Number(r.valor))}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <RecebimentoModal draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}
