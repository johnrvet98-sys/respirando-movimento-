import { describe, expect, it } from "vitest";
import { addDaysISO, formatPhone, localToISO, normalizePhoneBR, renderTemplate, startOfWeekISO } from "@/lib/format";
import { camposFaltando, parseEstrutura, sanitizarRespostas } from "@/lib/avaliacao";

describe("telefone", () => {
  it("normaliza números brasileiros", () => {
    expect(normalizePhoneBR("(31) 98822-9875")).toBe("5531988229875");
    expect(normalizePhoneBR("+55 31 98822-9875")).toBe("5531988229875");
    expect(normalizePhoneBR("123")).toBeNull();
    expect(formatPhone("5531988229875")).toBe("(31) 98822-9875");
  });
});

describe("datas", () => {
  it("converte horário de São Paulo para UTC", () => {
    expect(localToISO("2026-12-07", "09:30")).toBe("2026-12-07T12:30:00.000Z");
  });
  it("calcula semana e dias", () => {
    expect(startOfWeekISO("2026-12-13")).toBe("2026-12-07");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("modelo de mensagem", () => {
  it("substitui variáveis", () => {
    expect(renderTemplate("Olá {paciente} às {hora}{x}", { paciente: "Ana", hora: "10:00" })).toBe("Olá Ana às 10:00");
  });
});

describe("avaliações", () => {
  const secoes = parseEstrutura([
    {
      id: "s",
      titulo: "T",
      campos: [
        { id: "a", rotulo: "Dor", tipo: "escala_0_10", obrigatorio: true },
        { id: "b", rotulo: "Inválido", tipo: "bogus" },
        { id: "m", rotulo: "M", tipo: "multipla_escolha", opcoes: ["x", "y"] },
      ],
    },
  ]);
  it("descarta campos desconhecidos", () => {
    expect(secoes[0]?.campos.map((c) => c.id)).toEqual(["a", "m"]);
  });
  it("aponta obrigatórios vazios", () => {
    expect(camposFaltando(secoes, {})).toEqual(["Dor"]);
  });
  it("sanitiza respostas do link público", () => {
    expect(sanitizarRespostas(secoes, { a: "14", m: ["x", "z"], extra: 1 })).toEqual({ a: 10, m: ["x"] });
  });
});

import { horariosLivres } from "@/lib/slots";

describe("agendamento online", () => {
  const janelas = [{ profissional_id: "p1", dia_semana: 1, inicio: "08:00", fim: "10:00" }];
  it("gera horários dentro da janela e respeita duração", () => {
    const s = horariosLivres({ data: "2026-12-14", duracaoMin: 50, janelas, ocupados: [], agora: new Date("2026-12-01T00:00:00Z"), antecedenciaMin: 0 });
    expect(s.map((x) => x.inicio)).toEqual(["2026-12-14T11:00:00.000Z", "2026-12-14T11:30:00.000Z", "2026-12-14T12:00:00.000Z"]);
  });
  it("remove horários ocupados e os que já passaram", () => {
    const s = horariosLivres({
      data: "2026-12-14",
      duracaoMin: 50,
      janelas,
      ocupados: [{ profissional_id: "p1", inicio: "2026-12-14T11:30:00.000Z", fim: "2026-12-14T12:20:00.000Z" }],
      agora: new Date("2026-12-14T10:50:00Z"),
      antecedenciaMin: 30,
    });
    expect(s).toEqual([]);
  });
});
