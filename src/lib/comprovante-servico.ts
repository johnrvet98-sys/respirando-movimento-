import { fmtDate, fmtMoney } from "@/lib/format";
import { esc } from "@/lib/print";

export function valorDoServico(entrada: string): number | null {
  const texto = entrada.trim();
  const formatoBR = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(texto)
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto.replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(formatoBR)) return null;
  return Number(formatoBR);
}

type Comprovante = { paciente: string; cpf?: string; servico: string; data: string; valor: number };

export function camposComprovante(dados: Comprovante) {
  return [
    ["Paciente", dados.paciente],
    ...(dados.cpf ? [["CPF", dados.cpf]] : []),
    ["Serviço realizado", dados.servico],
    ["Data do atendimento", fmtDate(dados.data)],
    ["Valor do serviço", fmtMoney(dados.valor)],
  ];
}

export function htmlComprovante(dados: Comprovante) {
  const campos = camposComprovante(dados).map(([rotulo, valor]) =>
    `<div class="${rotulo === "Serviço realizado" ? "full" : ""}"><dt>${esc(rotulo)}</dt><dd><strong>${esc(valor)}</strong></dd></div>`,
  ).join("");
  return `<dl style="padding:18px;border:1px solid #C9E0EF;border-radius:10px;overflow-wrap:anywhere">${campos}</dl>
    <p style="margin-top:18px;font-size:9pt;color:#5F666D">Comprovante de prestação de serviço. Este documento não é recibo de pagamento nem documento fiscal.</p>`;
}

export function mensagemComprovante(clinica: string, dados: Comprovante) {
  return [clinica, "Comprovante de serviço", "", ...camposComprovante({ ...dados, cpf: "" }).map(([rotulo, valor]) => `${rotulo}: ${valor}`),
    "", "Comprovante de prestação de serviço, sem finalidade fiscal."].join("\n");
}
