import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BarChart3, CalendarClock, ClipboardCopy, Copy, MessageCircle, Paperclip, Pencil, Plus, Printer, Receipt, Trash2, Users, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { DespesaRow, RecebimentoRow } from "@/integrations/supabase/types";
import { unwrap, useProfissionais, useSettings } from "@/lib/queries";
import { useMe } from "@/lib/session";
import { addDaysISO, diasAte, errMsg, firstName, fmtDate, fmtMoney, FORMAS_PAGAMENTO, nomeDoMes, todayISO, waLink } from "@/lib/format";
import { abrirArquivo, enviarArquivo } from "@/lib/storage";
import { Card, Empty, Field, Modal, NativeSelect, PageHeader, Pill, Stat } from "@/components/kit";
import { RecebimentoModal, type RecebimentoDraft } from "@/components/financeiro/RecebimentoModal";
import { MODALIDADES, vencimentoInfo } from "@/components/financeiro/PacienteFinanceiro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_app/financeiro")({ component: Financeiro });

type Aba = "recebimentos" | "mensalidades" | "despesas" | "relatorio" | "pacientes";

function Financeiro() {
  const me = useMe();
  const [abaEscolhida, setAba] = useState<Aba>("recebimentos");
  // "/financeiro?aba=despesas" (link da Respira) já abre na aba pedida
  const abaPedida = useLocation({ select: (l) => (l.search as Record<string, unknown>)["aba"] });
  useEffect(() => {
    if (abaPedida === "recebimentos" || abaPedida === "mensalidades" || abaPedida === "despesas" || abaPedida === "relatorio" || abaPedida === "pacientes") setAba(abaPedida);
  }, [abaPedida]);
  const abas: [Aba, string, typeof Receipt][] = me.isFinanceiro
    ? [["recebimentos", "Recebimentos", Receipt], ["mensalidades", "Mensalidades", CalendarClock], ["despesas", "Despesas", Wallet], ["relatorio", "Relatório", BarChart3], ["pacientes", "Pacientes", Users]]
    : [["recebimentos", "Recebimentos", Receipt]];
  // quem não é do financeiro só tem Recebimentos (mesmo vindo de "/financeiro?aba=despesas")
  const aba: Aba = abas.some(([k]) => k === abaEscolhida) ? abaEscolhida : "recebimentos";

  return (
    <div>
      <PageHeader
        title="Financeiro"
        subtitle={me.isFinanceiro ? "Recebimentos com comprovante, mensalidades, despesas e o relatório da clínica." : "Registre os pagamentos recebidos. Você vê o que lançou nas últimas 24 horas."}
      />
      {abas.length > 1 && (
        <div className="mb-5 flex w-full gap-1 overflow-x-auto rounded-xl bg-rm-blue-soft/50 p-1 sm:w-fit print:hidden">
          {abas.map(([k, label, Icon]) => (
            <button
              key={k}
              onClick={() => setAba(k)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${aba === k ? "bg-white text-rm-blue-deep shadow-sm" : "text-rm-gray hover:text-rm-ink"}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      )}
      {aba === "recebimentos" && <Recebimentos />}
      {aba === "mensalidades" && me.isFinanceiro && <Mensalidades />}
      {aba === "despesas" && me.isFinanceiro && <Despesas />}
      {aba === "relatorio" && me.isFinanceiro && <Relatorio />}
      {aba === "pacientes" && me.isFinanceiro && <PacientesContabil />}
    </div>
  );
}

const mesAtual = () => todayISO().slice(0, 7);
function fimDoMes(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2000, m ?? 1, 0)).toISOString().slice(0, 10);
}

function Recebimentos() {
  const me = useMe();
  const qc = useQueryClient();
  const { data: profs = [] } = useProfissionais(false);
  const [mes, setMes] = useState(mesAtual());
  const [busca, setBusca] = useState("");
  const [draft, setDraft] = useState<RecebimentoDraft | null>(null);

  const q = useQuery({
    queryKey: ["recebimentos", me.isFinanceiro ? mes : "recentes"],
    queryFn: async () => {
      let qq = supabase.from("fin_recebimentos").select("*, pacientes(id, nome, cpf, endereco, telefone_e164)").order("data", { ascending: false }).order("created_at", { ascending: false });
      if (me.isFinanceiro) qq = qq.gte("data", `${mes}-01`).lte("data", fimDoMes(mes));
      return comPacientes(await unwrap(qq), me.soContabil);
    },
  });

  const lista = (q.data ?? []).filter((r) => !busca.trim() || (r.pacientes?.nome ?? "").toLowerCase().includes(busca.toLowerCase()));
  const total = lista.reduce((n, r) => n + Number(r.valor), 0);
  const semNF = lista.filter((r) => !r.nota_fiscal_emitida).length;

  async function toggleNF(r: RecebimentoRow) {
    const { error } = await supabase.from("fin_recebimentos").update({ nota_fiscal_emitida: !r.nota_fiscal_emitida }).eq("id", r.id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["recebimentos"] });
  }

  async function excluir(r: RecebimentoRow) {
    if (!confirm("Excluir este recebimento?")) return;
    const { error } = await supabase.from("fin_recebimentos").delete().eq("id", r.id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["recebimentos"] });
  }

  function copiarDadosNF(r: (typeof lista)[number]) {
    const p = r.pacientes;
    const txt = [`Nome: ${p?.nome ?? ""}`, `CPF: ${p?.cpf ?? ""}`, `Endereço: ${p?.endereco ?? ""}`, `Valor: ${fmtMoney(Number(r.valor))}`, `Serviço: ${r.descricao ?? "Fisioterapia"}`].join("\n");
    void navigator.clipboard.writeText(txt);
    toast.success("Dados para a nota fiscal copiados");
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        {!me.soContabil && <Button onClick={() => setDraft({})}><Plus /> Registrar pagamento</Button>}
        {me.isFinanceiro && (
          <>
            <Input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-44" />
            <Input placeholder="Buscar paciente" value={busca} onChange={(e) => setBusca(e.target.value)} className="w-56" />
          </>
        )}
      </div>

      {me.isFinanceiro && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Stat label={`Recebido em ${nomeDoMes(mes)}`} value={fmtMoney(total)} />
          <Stat label="Lançamentos" value={lista.length} />
          <Stat label="Sem nota fiscal" value={semNF} hint="marque quando emitir" />
        </div>
      )}

      {lista.length === 0 ? (
        <Empty>Nenhum recebimento {me.isFinanceiro ? "neste mês" : "nas últimas 24 horas"}.</Empty>
      ) : (
        <div className="overflow-x-auto card-elegant">
          <table className="w-full text-sm">
            <thead className="bg-rm-blue-soft/50 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Data</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="hidden px-3 py-2 md:table-cell">Descrição</th>
                <th className="px-3 py-2">Forma</th>
                <th className="px-3 py-2 text-right">Valor</th>
                <th className="px-3 py-2">NF</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.map((r) => (
                <tr key={r.id} className="hover:bg-muted/40">
                  <td className="whitespace-nowrap px-3 py-2">{fmtDate(r.data)}</td>
                  <td className="px-3 py-2">
                    {r.pacientes ? me.soContabil ? r.pacientes.nome : <Link to="/pacientes/$id" params={{ id: r.pacientes.id }} className="hover:text-primary">{r.pacientes.nome}</Link> : "—"}
                    <div className="text-xs text-muted-foreground">{profs.find((p) => p.id === r.profissional_id)?.nome ?? ""}</div>
                  </td>
                  <td className="hidden max-w-xs truncate px-3 py-2 md:table-cell">{r.descricao ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{FORMAS_PAGAMENTO[r.forma] ?? r.forma}{r.parcelas > 1 ? ` ${r.parcelas}x` : ""}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{fmtMoney(Number(r.valor))}</td>
                  <td className="px-3 py-2">
                    {me.isFinanceiro ? (
                      <button onClick={() => void toggleNF(r)}>
                        <Pill className={r.nota_fiscal_emitida ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}>{r.nota_fiscal_emitida ? "Emitida" : "Pendente"}</Pill>
                      </button>
                    ) : (
                      <Pill className="bg-muted text-muted-foreground">{r.nota_fiscal_emitida ? "Emitida" : "—"}</Pill>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {r.comprovante_path && <Button size="icon" variant="ghost" onClick={() => void abrirArquivo(r.comprovante_path ?? "")} aria-label="Comprovante"><Paperclip /></Button>}
                    {me.isFinanceiro && (
                      <>
                        <Button size="icon" variant="ghost" onClick={() => copiarDadosNF(r)} aria-label="Copiar dados para nota fiscal" title="Copiar dados para nota fiscal"><ClipboardCopy /></Button>
                        <Button size="icon" variant="ghost" onClick={() => setDraft({ ...r, paciente: r.pacientes ? { id: r.pacientes.id, nome: r.pacientes.nome } : null })} aria-label="Editar"><Pencil /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void excluir(r)} aria-label="Excluir"><Trash2 /></Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <RecebimentoModal draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}

function Mensalidades() {
  const me = useMe();
  const { data: settings } = useSettings();
  const [draft, setDraft] = useState<RecebimentoDraft | null>(null);
  const q = useQuery({
    queryKey: ["planos-pagamento"],
    queryFn: async () =>
      comPacientes(
        await unwrap(supabase.from("paciente_planos_pagamento").select("*, pacientes(id, nome, telefone_e164)").eq("ativo", true).order("proximo_vencimento", { ascending: true, nullsFirst: false })),
        me.soContabil,
      ),
  });
  const lista = q.data ?? [];
  const vencidos = lista.filter((p) => p.proximo_vencimento && diasAte(p.proximo_vencimento) < 0);
  const semana = lista.filter((p) => p.proximo_vencimento && diasAte(p.proximo_vencimento) >= 0 && diasAte(p.proximo_vencimento) <= 7);
  const previsto = lista.filter((p) => p.modalidade === "mensal").reduce((n, p) => n + Number(p.valor ?? 0), 0);

  return (
    <div>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Vencidos" value={vencidos.length} hint="cobrar" />
        <Stat label="Vencem em 7 dias" value={semana.length} />
        <Stat label="Mensalidades previstas" value={fmtMoney(previsto)} hint="soma dos planos mensais" />
      </div>
      {lista.length === 0 ? (
        <Empty>Nenhum paciente com forma de pagamento cadastrada. Cadastre na aba Financeiro da ficha do paciente.</Empty>
      ) : (
        <Card className="p-0">
          <ul className="divide-y">
            {lista.map((p) => {
              const v = vencimentoInfo(p.proximo_vencimento);
              const cobranca = p.pacientes?.telefone_e164
                ? waLink(
                    p.pacientes.telefone_e164,
                    `Olá ${firstName(p.pacientes.nome)}! Tudo bem? Passando para lembrar do pagamento ${p.modalidade === "mensal" ? "da mensalidade" : "do seu plano"} na ${settings?.nome ?? "clínica"}${p.valor ? ` (${fmtMoney(Number(p.valor))})` : ""}${p.proximo_vencimento ? `, com vencimento em ${fmtDate(p.proximo_vencimento)}` : ""}. Qualquer dúvida, estamos à disposição! 💙`,
                  )
                : null;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-48 flex-1">
                    {p.pacientes ? me.soContabil ? <span className="font-medium">{p.pacientes.nome}</span> : <Link to="/pacientes/$id" params={{ id: p.pacientes.id }} className="font-medium hover:text-primary">{p.pacientes.nome}</Link> : "—"}
                    <div className="text-xs text-muted-foreground">{MODALIDADES[p.modalidade] ?? p.modalidade}{p.valor ? ` · ${fmtMoney(Number(p.valor))}` : ""}</div>
                  </div>
                  {v && <Pill className={v.cls}>{v.label}</Pill>}
                  {cobranca && (
                    <a href={cobranca} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md bg-[#25D366] px-2.5 text-xs font-medium text-white">
                      <MessageCircle className="h-3.5 w-3.5" /> Cobrar
                    </a>
                  )}
                  <Button size="sm" variant="outline" onClick={() => p.pacientes && setDraft({ paciente: { id: p.pacientes.id, nome: p.pacientes.nome }, ...(p.valor ? { valor: Number(p.valor) } : {}), descricao: MODALIDADES[p.modalidade] ?? null })}>
                    Registrar pagamento
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <RecebimentoModal draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}

const CATEGORIAS_DESPESA = ["Aluguel", "Água/Luz/Internet", "Salários e pró-labore", "Equipamentos", "Material de consumo", "Marketing", "Impostos", "Manutenção", "Cursos", "Outros"];

function Despesas() {
  const qc = useQueryClient();
  const me = useMe();
  // "/financeiro?aba=despesas&mes=2026-11" (link da Respira, ex.: "despesas de novembro") já abre no mês pedido
  const mesPedido = useLocation({ select: (l) => { const v = String((l.search as Record<string, unknown>)["mes"] ?? ""); return /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null; } });
  const [mes, setMes] = useState(() => mesPedido ?? mesAtual());
  useEffect(() => { if (mesPedido) setMes(mesPedido); }, [mesPedido]);
  const [edit, setEdit] = useState<(Partial<DespesaRow> & { valorTxt?: string; arquivo?: File | null }) | null>(null);

  const q = useQuery({
    queryKey: ["despesas", mes],
    queryFn: () => unwrap(supabase.from("fin_despesas").select("*").or(`and(vencimento.gte.${mes}-01,vencimento.lte.${fimDoMes(mes)}),pago.eq.false`).order("vencimento")),
  });
  const lista = q.data ?? [];

  async function salvar() {
    if (!edit) return;
    const valor = Number((edit.valorTxt ?? "").replace(/\./g, "").replace(",", "."));
    if (!edit.descricao?.trim()) return void toast.error("Descreva a despesa");
    if (!Number.isFinite(valor) || valor <= 0) return void toast.error("Informe o valor");
    if (!edit.vencimento) return void toast.error("Informe o vencimento");
    try {
      const anexo = edit.arquivo ? await enviarArquivo("financeiro/despesas", edit.arquivo) : null;
      const row = {
        descricao: edit.descricao.trim(),
        fornecedor: edit.fornecedor || null,
        categoria: edit.categoria || "Outros",
        valor,
        vencimento: edit.vencimento,
        pago: edit.pago ?? false,
        pago_em: edit.pago ? (edit.pago_em || todayISO()) : null,
        observacoes: edit.observacoes || null,
        ...(anexo ? { anexo_path: anexo.path, anexo_nome: anexo.nome } : {}),
      };
      const { error } = edit.id ? await supabase.from("fin_despesas").update(row).eq("id", edit.id) : await supabase.from("fin_despesas").insert({ ...row, created_by: me.userId });
      if (error) throw error;
      toast.success("Despesa salva");
      void qc.invalidateQueries({ queryKey: ["despesas"] });
      setEdit(null);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function marcarPaga(d: DespesaRow) {
    const { error } = await supabase.from("fin_despesas").update({ pago: !d.pago, pago_em: d.pago ? null : todayISO() }).eq("id", d.id);
    if (error) return void toast.error(errMsg(error));
    void qc.invalidateQueries({ queryKey: ["despesas"] });
  }

  async function excluir(d: DespesaRow) {
    if (!confirm("Excluir esta despesa?")) return;
    // antes o erro era ignorado: se o banco recusasse, a despesa continuava na lista sem nenhum aviso
    const { error } = await supabase.from("fin_despesas").delete().eq("id", d.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Despesa excluída");
    void qc.invalidateQueries({ queryKey: ["despesas"] });
  }

  const aPagar = lista.filter((d) => !d.pago).reduce((n, d) => n + Number(d.valor), 0);
  const pagas = lista.filter((d) => d.pago && d.pago_em?.startsWith(mes)).reduce((n, d) => n + Number(d.valor), 0);
  // resumo de urgência no cartão "A pagar": quantas estão atrasadas e quantas vencem em até 3 dias
  const atrasadas = lista.filter((d) => !d.pago && diasAte(d.vencimento) < 0).length;
  const vencendo = lista.filter((d) => !d.pago && diasAte(d.vencimento) >= 0 && diasAte(d.vencimento) <= 3).length;
  const urgencia = [
    atrasadas ? `${atrasadas} atrasada${atrasadas > 1 ? "s" : ""}` : "",
    vencendo ? `${vencendo} vence${vencendo > 1 ? "m" : ""} em até 3 dias` : "",
  ].filter(Boolean).join(" · ") || undefined;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={() => setEdit({ vencimento: todayISO(), categoria: "Outros", pago: false, valorTxt: "" })}><Plus /> Nova despesa</Button>
        <Input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-44" />
      </div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Stat label="A pagar (inclui atrasadas)" value={fmtMoney(aPagar)} hint={urgencia} />
        <Stat label={`Pago em ${nomeDoMes(mes)}`} value={fmtMoney(pagas)} />
      </div>
      {lista.length === 0 ? (
        <Empty>Nenhuma despesa neste mês.</Empty>
      ) : (
        <Card className="p-0">
          <ul className="divide-y">
            {lista.map((d) => {
              const dias = diasAte(d.vencimento);
              const st = d.pago
                ? { label: `Pago ${fmtDate(d.pago_em)}`, cls: "bg-success-soft text-success" }
                : dias < 0
                  ? { label: `Atrasada ${-dias}d`, cls: "bg-danger-soft text-destructive" }
                  : dias <= 3
                    ? { label: dias === 0 ? "Vence hoje" : `Vence em ${dias}d`, cls: "bg-warning-soft text-warning" }
                    : { label: `Vence ${fmtDate(d.vencimento)}`, cls: "bg-muted text-muted-foreground" };
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-48 flex-1">
                    <div className="font-medium">{d.descricao}</div>
                    <div className="text-xs text-muted-foreground">{d.categoria}{d.fornecedor ? ` · ${d.fornecedor}` : ""}</div>
                  </div>
                  <button onClick={() => void marcarPaga(d)} title="Marcar como paga / a pagar"><Pill className={st.cls}>{st.label}</Pill></button>
                  <span className="w-28 text-right font-semibold">{fmtMoney(Number(d.valor))}</span>
                  {d.anexo_path && <Button size="icon" variant="ghost" onClick={() => void abrirArquivo(d.anexo_path ?? "")} aria-label="Anexo"><Paperclip /></Button>}
                  <Button size="icon" variant="ghost" onClick={() => setEdit({ ...d, valorTxt: String(d.valor).replace(".", ",") })} aria-label="Editar"><Pencil /></Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => void excluir(d)} aria-label="Excluir"><Trash2 /></Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? "Editar despesa" : "Nova despesa"}>
        {edit && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Descrição" className="sm:col-span-2"><Input value={edit.descricao ?? ""} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} /></Field>
            <Field label="Categoria">
              <NativeSelect value={edit.categoria ?? "Outros"} onChange={(e) => setEdit({ ...edit, categoria: e.target.value })}>
                {CATEGORIAS_DESPESA.map((c) => <option key={c}>{c}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Fornecedor"><Input value={edit.fornecedor ?? ""} onChange={(e) => setEdit({ ...edit, fornecedor: e.target.value })} /></Field>
            <Field label="Valor (R$)"><Input inputMode="decimal" value={edit.valorTxt ?? ""} onChange={(e) => setEdit({ ...edit, valorTxt: e.target.value })} /></Field>
            <Field label="Vencimento"><Input type="date" value={edit.vencimento ?? ""} onChange={(e) => setEdit({ ...edit, vencimento: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.pago ?? false} onChange={(e) => setEdit({ ...edit, pago: e.target.checked })} /> Já está paga</label>
            {edit.pago && <Field label="Pago em"><Input type="date" value={edit.pago_em ?? todayISO()} onChange={(e) => setEdit({ ...edit, pago_em: e.target.value })} /></Field>}
            <Field label="Observações" className="sm:col-span-2"><Textarea rows={2} value={edit.observacoes ?? ""} onChange={(e) => setEdit({ ...edit, observacoes: e.target.value })} /></Field>
            <Field label="Boleto / nota (opcional)" className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
                <Paperclip className="h-4 w-4" /> {edit.arquivo?.name ?? edit.anexo_nome ?? "Anexar arquivo"}
                <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => setEdit({ ...edit, arquivo: e.target.files?.[0] ?? null })} />
              </label>
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={() => void salvar()}>Salvar</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Relatorio() {
  const { data: profs = [] } = useProfissionais(false);
  const hoje = todayISO();
  const [modo, setModo] = useState<"mes" | "ano" | "intervalo">("mes");
  const [mes, setMes] = useState(mesAtual());
  const [ano, setAno] = useState(hoje.slice(0, 4));
  const [de, setDe] = useState(addDaysISO(hoje, -30));
  const [ate, setAte] = useState(hoje);

  const [ini, fim] = modo === "mes" ? [`${mes}-01`, fimDoMes(mes)] : modo === "ano" ? [`${ano}-01-01`, `${ano}-12-31`] : [de, ate];
  const titulo = modo === "mes" ? nomeDoMes(mes) : modo === "ano" ? `ano de ${ano}` : `${fmtDate(de)} a ${fmtDate(ate)}`;

  const rec = useQuery({
    queryKey: ["rel-rec", ini, fim],
    queryFn: () => unwrap(supabase.from("fin_recebimentos").select("data, valor, forma, profissional_id").gte("data", ini).lte("data", fim)),
  });
  const desp = useQuery({
    queryKey: ["rel-desp", ini, fim],
    queryFn: () => unwrap(supabase.from("fin_despesas").select("valor, categoria, pago_em").eq("pago", true).gte("pago_em", ini).lte("pago_em", fim)),
  });

  const r = useMemo(() => {
    const recs = rec.data ?? [];
    const ds = desp.data ?? [];
    const entradas = recs.reduce((n, x) => n + Number(x.valor), 0);
    const saidas = ds.reduce((n, x) => n + Number(x.valor), 0);
    const agrupa = <T,>(arr: T[], k: (x: T) => string, v: (x: T) => number) => {
      const m = new Map<string, number>();
      for (const x of arr) m.set(k(x), (m.get(k(x)) ?? 0) + v(x));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const porMes = new Map<string, { e: number; s: number }>();
    for (const x of recs) { const k = x.data.slice(0, 7); const o = porMes.get(k) ?? { e: 0, s: 0 }; o.e += Number(x.valor); porMes.set(k, o); }
    for (const x of ds) { const k = (x.pago_em ?? "").slice(0, 7); const o = porMes.get(k) ?? { e: 0, s: 0 }; o.s += Number(x.valor); porMes.set(k, o); }
    return {
      entradas,
      saidas,
      saldo: entradas - saidas,
      porForma: agrupa(recs, (x) => FORMAS_PAGAMENTO[x.forma] ?? x.forma, (x) => Number(x.valor)),
      porProf: agrupa(recs, (x) => profs.find((p) => p.id === x.profissional_id)?.nome ?? "Não informado", (x) => Number(x.valor)),
      porCategoria: agrupa(ds, (x) => x.categoria, (x) => Number(x.valor)),
      porMes: [...porMes.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    };
  }, [rec.data, desp.data, profs]);

  const maxMes = Math.max(1, ...r.porMes.map(([, v]) => Math.max(v.e, v.s)));

  const Barras = ({ titulo: t, itens, cor }: { titulo: string; itens: [string, number][]; cor: string }) => {
    const max = Math.max(1, ...itens.map(([, v]) => v));
    return (
      <Card>
        <h3 className="mb-3 text-base">{t}</h3>
        {itens.length === 0 ? <p className="text-sm text-muted-foreground">Sem dados.</p> : (
          <ul className="space-y-2">
            {itens.map(([k, v]) => (
              <li key={k}>
                <div className="flex justify-between text-sm"><span>{k}</span><span className="font-semibold">{fmtMoney(v)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full" style={{ width: `${(v / max) * 100}%`, background: cor }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 print:hidden">
        <NativeSelect value={modo} onChange={(e) => setModo(e.target.value as typeof modo)} className="w-40">
          <option value="mes">Mês</option><option value="ano">Ano</option><option value="intervalo">Período</option>
        </NativeSelect>
        {modo === "mes" && <Input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-44" />}
        {modo === "ano" && <Input type="number" value={ano} onChange={(e) => setAno(e.target.value)} className="w-28" />}
        {modo === "intervalo" && (
          <>
            <Input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="w-40" />
            <Input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="w-40" />
          </>
        )}
        <Button variant="outline" onClick={() => window.print()}><Printer /> Imprimir</Button>
      </div>

      <h2 className="text-xl">Relatório financeiro — {titulo}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Entradas" value={fmtMoney(r.entradas)} />
        <Stat label="Saídas (despesas pagas)" value={fmtMoney(r.saidas)} />
        <Stat label="Saldo" value={<span className={r.saldo < 0 ? "text-destructive" : "text-rm-green-deep"}>{fmtMoney(r.saldo)}</span>} />
      </div>

      {r.porMes.length > 1 && (
        <Card>
          <h3 className="mb-3 text-base">Mês a mês</h3>
          <div className="flex h-48 items-end gap-3 overflow-x-auto">
            {r.porMes.map(([k, v]) => (
              <div key={k} className="flex min-w-14 flex-col items-center gap-1">
                <div className="flex h-40 items-end gap-1">
                  <div className="w-4 rounded-t bg-rm-blue" style={{ height: `${(v.e / maxMes) * 100}%` }} title={`Entradas ${fmtMoney(v.e)}`} />
                  <div className="w-4 rounded-t bg-rm-green" style={{ height: `${(v.s / maxMes) * 100}%` }} title={`Saídas ${fmtMoney(v.s)}`} />
                </div>
                <span className="text-[11px] text-muted-foreground">{k.slice(5)}/{k.slice(2, 4)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rm-blue" /> Entradas</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rm-green" /> Saídas</span>
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Barras titulo="Por profissional" itens={r.porProf} cor="#0784CC" />
        <Barras titulo="Por forma de pagamento" itens={r.porForma} cor="#3BA3DB" />
        <Barras titulo="Despesas por categoria" itens={r.porCategoria} cor="#8DBA1E" />
      </div>
    </div>
  );
}

type PacienteBasico = { id: string; nome: string; cpf: string | null; email: string | null; endereco: string | null; telefone_e164: string | null };

/** Contabilidade não lê a tabela de pacientes: completa nome/CPF/e-mail/endereço pela função restrita. */
async function comPacientes<T extends { paciente_id: string | null }>(rows: T[], soContabil: boolean): Promise<T[]> {
  if (!soContabil) return rows;
  const { data, error } = await supabase.rpc("pacientes_contabilidade", {});
  if (error) throw error;
  const m = new Map((data ?? []).map((p) => [p.id, { ...p, telefone_e164: null } as PacienteBasico]));
  return rows.map((r) => ({ ...r, pacientes: r.paciente_id ? (m.get(r.paciente_id) ?? null) : null }));
}

function PacientesContabil() {
  const [busca, setBusca] = useState("");
  const q = useQuery({ queryKey: ["pacientes-contabil"], queryFn: async () => unwrap(supabase.rpc("pacientes_contabilidade", {})) });
  const t = busca.trim().toLowerCase();
  const dig = t.replace(/\D/g, "");
  const lista = (q.data ?? []).filter((p) => !t || p.nome.toLowerCase().includes(t) || (dig && (p.cpf ?? "").replace(/\D/g, "").includes(dig)));
  function copiar(p: (typeof lista)[number]) {
    void navigator.clipboard.writeText([`Nome: ${p.nome}`, `CPF: ${p.cpf ?? ""}`, `E-mail: ${p.email ?? ""}`, `Endereço: ${p.endereco ?? ""}`].join("\n"));
    toast.success("Dados copiados");
  }
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input placeholder="Buscar por nome ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} className="w-64" />
        <span className="text-xs text-muted-foreground">Somente dados cadastrais para emissão de nota fiscal: nome, CPF, e-mail e endereço.</span>
      </div>
      {lista.length === 0 ? (
        <Empty>Nenhum paciente encontrado.</Empty>
      ) : (
        <div className="overflow-x-auto card-elegant">
          <table className="w-full text-sm">
            <thead className="bg-rm-blue-soft/50 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Nome</th>
                <th className="px-3 py-2">CPF</th>
                <th className="hidden px-3 py-2 md:table-cell">E-mail</th>
                <th className="hidden px-3 py-2 lg:table-cell">Endereço</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2 font-medium">{p.nome}</td>
                  <td className="px-3 py-2">{p.cpf || "—"}</td>
                  <td className="hidden px-3 py-2 md:table-cell">{p.email || "—"}</td>
                  <td className="hidden px-3 py-2 lg:table-cell">{p.endereco || "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <Button size="sm" variant="ghost" onClick={() => copiar(p)}><Copy /> Copiar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
