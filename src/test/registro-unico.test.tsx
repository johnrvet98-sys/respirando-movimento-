import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RegistroUnico, type CampoPront } from "@/components/prontuario/RegistroUnico";

const mocks = vi.hoisted(() => ({
  consultar: vi.fn(),
  atualizarConsulta: vi.fn(),
  invalidar: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
  single: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => queryKey[0] === "versoes" ? { data: [] } : mocks.consultar(queryKey),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidar }),
}));
vi.mock("@/lib/queries", () => ({ useProfissionais: () => ({ data: [] }), useSettings: () => ({}) }));
vi.mock("@/lib/session", () => ({ useMe: () => ({ userId: "clinico-teste" }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: mocks.insert, update: mocks.update }) },
}));
vi.mock("@/components/kit", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/kit")>(),
  Modal: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) => (
    open ? <section role="dialog" aria-label={title}>{children}</section> : null
  ),
}));

const base = {
  id: "registro-1", profissional_id: null, updated_at: "2026-12-01T12:00:00Z", cid: "Registro anterior",
};
const campos: CampoPront[] = [{ key: "cid", label: "CID", tipo: "texto" }];

function formulario() {
  return <RegistroUnico pacienteId="paciente-teste" pacienteNome="Paciente de teste" tabela="prontuario_diagnostico" titulo="Diagnóstico" campos={campos} />;
}

beforeEach(() => {
  const builder = { eq: mocks.eq, select: mocks.select, maybeSingle: mocks.maybeSingle, single: mocks.single };
  mocks.insert.mockReturnValue(builder);
  mocks.update.mockReturnValue(builder);
  mocks.eq.mockReturnValue(builder);
  mocks.select.mockReturnValue(builder);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("distingue erro de um registro realmente vazio e permite refazer a consulta", () => {
  mocks.consultar.mockReturnValue({ data: undefined, isError: true, refetch: mocks.atualizarConsulta });
  render(formulario());
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar o registro.");
  expect(screen.queryByText("Ainda não preenchido.")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Preencher" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(mocks.atualizarConsulta).toHaveBeenCalledTimes(1);
});

it("preserva a edição após atualização em segundo plano e bloqueia gravação sobre uma versão nova", async () => {
  mocks.consultar.mockReturnValue({ data: base, isSuccess: true });
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
  const { rerender } = render(formulario());
  fireEvent.click(screen.getByRole("button", { name: "Editar" }));
  fireEvent.change(screen.getByRole("textbox", { name: "CID" }), { target: { value: "Alteração local" } });

  mocks.consultar.mockReturnValue({ data: { ...base, updated_at: "2026-12-02T12:00:00Z", cid: "Alteração de colega" }, isSuccess: true });
  rerender(formulario());
  expect(screen.getByRole("textbox", { name: "CID" })).toHaveValue("Alteração local");
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("O registro mudou ou está indisponível.");
  expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ cid: "Alteração local" }));
  expect(mocks.eq).toHaveBeenCalledWith("updated_at", base.updated_at);
  expect(screen.getByRole("textbox", { name: "CID" })).toHaveValue("Alteração local");
  expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
});

it("cria o primeiro registro por insert e conserva o texto caso outra sessão o tenha criado", async () => {
  mocks.consultar.mockReturnValue({ data: null, isSuccess: true });
  mocks.single.mockResolvedValue({ data: null, error: { code: "23505" } });
  render(formulario());
  fireEvent.click(screen.getByRole("button", { name: "Preencher" }));
  fireEvent.change(screen.getByRole("textbox", { name: "CID" }), { target: { value: "Primeira anotação" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("O registro mudou ou está indisponível.");
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ paciente_id: "paciente-teste", cid: "Primeira anotação" }));
  expect(mocks.update).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox", { name: "CID" })).toHaveValue("Primeira anotação");
});
