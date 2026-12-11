import { describe, expect, it } from "vitest";
import { pontuarNDI, normalizarBusca } from "@/lib/assistente-clinico";
describe("Assistente clínico",()=>{
 it("calcula extremos e pontuação intermediária",()=>{
 expect(pontuarNDI(Array(10).fill(0))).toEqual({total:0,percentual:0});
 expect(pontuarNDI(Array(10).fill(5))).toEqual({total:50,percentual:100});
 expect(pontuarNDI(Array(10).fill(2))).toEqual({total:20,percentual:40});
 });
 it("rejeita dados incompletos e inválidos",()=>{
 expect(pontuarNDI(Array(9).fill(2))).toBeNull();
 expect(pontuarNDI([...Array(9).fill(2),null])).toBeNull();
 expect(pontuarNDI(Array(10).fill(6))).toBeNull();
 expect(pontuarNDI(Array(10).fill(1.5))).toBeNull();
 });
 it("normaliza acentos",()=>expect(normalizarBusca("  Hérnia  ")).toBe("hernia"));
});
