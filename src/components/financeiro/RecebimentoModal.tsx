import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Paperclip } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { RecebimentoRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { errMsg, fmtDate, fmtTime, FORMAS_PAGAMENTO, proximoVencimento, todayISO } from "@/lib/format";
import { enviarArquivo } from "@/lib/storage";
import { Field, Modal, NativeSelect } from "@/components/kit";
import { PacientePicker } from "@/components/PacientePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type RecebimentoDraft = Partial<RecebimentoRow> & { paciente?: { id: string; nome: string } | null };

export function RecebimentoModal({ draft, onClose }: { draft: RecebimentoDraft | null; onClose: () => void }) {
  const qc = useQueryClient();
  const me = useMe();
  const { data: profs = [] } = useProfissionais();
  const [d, setD] = useState<RecebimentoDraft>({});
  const [valorTxt, setValorTxt] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setD({ data: todayISO(), forma: "pix", parcelas: 1, profissional_id: me.profissional?.id ?? null, ...draft });
    setValorTxt(draft.valor != null ? String(draft.valor).replace(".", ",") : "");
    setArquivo(null);
  }, [draft, me.profissional?.id]);

  const pacienteId = d.paciente?.id ?? d.paciente_id ?? null;
  const atendimentos = useQuery({
    queryKey: ["receb-atend", pacienteId],
    enabled: Boolean(pacienteId),
    queryFn: () =>
      unwrap(supabase.from("agendamentos").select("id, inicio, status, servicos(nome, valor)").eq("paciente_id", pacienteId ?? "").neq("status", "cancelado").order("inicio", { ascending: false }).limit(30)),
  });

  async function salvar() {
    const valor = Number(valorTxt.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) return void toast.error("Informe o valor");
    if (!d.forma) return void toast.error("Escolha a forma de pagamento");
    setBusy(true);
    try {
      let comprovante: { path: string; nome: string } | null = null;
      if (arquivo) comprovante = await enviarArquivo("financeiro/recebimentos", arquivo);
      const row = {
        data: d.data ?? todayISO(),
        paciente_id: pacienteId,
        profissional_id: d.profissional_id || null,
        agendamento_id: d.agendamento_id || null,
        descricao: d.descricao || null,
        valor,
        forma: d.forma,
        parcelas: d.forma === "credito" ? (d.parcelas ?? 1) : 1,
        observacoes: d.observacoes || null,
        nota_fiscal_emitida: d.nota_fiscal_emitida ?? false,
        ...(comprovante ? { comprovante_path: comprovante.path, comprovante_nome: comprovante.nome } : {}),
      };
      const { error } = d.id
        ? await supabase.from("fin_recebimentos").update(row).eq("id", d.id)
        : await supabase.from("fin_recebimentos").insert({ ...row, created_by: me.userId });
      if (error) throw error;

      // Avança o vencimento do plano do paciente (semanal/mensal).
      if (!d.id && pacienteId) {
        const { data: plano } = await supabase.from("paciente_planos_pagamento").select("*").eq("paciente_id", pacienteId).maybeSingle();
        if (plano?.ativo && (plano.modalidade === "semanal" || plano.modalidade === "mensal")) {
          const base = plano.proximo_vencimento && plano.proximo_vencimento > row.data ? plano.proximo_vencimento : row.data;
          const prox = proximoVencimento(plano.modalidade, base, plano.dia_semana, plano.dia_mes);
          if (prox) await supabase.from("paciente_planos_pagamento").update({ proximo_vencimento: prox }).eq("id", plano.id);
        }
      }
      toast.success("Pagamento registrado");
      for (const k of ["recebimentos", "plano-pagamento", "planos-pagamento", "paciente-recebimentos"]) void qc.invalidateQueries({ queryKey: [k] });
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={draft !== null} onClose={onClose} title={d.id ? "Editar recebimento" : "Registrar pagamento"} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paciente" className="sm:col-span-2">
          <PacientePicker value={d.paciente ?? null} onChange={(p) => setD({ ...d, paciente: p, paciente_id: p?.id ?? null, agendamento_id: null })} />
        </Field>
        <Field label="Data"><Input type="date" value={d.data ?? ""} onChange={(e) => setD({ ...d, data: e.target.value })} /></Field>
        <Field label="Valor (R$)"><Input inputMode="decimal" placeholder="0,00" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} /></Field>
        <Field label="Forma de pagamento">
          <NativeSelect value={d.forma ?? "pix"} onChange={(e) => setD({ ...d, forma: e.target.value })}>
            {Object.entries(FORMAS_PAGAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
        {d.forma === "credito" ? (
          <Field label="Parcelas">
            <NativeSelect value={d.parcelas ?? 1} onChange={(e) => setD({ ...d, parcelas: Number(e.target.value) })}>
              {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}x</option>)}
            </NativeSelect>
          </Field>
        ) : (
          <div />
        )}
        <Field label="Profissional">
          <NativeSelect value={d.profissional_id ?? ""} onChange={(e) => setD({ ...d, profissional_id: e.target.value || null })}>
            <option value="">—</option>
            {profs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Atendimento referente">
          <NativeSelect
            value={d.agendamento_id ?? ""}
            onChange={(e) => {
              const a = (atendimentos.data ?? []).find((x) => x.id === e.target.value);
              setD({ ...d, agendamento_id: e.target.value || null, descricao: d.descricao || (a?.servicos?.nome ?? null) });
              if (!valorTxt && a?.servicos?.valor) setValorTxt(String(a.servicos.valor).replace(".", ","));
            }}
            disabled={!pacienteId}
          >
            <option value="">—</option>
            {(atendimentos.data ?? []).map((a) => (
              <option key={a.id} value={a.id}>{fmtDate(a.inicio)} {fmtTime(a.inicio)} · {a.servicos?.nome ?? "Atendimento"}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Descrição" className="sm:col-span-2"><Input placeholder="Ex.: Mensalidade Pilates dezembro, pacote 10 sessões…" value={d.descricao ?? ""} onChange={(e) => setD({ ...d, descricao: e.target.value })} /></Field>
        <Field label="Observações" className="sm:col-span-2"><Textarea rows={2} value={d.observacoes ?? ""} onChange={(e) => setD({ ...d, observacoes: e.target.value })} /></Field>
        <Field label="Comprovante (foto ou PDF)" className="sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" /> {arquivo ? arquivo.name : d.comprovante_nome ? `Atual: ${d.comprovante_nome} (trocar)` : "Anexar comprovante"}
            <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        {me.isFinanceiro && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={d.nota_fiscal_emitida ?? false} onChange={(e) => setD({ ...d, nota_fiscal_emitida: e.target.checked })} /> Nota fiscal emitida
          </label>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button disabled={busy} onClick={() => void salvar()}>{busy ? "Salvando…" : "Salvar"}</Button>
      </div>
    </Modal>
  );
}
