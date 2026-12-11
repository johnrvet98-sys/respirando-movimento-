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
