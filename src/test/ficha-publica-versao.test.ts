import { beforeEach, describe, expect, it, vi } from "vitest";
import { enviarFichaPublica } from "@/lib/ficha-publica.functions";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validar: (dados: unknown) => unknown) => ({
      handler: (handler: (contexto: { data: unknown }) => unknown) => async ({ data }: { data: unknown }) =>
        handler({ data: validar(data) }),
    }),
  }),
}));

const token = "ab".repeat(24);
const versao = "2026-12-14T12:00:00.123456+00:00";
const modelo = [{
  id: "sintomas",
  titulo: "Sintomas",
  campos: [{ id: "dor", rotulo: "Dor de 0 a 10", tipo: "escala_0_10", observacao: true, obrigatorio: true }],
}];

describe("versão da ficha no envio público", () => {
  beforeEach(() => {
    mocks.rpc.mockReset().mockResolvedValue({ data: "salvo", error: null });
    mocks.from.mockReset().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        error: null,
        data: {
          modelo_id: "modelo",
          expira_em: "2099-12-15T12:00:00Z",
          usado_em: null,
          avaliacao_id: null,
          avaliacao_modelos: { estrutura: modelo, ativo: true, updated_at: versao },
        },
      }),
    });
  });

  it("identifica alteração do modelo desde a leitura", async () => {
    const resultado = await enviarFichaPublica({
      data: { token, respostas: { dor: 0 }, versaoModelo: "2026-12-14T11:00:00Z" },
    });
    expect(resultado).toMatchObject({ ok: false, modeloAlterado: true });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("identifica alteração do modelo entre a consulta e a gravação", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: "modelo_alterado", error: null });
    expect(await enviarFichaPublica({ data: { token, respostas: { dor: 2 }, versaoModelo: versao } }))
      .toMatchObject({ ok: false, modeloAlterado: true });
  });

  it("preserva zero e a observação na gravação atômica da versão atual", async () => {
    expect(await enviarFichaPublica({
      data: { token, respostas: { dor: 0, "observacao:dor": " Sem incômodo. ", "observacao:inexistente": "Ignorar" }, versaoModelo: versao },
    })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("registrar_ficha_publica", {
      _token: token,
      _modelo: "modelo",
      _estrutura_original: modelo,
      _modelo_snapshot: modelo,
      _respostas: { dor: 0, "observacao:dor": "Sem incômodo." },
    });
  });
});
