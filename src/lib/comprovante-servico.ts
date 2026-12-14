import { fmtDate, fmtMoney } from "@/lib/format";
import { esc } from "@/lib/print";

export function valorDoServico(entrada: string): number | null {
  const texto = entrada.trim().replace(/^R\$\s*/i, "");
  const formatoBR = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(texto)
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto.replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(formatoBR)) return null;
  return Number(formatoBR);
}

export const tituloRecibo = "Recibo de serviço";
export const declaracaoRecebimento = "Confirmamos o recebimento do valor indicado neste recibo pelo serviço descrito.";

type Comprovante = {
  paciente: string;
  cpf?: string;
  servico: string;
  data: string;
  dataPagamento: string;
  valor: number;
};

export function camposComprovante(dados: Comprovante) {
  return [
    ["Paciente", dados.paciente],
    ...(dados.cpf ? [["CPF", dados.cpf]] : []),
    ["Serviço realizado", dados.servico],
    ["Data do atendimento", fmtDate(dados.data)],
    ["Data do pagamento", fmtDate(dados.dataPagamento)],
    ["Valor recebido", fmtMoney(dados.valor)],
  ];
}

export function htmlComprovante(dados: Comprovante) {
  const campos = camposComprovante(dados).map(([rotulo, valor]) =>
    `<div class="${rotulo === "Serviço realizado" ? "full" : ""}"><dt>${esc(rotulo)}</dt><dd><strong>${esc(valor)}</strong></dd></div>`,
  ).join("");
  return `<p>${esc(declaracaoRecebimento)}</p>
    <dl style="padding:18px;border:1px solid #C9E0EF;border-radius:10px;overflow-wrap:anywhere">${campos}</dl>`;
}

export function mensagemComprovante(clinica: string, dados: Comprovante) {
  return [clinica, tituloRecibo, "", declaracaoRecebimento, "",
    ...camposComprovante({ ...dados, cpf: "" }).map(([rotulo, valor]) => `${rotulo}: ${valor}`),
  ].join("\n");
}
