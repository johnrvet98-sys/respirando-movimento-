import { describe, expect, it } from "vitest";
import type { AssistenteRegistroRow } from "@/integrations/supabase/types";
import { textoRegistro } from "@/lib/exportar-registro";

const registro = {
  id: "registro-teste",
  paciente_id: "paciente-teste",
  titulo: "Ficha de teste",
  created_by: "usuario-teste",
  created_at: "2026-12-11T00:00:00Z",
};

describe("exportação de registros", () => {
  it("imprime apenas campos destinados ao paciente para materiais educativos", () => {
    const material: AssistenteRegistroRow = {
      ...registro,
      categoria: "Materiais para pacientes",
      dados: {
        Orientações: "Texto revisado",
        "Identificador da ficha revisada": "id-interno",
        "Nota interna": "nota restrita",
        "Referência da demonstração": "https://example.com",
      },
    };
    expect(textoRegistro(material)).toBe("Orientações: Texto revisado");
  });

  it("mantém a prescrição imprimível e omite a estrutura interna de versionamento", () => {
    const prescricao: AssistenteRegistroRow = {
      ...registro,
      categoria: "Exercícios",
      dados: { Plano: "Texto do plano", prescricao: { itens: [], versao_anterior_id: "id-interno" } },
    };
    expect(textoRegistro(prescricao)).toBe("Plano: Texto do plano");
  });
});
