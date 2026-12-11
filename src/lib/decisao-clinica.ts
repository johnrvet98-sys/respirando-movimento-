// Registro estruturado do julgamento humano; não é um classificador diagnóstico.
export const regioesDecisao = ["Coluna","Ombro","Cotovelo","Punho e mão","Quadril","Joelho","Tornozelo e pé","Fraturas","Geral"] as const;
export type Triagem = "" | "nao_identificados" | "presentes" | "inconclusiva";
export type Destino = "" | "avaliacao_adicional" | "encaminhamento" | "urgencia" | "plano_individual";
export type Decisao = { regiao:string; lateralidade:string; sintomas:string; inicio:string; fatores:string; dor:string; triagem:Triagem; detalhesTriagem:string; testes:string; hipoteses:string; destino:Destino; justificativa:string; protocoloId:string; protocoloTitulo:string };
export const novaDecisao = ():Decisao => ({regiao:"",lateralidade:"",sintomas:"",inicio:"",fatores:"",dor:"",triagem:"",detalhesTriagem:"",testes:"",hipoteses:"",destino:"",justificativa:"",protocoloId:"",protocoloTitulo:""});
export const rotulosTriagem:Record<Triagem,string>={"":"Não registrada",nao_identificados:"Não identificados na avaliação realizada",presentes:"Sinais de alerta identificados",inconclusiva:"Triagem inconclusiva"};
export const rotulosDestino:Record<Destino,string>={"":"Não definido",avaliacao_adicional:"Avaliação adicional",encaminhamento:"Encaminhamento",urgencia:"Avaliação urgente",plano_individual:"Plano individual"};
export function permiteProtocolo(d:Decisao){return d.triagem==="nao_identificados"&&d.destino==="plano_individual";}
export function validarDecisao(d:Decisao):string|null{
 if(!d.regiao||!d.sintomas.trim()||!d.triagem||!d.detalhesTriagem.trim()||!d.destino||!d.justificativa.trim())return "Registre região, sintomas, triagem, decisão e justificativa.";
 if(d.dor!==""&&(!/^\d+$/.test(d.dor)||Number(d.dor)>10))return "Informe intensidade de dor de 0 a 10.";
 if(d.destino==="plano_individual"&&d.triagem!=="nao_identificados")return "Registre avaliação adicional ou encaminhamento quando a triagem não estiver concluída ou houver sinais de alerta.";
 if(d.protocoloId&&!permiteProtocolo(d))return "Remova o protocolo quando não houver indicação de plano individual.";
 return null;
}
export function dadosDecisao(d:Decisao):Record<string,string>{
 return {"Região":d.regiao,"Lateralidade":d.lateralidade,"Sintomas":d.sintomas,"Início e evolução":d.inicio,"Fatores associados":d.fatores,"Dor numérica (0–10)":d.dor,"Triagem":rotulosTriagem[d.triagem],"Achados da triagem":d.detalhesTriagem,"Testes e medidas":d.testes,"Hipóteses do profissional":d.hipoteses,"Decisão do profissional":rotulosDestino[d.destino],"Justificativa":d.justificativa,"Protocolo revisado":d.protocoloTitulo,"Identificador do protocolo":d.protocoloId};
}
