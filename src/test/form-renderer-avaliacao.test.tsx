import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AvaliacaoLeitura, FormRenderer } from "@/components/avaliacao/FormRenderer";
import { observacaoId, type Respostas, type Secao } from "@/lib/avaliacao";

const secoes: Secao[] = [{
  id: "avaliacao",
  titulo: "Consulta",
  campos: [
    { id: "dor", rotulo: "Nível de dor", tipo: "escala_0_10", obrigatorio: true, observacao: true },
    { id: "caminhou", rotulo: "Caminhou hoje?", tipo: "sim_nao" },
  ],
}];

afterEach(cleanup);

function Formulario({ gravar }: { gravar: (respostas: Respostas) => void }) {
  const [respostas, setRespostas] = useState<Respostas>({});
  return (
    <FormRenderer
      secoes={secoes}
      respostas={respostas}
      onChange={(novas) => { setRespostas(novas); gravar(novas); }}
      invalidos={new Set(respostas["dor"] == null ? ["dor"] : [])}
    />
  );
}

it("registra a escala arrastável e distingue o zero da ausência de resposta", () => {
  const gravar = vi.fn();
  render(<Formulario gravar={gravar} />);
  const escala = screen.getByRole("slider", { name: "Nível de dor" });
  expect(escala).toHaveAttribute("aria-valuetext", "Sem resposta");
  expect(escala).toHaveAttribute("aria-invalid", "true");
  expect(gravar).not.toHaveBeenCalled();

  fireEvent.change(escala, { target: { value: "7" } });
  expect(gravar).toHaveBeenLastCalledWith({ dor: 7 });
  expect(escala).toHaveAttribute("aria-valuetext", "7 de 10");
  expect(escala).not.toHaveAttribute("aria-invalid");

  fireEvent.click(screen.getByRole("button", { name: "Limpar resposta" }));
  expect(gravar).toHaveBeenLastCalledWith({ dor: null });
  expect(escala).toHaveAttribute("aria-valuetext", "Sem resposta");

  fireEvent.click(screen.getByRole("button", { name: "Marcar 0" }));
  expect(gravar).toHaveBeenLastCalledWith({ dor: 0 });
  expect(escala).toHaveAttribute("aria-valuetext", "0 de 10");
});

it("mostra a observação só na pergunta habilitada e grava separada da resposta", () => {
  const gravar = vi.fn();
  render(<Formulario gravar={gravar} />);
  const camposObservacao = screen.getAllByRole("textbox", { name: /Observação/ });
  expect(camposObservacao).toHaveLength(1);
  expect(camposObservacao[0]).toHaveAccessibleName("Observação (opcional) Nível de dor");

  fireEvent.change(camposObservacao[0]!, { target: { value: "Piora no início da caminhada" } });
  fireEvent.click(screen.getByRole("button", { name: "Não" }));
  expect(gravar).toHaveBeenLastCalledWith({
    caminhou: false,
    [observacaoId("dor")]: "Piora no início da caminhada",
  });
});

it("exibe as observações habilitadas no prontuário junto com a resposta", () => {
  render(<AvaliacaoLeitura secoes={secoes} respostas={{
    dor: 0,
    [observacaoId("dor")]: "Sem dor em repouso",
    [observacaoId("caminhou")]: "Observação de uma pergunta desativada",
  }} />);
  expect(screen.getByText("0/10")).toBeInTheDocument();
  expect(screen.getByText("Sem dor em repouso")).toBeInTheDocument();
  expect(screen.queryByText("Observação de uma pergunta desativada")).not.toBeInTheDocument();
});
