import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Printer } from "lucide-react";
import { Card, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { PacienteRow } from "@/integrations/supabase/types";
import { camposComprovante, declaracaoRecebimento, htmlComprovante, mensagemComprovante, tituloRecibo, valorDoServico } from "@/lib/comprovante-servico";
import { fmtDateTime, todayISO, waLink } from "@/lib/format";
import { imprimir, localEData } from "@/lib/print";
import { unwrap, useSettings } from "@/lib/queries";

type PacienteComprovante = Pick<PacienteRow, "id" | "nome" | "cpf" | "telefone" | "telefone_e164" | "consentimento_whatsapp_at">;

export function ComprovanteServico({ paciente }: { paciente: PacienteComprovante }) {
  const { data: clinica } = useSettings();
  const [id, setId] = useState("");
  const [servico, setServico] = useState("");
  const [data, setData] = useState(todayISO);
  const [dataPagamento, setDataPagamento] = useState(todayISO);
  const [confirmado, confirmar] = useState(false);
  const [valor, setValor] = useState("");
  const [cpf, incluirCpf] = useState(false);
  const realizados = useQuery({
    queryKey: ["atendimentos-comprovante", paciente.id],
    queryFn: () => unwrap(supabase.from("agendamentos").select("id, inicio, servicos(nome, valor)")
      .eq("paciente_id", paciente.id).eq("status", "compareceu").order("inicio", { ascending: false }).limit(50)),
  });
  const nomeClinica = clinica?.nome ?? "Respirando Movimento";
  const valorNumerico = valorDoServico(valor);
  const hoje = todayISO();
  const dadosValidos = !!servico.trim() && !!data && data <= hoje
    && !!dataPagamento && dataPagamento <= hoje && valorNumerico !== null && valorNumerico > 0;
  const pronto = dadosValidos && confirmado;
  const dados = {
    paciente: paciente.nome, ...(cpf && paciente.cpf ? { cpf: paciente.cpf } : {}),
    servico: servico.trim(), data, dataPagamento, valor: valorNumerico ?? 0,
  };
  const whatsapp = paciente.consentimento_whatsapp_at && pronto
    ? waLink(paciente.telefone_e164 ?? paciente.telefone, mensagemComprovante(nomeClinica, dados)) : null;

  function escolherAtendimento(novoId: string) {
    setId(novoId);
    confirmar(false);
    const atendimento = realizados.data?.find((item) => item.id === novoId);
    setServico(atendimento?.servicos?.nome ?? "");
    setData(atendimento ? todayISO(new Date(atendimento.inicio)) : todayISO());
    setValor(atendimento?.servicos?.valor != null ? String(atendimento.servicos.valor).replace(".", ",") : "");
  }

  function imprimirComprovante() {
    if (!pronto) return;
    imprimir({
      titulo: tituloRecibo, corpoHtml: htmlComprovante(dados),
      timbre: { clinica: nomeClinica, subtitulo: clinica?.subtitulo ?? null, endereco: clinica?.endereco ?? null, telefone: clinica?.telefone ?? null },
      local: localEData(undefined, todayISO()),
    });
  }

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <Card className="space-y-4">
        <h2 className="font-semibold">Dados do recibo</h2>
        <p className="text-sm text-muted-foreground">Paciente: <strong>{paciente.nome}</strong></p>
        <Field label="Atendimento realizado">
          <NativeSelect value={id} onChange={(e) => escolherAtendimento(e.target.value)}>
            <option value="">Preencher manualmente</option>
            {(realizados.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>{fmtDateTime(item.inicio)} · {item.servicos?.nome ?? "Atendimento"}</option>
            ))}
          </NativeSelect>
        </Field>
        {realizados.isPending && <p role="status" className="text-sm text-muted-foreground">Consultando atendimentos…</p>}
        {realizados.isError && (
          <div className="flex flex-wrap items-center gap-2 text-sm" role="alert">
            Não foi possível consultar os atendimentos.
            <Button type="button" variant="outline" size="sm" onClick={() => void realizados.refetch()}>Tentar novamente</Button>
          </div>
        )}
        <Field label="Serviço realizado">
          <Input value={servico} onChange={(e) => { setServico(e.target.value); confirmar(false); }} maxLength={180} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data do atendimento">
            <Input type="date" value={data} onChange={(e) => { setData(e.target.value); confirmar(false); }} max={hoje} />
          </Field>
          <Field label="Data do pagamento">
            <Input type="date" value={dataPagamento} onChange={(e) => { setDataPagamento(e.target.value); confirmar(false); }} max={hoje} />
          </Field>
          <Field label="Valor recebido (R$)">
            <Input inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); confirmar(false); }} placeholder="0,00" maxLength={16} />
          </Field>
        </div>
        {id && <p className="text-sm text-muted-foreground">O valor sugerido vem do cadastro do serviço. Ajuste para o valor recebido.</p>}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-primary" disabled={!dadosValidos} checked={confirmado} onChange={(e) => confirmar(e.target.checked)} />
          Confirmo que este valor foi recebido
        </label>
        {paciente.cpf && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-primary" checked={cpf} onChange={(e) => incluirCpf(e.target.checked)} />
            Incluir CPF na impressão
          </label>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-3 border-b border-primary/30 pb-3">
          <img src="/logo.png" alt="" className="size-14 shrink-0 object-contain" />
          <p className="break-words font-display font-bold text-primary">{nomeClinica}</p>
        </div>
        <h2 className="font-display text-lg font-bold">{tituloRecibo}</h2>
        <p className="text-sm text-muted-foreground">{declaracaoRecebimento}</p>
        <dl className="grid gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2">
          {camposComprovante(dados).map(([rotulo, campo]) => (
            <div className={rotulo === "Serviço realizado" ? "sm:col-span-2" : undefined} key={rotulo}>
              <dt className="text-xs text-muted-foreground">{rotulo}</dt>
              <dd className="break-words font-medium">
                {rotulo === "Valor recebido" && valorNumerico === null ? "—" : campo || "—"}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={!pronto} onClick={imprimirComprovante}><Printer aria-hidden="true" /> Imprimir / PDF</Button>
          {whatsapp ? (
            <Button asChild variant="outline">
              <a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" /> Abrir no WhatsApp</a>
            </Button>
          ) : <Button type="button" variant="outline" disabled><MessageCircle aria-hidden="true" /> Abrir no WhatsApp</Button>}
        </div>
        {!dadosValidos
          ? <p className="text-xs text-muted-foreground">Informe o serviço, as datas e um valor maior que zero.</p>
          : !confirmado && <p className="text-xs text-muted-foreground">Confirme o recebimento para emitir o recibo.</p>}
        {pronto && !whatsapp && <p className="text-xs text-muted-foreground">O envio pelo WhatsApp exige número válido e autorização no cadastro.</p>}
      </Card>
    </div>
  );
}
