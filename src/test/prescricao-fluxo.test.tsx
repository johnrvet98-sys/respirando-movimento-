import { randomUUID } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PrescricaoExercicios } from "@/components/PrescricaoExercicios";
import type { AssistenteBibliotecaRow, AssistenteRegistroRow } from "@/integrations/supabase/types";
import { observacaoId } from "@/lib/avaliacao";
import { chavePerguntasExercicio, lerPrescricao } from "@/lib/prescricao-exercicios";

type Registro = Pick<AssistenteRegistroRow, "categoria" | "titulo" | "dados" | "paciente_id">;

const { registros, fichas, inserir } = vi.hoisted(() => ({
  registros: [] as (Registro & { id: string; created_at: string })[],
  fichas: [] as Pick<AssistenteBibliotecaRow, "id" | "titulo" | "regiao" | "estado" | "conteudo">[],
  inserir: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const filtros = new Map<string, string>();
      const resultados = () => fichas.filter((ficha) => ficha.estado === filtros.get("estado"));
      const consulta = {
        select: () => consulta,
        eq: (campo: string, valor: string) => { filtros.set(campo, valor); return consulta; },
        order: async () => ({ data: tabela === "assistente_registros" ? [...registros].reverse() : resultados(), error: null }),
        in: async (_campo: string, ids: string[]) => ({ data: resultados().filter((ficha) => ids.includes(ficha.id)), error: null }),
        insert: inserir,
      };
      return consulta;
    },
  },
}));
vi.mock("@/lib/session", () => ({ useMe: () => ({ isClinico: true }) }));
vi.mock("@/components/PortalExerciciosClinica", () => ({ ControlePortalExercicios: () => null }));

