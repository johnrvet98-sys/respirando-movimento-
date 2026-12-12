import { beforeEach, describe, expect, it, vi } from "vitest";
import { concluirExercicios, relatoPortal } from "@/lib/portal-exercicios";
import { consultarPortal, liberarPortal } from "@/server/portal-exercicios.server";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from } }));

const item = {
  id: "ex-1", nome: "Exercício de teste", regiao: "", bibliotecaId: null,
  series: "2", repeticoes: "8", duracao: "", frequencia: "3x por semana", carga: "", orientacoes: "Orientação individual",
  progressao: "Nota interna",
};
const token = "1".repeat(64);

function mockTabela(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
    upsert: vi.fn().mockResolvedValue({ error: null }),
  };
}

beforeEach(() => { from.mockReset(); });

describe("portal de exercícios", () => {
  it("aceita somente exercícios pertencentes ao plano e remove duplicatas", () => {
    expect(concluirExercicios([item], ["ex-1", "ex-1"])).toEqual(["ex-1"]);
    expect(concluirExercicios([item], ["de-outro-plano"])).toBeNull();
    expect(relatoPortal.safeParse({ token: "123", envioId: "00000000-0000-4000-8000-000000000001", concluidos: [], dificuldade: "Teste" }).success).toBe(false);
  });

  it("ignora acesso expirado ou encerrado antes de consultar o prontuário", async () => {
    const acessos = mockTabela(null);
    from.mockReturnValue(acessos);
    await expect(consultarPortal(token)).resolves.toBeNull();
    expect(acessos.is).toHaveBeenCalledWith("revogado_em", null);
    expect(acessos.gt).toHaveBeenCalledWith("expira_em", expect.any(String));
    expect(from).toHaveBeenCalledExactlyOnceWith("portal_exercicios_acessos");
  });

  it("vincula o plano ao paciente e salva somente o hash do link", async () => {
    const acessos = mockTabela(null);
    const registros = mockTabela({ titulo: "Meu plano", dados: { Plano: "Teste", prescricao: { itens: [item] } } });
    from.mockImplementation((table: string) => {
      if (table === "portal_exercicios_acessos") return acessos;
      if (table === "assistente_registros") return registros;
      return mockTabela({ id: "paciente" });
    });
    const acesso = await liberarPortal("paciente", "plano", "profissional");
    expect(acesso.token).toMatch(/^[a-f0-9]{64}$/);
    expect(acessos.upsert).toHaveBeenCalledWith(expect.objectContaining({
      paciente_id: "paciente", plano_id: "plano", token_hash: expect.not.stringMatching(acesso.token),
    }));
    expect(registros.eq).toHaveBeenCalledWith("paciente_id", "paciente");
    expect(registros.eq).toHaveBeenCalledWith("id", "plano");

    acessos.maybeSingle.mockResolvedValue({ error: null, data: { paciente_id: "paciente", plano_id: "plano" } });
    const plano = await consultarPortal(acesso.token);
    expect(plano?.itens[0]).toMatchObject({ nome: item.nome, orientacoes: item.orientacoes });
    expect(plano?.itens[0]).not.toHaveProperty("bibliotecaId");
    expect(plano?.itens[0]).not.toHaveProperty("progressao");
  });
});
