import { describe, expect, it } from "vitest";
import { prepararBuscaPacientes } from "@/lib/busca-pacientes";

describe("busca na lista de pacientes", () => {
  it("busca pelo nome com ou sem acentos e considera cada termo separadamente", () => {
    const esperado = { tipo: "nome", padroes: ["j[oóòôõö][aáàâãä][oóòôõö]", "s[iíìîï]lv[aáàâãä]"] };
    expect(prepararBuscaPacientes("  João   Silva ")).toEqual(esperado);
    expect(prepararBuscaPacientes("joao silva")).toEqual(esperado);
  });

  it("trata a pontuação do CPF como separador e mantém zeros à esquerda", () => {
    const busca = prepararBuscaPacientes("001.230.456-92");
    expect(busca).toEqual(prepararBuscaPacientes("00123045692"));
    expect(busca).toMatchObject({ tipo: "documento", filtro: expect.stringMatching(/^cpf\.match\."0\[/) });
  });

  it("busca telefones formatados pelos dígitos e inclui o telefone internacional", () => {
    const busca = prepararBuscaPacientes("(31) 99999-9999");
    expect(busca).toEqual(prepararBuscaPacientes("31999999999"));
    expect(busca).toMatchObject({ tipo: "documento", filtro: expect.stringContaining("telefone_e164.ilike.%5531999999999%") });
    expect(prepararBuscaPacientes("+55 (31) 99999-9999")).toMatchObject({
      tipo: "documento",
      filtro: expect.stringContaining('telefone.match."3['),
    });
  });

  it("ignora a pontuação da consulta e distingue vazio de sintaxe sem termos", () => {
    expect(prepararBuscaPacientes(" ")).toEqual({ tipo: "todos" });
    expect(prepararBuscaPacientes("%,()*")).toEqual({ tipo: "invalida" });
    expect(prepararBuscaPacientes("Silva, % _")).toEqual(prepararBuscaPacientes("Silva"));
  });
});

describe("busca pelo apelido", () => {
  it("cada termo procura no nome completo ou no apelido", async () => {
    const { filtroNomeOuApelido } = await import("@/lib/busca-pacientes");
    const busca = prepararBuscaPacientes("Zé");
    expect(busca).toEqual({ tipo: "nome", padroes: ["z[eéèêë]"] });
    expect(filtroNomeOuApelido("z[eéèêë]")).toBe('nome.imatch."z[eéèêë]",apelido.imatch."z[eéèêë]"');
  });
});
