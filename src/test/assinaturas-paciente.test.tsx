import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssinaturasDoRegistro } from "@/components/prontuario/AssinaturasDoRegistro";

const { rpc, buscar, imprimir, perfil } = vi.hoisted(() => ({
  rpc: vi.fn(),
  buscar: vi.fn(),
  imprimir: vi.fn(),
  perfil: { isClinico: true, userId: "profissional-de-teste" },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const consulta = {
        select: () => consulta,
        eq: () => consulta,
        order: buscar,
      };
      return consulta;
    },
    rpc,
  },
}));

vi.mock("@/lib/session", () => ({ useMe: () => perfil }));
vi.mock("@/lib/queries", () => ({
  useSettings: () => ({ data: { nome: "Clínica teste", subtitulo: null, endereco: null, telefone: null } }),
  unwrap: async (consulta: Promise<{ data: unknown }>) => (await consulta).data,
}));
vi.mock("@/lib/print", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/print")>(),
  imprimir,
}));

vi.mock("@/components/prontuario/CapturaAssinaturaPaciente", () => ({
  CapturaAssinaturaPaciente: ({ onChange }: {
    onChange: (valor: { nome: string; papel: "paciente"; tracos: number[][] }) => void;
  }) => (
    <button type="button" onClick={() => onChange({ nome: "Paciente teste", papel: "paciente", tracos: [[0, 0, 5, 8]] })}>
      Confirmar assinatura de teste
    </button>
  ),
  imagemAssinaturaPaciente: () => "data:image/svg+xml,assinatura-teste",
}));

const versao = "2026-12-11T09:00:00.000Z";

function montar() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AssinaturasDoRegistro
        tipo="evolucoes"
        registroId="evolucao-1"
        pacienteId="paciente-1"
        pacienteNome="Paciente teste"
        versao={versao}
        titulo="Evolução"
        onClose={() => {}}
      >
        Registro de teste
      </AssinaturasDoRegistro>
    </QueryClientProvider>,
  );
}

describe("Assinaturas do prontuário", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    perfil.isClinico = true;
    buscar.mockResolvedValue({ data: [] });
    rpc.mockResolvedValue({ data: "assinatura-1", error: null });
  });
  afterEach(cleanup);

  it("envia o traço, o paciente e a revisão exata após a confirmação da captura", async () => {
    montar();
    await screen.findByText("Nenhuma assinatura registrada.");
    const enviar = screen.getByRole("button", { name: "Registrar assinatura desta versão" });
    expect(enviar).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar assinatura de teste" }));
    fireEvent.click(enviar);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("registrar_assinatura_paciente", {
      _tipo: "evolucoes",
      _registro_id: "evolucao-1",
      _paciente_id: "paciente-1",
      _versao: versao,
      _nome: "Paciente teste",
      _papel: "paciente",
      _tracos: [[0, 0, 5, 8]],
      _confirmado: true,
    }));
  });

  it("indica versões anteriores e bloqueia nova assinatura da versão já registrada", async () => {
    buscar.mockResolvedValue({ data: [
      { id: "atual", versao, nome: "Paciente teste", papel: "paciente", tracos: [[3, 4, 5, 6]], created_at: versao },
      { id: "anterior", versao: "2026-12-11T08:00:00.000Z", nome: "Responsável teste", papel: "responsavel", tracos: [[3, 4, 5, 6]], created_at: versao },
    ] });
    montar();
    expect(await screen.findByText("Versão atual")).toBeInTheDocument();
    expect(screen.getByText("Versão anterior")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar assinatura desta versão" })).toBeNull();
  });

  it("imprime a versão exibida com a assinatura correspondente", async () => {
    buscar.mockResolvedValue({ data: [
      { id: "anterior", versao: "2026-12-11T08:00:00.000Z", nome: "Responsável teste", papel: "responsavel", tracos: [[3, 4, 5, 6]], created_at: versao },
      { id: "atual", versao, nome: "Paciente teste", papel: "paciente", tracos: [[3, 4, 5, 6]], created_at: versao },
    ] });
    montar();
    fireEvent.click(await screen.findByRole("button", { name: "Imprimir registro assinado" }));
    expect(imprimir).toHaveBeenCalledWith(expect.objectContaining({
      titulo: "Evolução",
      corpoHtml: expect.stringContaining("Registro de teste"),
      assinatura: expect.objectContaining({ nome: "Paciente teste" }),
    }));
  });

  it("omite captura e consulta para perfis sem acesso clínico", () => {
    perfil.isClinico = false;
    montar();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(buscar).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});
