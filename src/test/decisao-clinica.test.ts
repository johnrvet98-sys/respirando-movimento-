import { describe, expect, it } from "vitest";
import { novaDecisao, validarDecisao, permiteProtocolo, dadosDecisao, type Decisao } from "@/lib/decisao-clinica";
const base:Decisao={...novaDecisao(),regiao:"Joelho",sintomas:"Queixa registrada",triagem:"nao_identificados",detalhesTriagem:"Avaliação documentada",destino:"plano_individual",justificativa:"Decisão profissional registrada"};
describe("Decisão clínica",()=>{
 it("não aceita registros incompletos",()=>expect(validarDecisao(novaDecisao())).not.toBeNull());
 it("não autoriza plano com triagem inconclusiva ou sinais identificados",()=>{
  for(const triagem of ["inconclusiva","presentes"] as const){expect(permiteProtocolo({...base,triagem})).toBe(false);expect(validarDecisao({...base,triagem})).not.toBeNull();}
 });
 it("permite registrar encaminhamento mesmo com triagem inconclusiva",()=>expect(validarDecisao({...base,triagem:"inconclusiva",destino:"encaminhamento"})).toBeNull());
 it("impede associar protocolo a encaminhamento",()=>expect(validarDecisao({...base,destino:"encaminhamento",protocoloId:"1"})).not.toBeNull());
 it("valida intensidade de dor e preserva justificativa",()=>{
  expect(validarDecisao({...base,dor:"11"})).not.toBeNull();
  expect(validarDecisao({...base,dor:"-1"})).not.toBeNull();
  expect(validarDecisao({...base,dor:"0"})).toBeNull();
  expect(dadosDecisao(base)["Justificativa"]).toBe(base.justificativa);
 });
});