afterEach(() => {
  cleanup();
  registros.length = 0;
  fichas.length = 0;
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("cria um exercício com escala e observação e edita as perguntas em uma nova versão", async () => {
  vi.stubGlobal("crypto", { randomUUID });
  inserir.mockImplementation(async (registro: Registro) => {
    registros.push({ ...registro, id: `registro-${registros.length + 1}`, created_at: "2026-12-10T15:00:00Z" });
    return { error: null };
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PrescricaoExercicios pacienteId="paciente" />
    </QueryClientProvider>,
  );
  await screen.findByText("Nenhuma prescrição registrada.");

  fireEvent.click(screen.getByRole("button", { name: "Exercício personalizado" }));
  const nome = screen.getByLabelText("Nome do exercício");
  expect(nome).toHaveFocus();
  fireEvent.change(nome, { target: { value: "Flexão assistida" } });
  fireEvent.change(screen.getByLabelText("Região trabalhada"), { target: { value: "Joelho" } });
  fireEvent.change(screen.getByLabelText("Repetições"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "2 vezes por semana" } });
  fireEvent.change(screen.getByLabelText("Orientações individualizadas e precauções"), { target: { value: "Orientação da sessão" } });

  fireEvent.click(screen.getByRole("button", { name: "Adicionar pergunta" }));
  const pergunta = screen.getByLabelText("Enunciado da pergunta");
  expect(pergunta).toHaveFocus();
  fireEvent.change(pergunta, { target: { value: "Qual a intensidade da dor?" } });
  fireEvent.change(screen.getByLabelText("Formato da resposta"), { target: { value: "escala_0_10" } });
  fireEvent.click(screen.getByText("Preencher respostas internas"));
  expect(screen.getByRole("slider", { name: "Qual a intensidade da dor?" })).toBeVisible();
  expect(screen.queryByRole("textbox", { name: /Observação \(opcional\)/ })).toBeNull();
  fireEvent.click(screen.getByLabelText("Permitir observação"));
  fireEvent.click(screen.getByRole("button", { name: "Marcar 0" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Observação \(opcional\)/ }), { target: { value: "Observação clínica" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar plano no paciente" }));

  fireEvent.click(await screen.findByText("Plano de exercícios"));
  expect(screen.getByText("Observação clínica")).toBeVisible();
  const primeiroRegistro = registros[0];
  const perguntaInicial = lerPrescricao(primeiroRegistro?.dados ?? null)?.itens?.[0];
  const perguntaId = perguntaInicial?.perguntas?.[0]?.id ?? "";
  expect(perguntaInicial).toMatchObject({
    nome: "Flexão assistida",
    regiao: "Joelho",
    respostas: { [perguntaId]: 0, [observacaoId(perguntaId)]: "Observação clínica" },
  });

  fireEvent.click(screen.getByRole("button", { name: "Criar nova versão" }));
  fireEvent.change(screen.getByLabelText("Enunciado da pergunta"), { target: { value: "Houve dor?" } });
  fireEvent.change(screen.getByLabelText("Formato da resposta"), { target: { value: "sim_nao" } });
  fireEvent.click(screen.getByLabelText("Permitir observação"));
  fireEvent.click(screen.getByText("Preencher respostas internas"));
  const escolha = screen.getByRole("group", { name: "Houve dor?" });
  expect(within(escolha).getByRole("button", { name: "Não" })).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(within(escolha).getByRole("button", { name: "Não" }));
  expect(screen.queryByRole("textbox", { name: /Observação \(opcional\)/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Salvar nova versão" }));

  await waitFor(() => expect(inserir).toHaveBeenCalledTimes(2));
  const novaVersao = lerPrescricao(registros[1]?.dados ?? null);
  expect(novaVersao?.versaoAnteriorId).toBe(primeiroRegistro?.id);
  expect(novaVersao?.itens?.[0]?.perguntas).toEqual([{ id: perguntaId, rotulo: "Houve dor?", tipo: "sim_nao" }]);
  expect(novaVersao?.itens?.[0]?.respostas).toEqual({ [perguntaId]: false });
  expect(lerPrescricao(registros[0]?.dados ?? null)?.itens?.[0]).toEqual(perguntaInicial);
}, 15_000);

it("reaproveita na prescrição as perguntas da ficha aprovada sem levar notas nem rascunhos", async () => {
  vi.stubGlobal("crypto", { randomUUID });
  const pergunta = { id: "pausa", rotulo: "Precisou fazer uma pausa?", tipo: "sim_nao", observacao: true };
  fichas.push(
    {
      id: "revisado", titulo: "Exercício revisado", regiao: "Joelho", estado: "validado",
      conteudo: { "Execução": "Orientação registrada", [chavePerguntasExercicio]: [pergunta] },
    },
    {
      id: "rascunho", titulo: "Exercício em rascunho", regiao: "Joelho", estado: "rascunho",
      conteudo: { [chavePerguntasExercicio]: [pergunta] },
    },
  );
  inserir.mockResolvedValue({ error: null });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PrescricaoExercicios pacienteId="paciente" />
    </QueryClientProvider>,
  );

  const filtro = screen.getByLabelText("Buscar por título ou objetivo");
  expect(fireEvent.keyDown(filtro, { key: "Enter" })).toBe(false);
  fireEvent.click(await screen.findByRole("button", { name: /Exercício revisado/ }));
  expect(screen.queryByRole("button", { name: /Exercício em rascunho/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar ao plano" }));
  expect(screen.getByLabelText("Enunciado da pergunta")).toHaveValue(pergunta.rotulo);
  expect(screen.getByLabelText("Permitir observação")).toBeChecked();
  fireEvent.change(screen.getByLabelText("Repetições"), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "Na sessão" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar plano no paciente" }));

  await waitFor(() => expect(inserir).toHaveBeenCalledTimes(1));
  const registro = inserir.mock.calls[0]?.[0] as Registro;
  expect(lerPrescricao(registro.dados)?.itens?.[0]).toMatchObject({
    bibliotecaId: "revisado", perguntas: [pergunta],
  });
  expect(registro.dados).not.toHaveProperty("prescricao.itens.0.respostas");
  expect(lerPrescricao(registro.dados)?.texto).not.toContain(pergunta.rotulo);
});
