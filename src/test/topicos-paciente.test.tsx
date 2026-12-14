import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TopicosPaciente } from "@/components/TopicosPaciente";
import { Tabs } from "@/components/ui/tabs";
import { abaDisponivel, lerBuscaPaciente } from "@/lib/navegacao-paciente";

afterEach(cleanup);

it("expõe os cartões clínicos e seleciona o exame físico", () => {
  const selecionar = vi.fn();
  render(<Tabs value="prontuario" onValueChange={selecionar} activationMode="manual">
    <TopicosPaciente clinico ativa="prontuario" mostrarSecao={vi.fn()} />
  </Tabs>);
  expect(screen.getByRole("tab", { name: "Prontuário", selected: true })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Diagnóstico" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Plano terapêutico" })).toBeInTheDocument();
  const exame = screen.getByRole("tab", { name: "Exame físico" });
  fireEvent.mouseDown(exame, { button: 0 });
  expect(selecionar).toHaveBeenCalledWith("exame");
  expect(lerBuscaPaciente({ aba: "exame" })).toEqual({ aba: "exame" });
});

it("filtra os tópicos clínicos para perfis da recepção", () => {
  render(<Tabs value="agenda"><TopicosPaciente clinico={false} ativa="agenda" mostrarSecao={vi.fn()} /></Tabs>);
  expect(screen.queryByRole("tab", { name: "Diagnóstico" })).not.toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Comprovante de serviço" })).toBeInTheDocument();
  expect(abaDisponivel(lerBuscaPaciente({ aba: "diagnostico" }), false)).toBe("agenda");
});
