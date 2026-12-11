import { describe, expect, it } from "vitest";
import { validarPlano, formatarPlano, type ExercicioPrescrito } from "@/lib/prescricao-exercicios";
const item:ExercicioPrescrito={id:"1",bibliotecaId:null,nome:"Exercício A",regiao:"Joelho",series:"2",repeticoes:"8",duracao:"",frequencia:"Definida pelo profissional",carga:"",orientacoes:"Orientação individual"};
describe("Prescrição individual",()=>{
 it("rejeita planos vazios e títulos ausentes",()=>{expect(validarPlano("Plano",[])).not.toBeNull();expect(validarPlano(" ",[item])).not.toBeNull();});
 it("exige frequência, orientação e repetições ou duração",()=>{expect(validarPlano("Plano",[{...item,frequencia:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,orientacoes:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,repeticoes:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,repeticoes:"",duracao:"10 s"}])).toBeNull();});
 it("formata múltiplos exercícios mantendo parâmetros",()=>{expect(validarPlano("Plano",[item])).toBeNull();expect(formatarPlano([item,{...item,id:"2",nome:"Exercício B"}])).toContain("2. Exercício B");expect(formatarPlano([item])).toContain("Repetições: 8");});
});
