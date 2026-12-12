import { describe, expect, it } from "vitest";
import { conteudos } from "@/lib/assistente-conteudos";
import { inventario } from "@/lib/assistente-clinico";
describe("Conteúdo editorial",()=>{
 it("vincula cada ficha a um tópico existente",()=>{
 for(const f of conteudos)expect(inventario[f.categoria]?.[f.regiao]).toContain(f.titulo);
 });
 it("mantém chaves únicas e referências",()=>{
 expect(new Set(conteudos.map(f=>[f.categoria,f.regiao,f.titulo].join("|"))).size).toBe(conteudos.length);
 for(const f of conteudos){expect(f.referencia).toMatch(/^https:\/\//);expect(Object.values(f.campos).every(v=>v.trim().length>0)).toBe(true);}
 });
});

describe("Cobertura da biblioteca de protocolos",()=>{
 const campos=["Patologia e indicação","Objetivos","Contraindicações","Fase aguda","Fase subaguda","Reabilitação","Retorno funcional","Critérios de progressão e alta"];
 it("preenche exatamente todos os protocolos catalogados",()=>{
 const esperados=Object.entries(inventario["Protocolos"] ?? {}).flatMap(([regiao,titulos])=>titulos.map(titulo=>regiao+"|"+titulo)).sort();
 const reais=conteudos.filter(f=>f.categoria==="Protocolos").map(f=>f.regiao+"|"+f.titulo).sort();
 expect(esperados).toHaveLength(60);
 expect(reais).toEqual(esperados);
 });
 it("exige os oito campos clínicos em todos os protocolos",()=>{
 for(const f of conteudos.filter(x=>x.categoria==="Protocolos"))for(const campo of campos)expect(f.campos[campo]?.trim().length??0).toBeGreaterThan(0);
 });
});

describe("Biblioteca de fraturas",()=>{
 it("contém as 30 fichas de fraturas do catálogo",()=>{
 const esperados=(inventario["Protocolos"]?.["Fraturas"] ?? []).slice().sort();
 const reais=conteudos.filter(x=>x.categoria==="Protocolos"&&x.regiao==="Fraturas").map(x=>x.titulo).sort();
 expect(esperados).toHaveLength(30);
 expect(reais).toEqual(esperados);
 });
});

describe("Biblioteca de testes especiais",()=>{
 it("preenche todos os testes por região sem duplicar chaves",()=>{
 const esperados=Object.entries(inventario["Testes especiais"] ?? {}).flatMap(([r,ts])=>ts.map(t=>r+"|"+t)).sort();
 const reais=conteudos.filter(x=>x.categoria==="Testes especiais").map(x=>x.regiao+"|"+x.titulo).sort();
 expect(esperados).toHaveLength(34);expect(reais).toEqual(esperados);
 });
 it("exige cinco campos clínicos em cada teste",()=>{
 for(const f of conteudos.filter(x=>x.categoria==="Testes especiais"))for(const k of ["Objetivo","Execução","Interpretação","Limitações","Contraindicações"])expect(f.campos[k]?.trim().length??0).toBeGreaterThan(0);
 });
});

describe("Biblioteca de exercícios",()=>{
 it("preenche todos os exercícios catalogados por região",()=>{
 const esperados=Object.entries(inventario["Exercícios"] ?? {}).flatMap(([r,ts])=>ts.map(t=>r+"|"+t)).sort();
 const reais=conteudos.filter(x=>x.categoria==="Exercícios").map(x=>x.regiao+"|"+x.titulo).sort();
 expect(esperados).toHaveLength(26);expect(reais).toEqual(esperados);
 });
 it("exige nove campos de cada exercício",()=>{
 for(const f of conteudos.filter(x=>x.categoria==="Exercícios"))for(const k of ["Objetivo","Nível","Posição inicial","Execução","Séries","Repetições","Duração","Progressão","Precauções"])expect(f.campos[k]?.trim().length??0).toBeGreaterThan(0);
 });
});

describe("Guias rápidos e condutas clínicas",()=>{
 const categorias={"Guias rápidos":["Contexto","Fazer","Evitar","Sinais de alerta","Encaminhamento"],"Conduta clínica":["Objetivo da sessão","Intervenções","Dosagem","Precauções","Reavaliação"]};
 for(const [categoria,campos] of Object.entries(categorias)){
 it("preenche 15 fichas de "+categoria,()=>{
 const esperados=Object.entries(inventario[categoria] ?? {}).flatMap(([r,ts])=>ts.map(t=>r+"|"+t)).sort();
 const fichas=conteudos.filter(x=>x.categoria===categoria);
 expect(esperados).toHaveLength(15);
 expect(fichas.map(x=>x.regiao+"|"+x.titulo).sort()).toEqual(esperados);
 for(const f of fichas)for(const k of campos)expect(f.campos[k]?.trim().length??0).toBeGreaterThan(0);
 });
 }
});

describe("Materiais para pacientes",()=>{
 it("preenche as 24 fichas educativas do catálogo",()=>{
 const esperados=Object.entries(inventario["Materiais para pacientes"] ?? {}).flatMap(([r,ts])=>ts.map(t=>r+"|"+t)).sort();
 const fichas=conteudos.filter(x=>x.categoria==="Materiais para pacientes");
 expect(esperados).toHaveLength(24);
 expect(fichas.map(x=>x.regiao+"|"+x.titulo).sort()).toEqual(esperados);
 for(const f of fichas)for(const k of ["Orientações","Cuidados","Exercícios domiciliares","Quando procurar ajuda"])expect(f.campos[k]?.trim().length??0).toBeGreaterThan(0);
 });
});

describe("Decisão clínica e escalas",()=>{
 for(const [categoria,total,campos] of [["Decisão clínica",6,["Hipóteses","Dados de avaliação","Sinais de alerta","Alternativas","Justificativa"]],["Escalas clínicas",10,["Instrumento","Versão","Instruções","Pontuação","Interpretação","Licença"]]] as const){
 it("preenche "+categoria,()=>{const fichas=conteudos.filter(x=>x.categoria===categoria);const esperados=Object.entries(inventario[categoria] ?? {}).flatMap(([r,ts])=>ts.map(t=>r+"|"+t)).sort();expect(fichas).toHaveLength(total);expect(fichas.map(x=>x.regiao+"|"+x.titulo).sort()).toEqual(esperados);for(const f of fichas)for(const k of campos)expect(f.campos[k]?.trim().length??0).toBeGreaterThan(0);});
 }
 it("não inclui redes sociais",()=>{expect(inventario["Redes sociais"]).toBeUndefined();expect(conteudos.some(x=>x.categoria==="Redes sociais")).toBe(false);});
});
