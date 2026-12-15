import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PacienteFormModal } from "@/components/PacienteFormModal";
import type { PacienteRow } from "@/integrations/supabase/types";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(), update: vi.fn(), eq: vi.fn(), salvar: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ useMe: () => ({ userId: "equipe-1" }) }));
vi.mock("@/lib/queries", () => ({ useProfissionais: () => ({ data: [] }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const query = {
        insert: (row: unknown) => { mocks.insert(row); return query; },
        update: (row: unknown) => { mocks.update(row); return query; },
        eq: (campo: string, valor: string) => { mocks.eq(campo, valor); return query; },
        select: () => query,
        maybeSingle: mocks.salvar,
        single: mocks.salvar,
      };
      return query;
    },
  },
}));

const paciente: PacienteRow = {
  id: "paciente-1", nome: "Paciente original", ativo: true, cpf: null, endereco: null,
  data_nascimento: null, email: "teste@example.test", telefone: null, telefone_e164: null,
  contato_emergencia: null, observacoes: null, origem: null, profissao: null,
  profissional_responsavel_id: null, sexo: null, created_by: "equipe-1",
  created_at: "2026-01-01T10:00:00Z", updated_at: "2026-01-01T10:00:00Z",
  consentimento_whatsapp_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.salvar.mockResolvedValue({ data: { id: paciente.id }, error: null });
});

afterEach(cleanup);

function montar(pessoa?: PacienteRow) {
  const client = new QueryClient();
  const fechar = vi.fn();
  const conteudo = (valor?: PacienteRow) => (
    <QueryClientProvider client={client}>
      <PacienteFormModal open {...(valor ? { paciente: valor } : {})} onClose={fechar} />
    </QueryClientProvider>
  );
  return { ...render(conteudo(pessoa)), conteudo, fechar };
}

it("mantém o rascunho durante uma atualização da ficha e protege a gravação de uma edição concorrente", async () => {
  mocks.salvar.mockResolvedValue({ data: null, error: null });
  const { rerender, conteudo, fechar } = montar(paciente);
  const nome = screen.getByLabelText(/nome completo/i);
  fireEvent.change(nome, { target: { value: "Rascunho em edição" } });
  rerender(conteudo({ ...paciente, nome: "Alterado em outra tela", updated_at: "2026-01-01T10:05:00Z" }));
  expect(nome).toHaveValue("Rascunho em edição");

  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("O cadastro mudou");
  expect(mocks.eq).toHaveBeenCalledWith("updated_at", paciente.updated_at);
  expect(fechar).not.toHaveBeenCalled();
  expect(nome).toHaveValue("Rascunho em edição");
});

it("impede envio repetido e permite tentar novamente sem apagar os campos quando o salvamento falha", async () => {
  let falhar: (reason: Error) => void = () => {};
  mocks.salvar.mockReturnValueOnce(new Promise((_resolver, rejeitar) => { falhar = rejeitar; }));
  const { fechar } = montar();
  const nome = screen.getByLabelText(/nome completo/i);
  fireEvent.change(nome, { target: { value: "Paciente novo" } });
  const botao = screen.getByRole("button", { name: "Salvar" });
  const formulario = botao.closest("form");
  if (!formulario) throw new Error("Formulário ausente");

  fireEvent.submit(formulario);
  fireEvent.submit(formulario);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

  falhar(new Error("sem conexão"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar o cadastro");
  expect(nome).toHaveValue("Paciente novo");
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(fechar).toHaveBeenCalledOnce());
  expect(mocks.insert).toHaveBeenCalledTimes(2);
});

it("valida um e-mail novo sem bloquear a edição de um cadastro antigo", async () => {
  const { fechar } = montar({ ...paciente, email: "contato antigo" });
  const email = screen.getByLabelText("E-mail");
  fireEvent.change(email, { target: { value: "endereço inválido" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Informe um e-mail válido");
  expect(mocks.update).not.toHaveBeenCalled();

  fireEvent.change(email, { target: { value: "contato antigo" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(fechar).toHaveBeenCalledOnce());
  expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ email: "contato antigo" }));
});
