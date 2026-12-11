import {describe,it,expect} from "vitest";
import {mediaPSFS,velocidadeMarcha,medidaValida} from "@/lib/escalas-clinicas";
import {pontuarNDI} from "@/lib/assistente-clinico";
describe("Escalas clínicas",()=>{
 it("calcula PSFS com três notas válidas",()=>{expect(mediaPSFS([0,5,10])).toBe(5);expect(mediaPSFS([0,null,10])).toBeNull();expect(mediaPSFS([0,11,10])).toBeNull();});
 it("calcula velocidade e rejeita tempos inválidos",()=>{expect(velocidadeMarcha(10,8)).toBe(1.25);expect(velocidadeMarcha(10,0)).toBeNull();expect(velocidadeMarcha(-1,5)).toBeNull();});
 it("valida limites e respostas completas",()=>{expect(medidaValida("",10)).toBe(false);expect(medidaValida("0",10,true)).toBe(true);expect(medidaValida("1.5",5,true)).toBe(false);expect(pontuarNDI(Array(10).fill(5))).toEqual({total:50,percentual:100});});
});
