import { describe, expect, it } from "vitest";
import { htmlComprovante, mensagemComprovante, valorDoServico } from "@/lib/comprovante-servico";
import { abaDisponivel, lerBuscaPaciente } from "@/lib/navegacao-paciente";

describe("comprovante de serviço", () => {
  it("aceita centavos e rejeita valores incompletos ou negativos", () => {
    expect(valorDoServico("1.250,50")).toBe(1250.5);
    expect(valorDoServico("R$\u00A01.250,50")).toBe(1250.5);
    expect(valorDoServico("1.250")).toBe(1250);
    expect(valorDoServico("89.90")).toBe(89.9);
    expect(valorDoServico("0")).toBe(0);
    expect(valorDoServico("")).toBeNull();
    expect(valorDoServico("-100")).toBeNull();
    expect(valorDoServico("R$ -1.250,50")).toBeNull();
    expect(valorDoServico("R$ 1.25.50")).toBeNull();
    expect(valorDoServico("70,555")).toBeNull();
  });

  it("protege o HTML impresso e só inclui o CPF no documento", () => {
    const dados = { paciente: "<Paciente fictício>", cpf: "000.000.000-00", servico: "Pilates & avaliação", valor: 100, data: "2026-12-12", dataPagamento: "2026-12-13" };
    expect(htmlComprovante(dados)).toContain("&lt;Paciente fictício&gt;");
    expect(htmlComprovante(dados)).toContain("Pilates &amp; avaliação");
    expect(htmlComprovante(dados)).toContain(dados.cpf);
    expect(htmlComprovante(dados)).toContain("Confirmamos o recebimento");
    expect(htmlComprovante(dados)).toContain("Data do pagamento");
    expect(htmlComprovante(dados)).toContain("13/12/2026");
    expect(mensagemComprovante("Clínica", dados)).toContain("Recibo de serviço");
    expect(mensagemComprovante("Clínica", dados)).toContain("12/12/2026");
    expect(mensagemComprovante("Clínica", dados)).not.toContain(dados.cpf);
  });

  it("abre a aba de comprovante a partir do cadastro", () => {
    expect(abaDisponivel(lerBuscaPaciente({ aba: "comprovante" }), false)).toBe("comprovante");
  });
});
