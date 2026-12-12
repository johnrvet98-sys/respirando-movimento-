import { useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { unwrap } from "@/lib/queries";
import { novaDecisao, regioesDecisao, rotulosTriagem, rotulosDestino, permiteProtocolo, validarDecisao, dadosDecisao, type Decisao, type Triagem, type Destino } from "@/lib/decisao-clinica";

const etapas=["Sintomas","Triagem","Avaliação","Decisão"];
export function DecisaoClinica({pacienteId}:{pacienteId:string}){
 const me=useMe();const qc=useQueryClient();
 const idDor=useId();
 const [d,setD]=useState(novaDecisao);const [etapa,setEtapa]=useState(0);const [busy,setBusy]=useState(false);
 const q=useQuery({queryKey:["protocolos-validados"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_biblioteca").select("*").eq("categoria","Protocolos").eq("estado","validado").order("titulo"))});
 const lista=(q.data??[]).filter(x=>x.regiao===d.regiao||x.regiao==="Geral");
 function alterar(p:Partial<Decisao>){setD(prev=>{const next={...prev,...p};if(!permiteProtocolo(next)||next.regiao!==prev.regiao){next.protocoloId="";next.protocoloTitulo="";}if(next.triagem!=="nao_identificados"&&next.destino==="plano_individual")next.destino="";return next;});}
 async function salvar(){
  if(!me.isClinico||busy)return;
  const erro=validarDecisao(d);if(erro)return void toast.error(erro);
  if(d.protocoloId&&(q.isError||!lista.some(x=>x.id===d.protocoloId)))return void toast.error("Protocolo indisponível. Revise a seleção.");
  setBusy(true);
  try{
   const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria:"Decisão clínica",titulo:"Raciocínio clínico — "+d.regiao,dados:dadosDecisao(d)});
   if(error)throw error;
   setD(novaDecisao());setEtapa(0);await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Decisão registrada no prontuário.");
  }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false);}
 }
 if(!me.isClinico)return null;
 return <Card className="space-y-4">
 <h2 className="font-semibold">Decisão clínica interativa</h2>
 <p className="text-sm text-muted-foreground">Documente seu raciocínio. Esta ferramenta não diagnostica, não realiza triagem autônoma e não determina tratamento ou urgência. Ausência de sinais identificados não exclui doença grave.</p>
 <div className="flex flex-wrap gap-2" aria-label="Etapas">{etapas.map((s,i)=><Button key={s} disabled={busy} variant={i===etapa?"default":"outline"} onClick={()=>setEtapa(i)}>{i+1}. {s}</Button>)}</div>
 <fieldset disabled={busy} className="space-y-3">
 {etapa===0&&<>
 <div className="grid gap-3 sm:grid-cols-2"><Field label="Região"><NativeSelect value={d.regiao} onChange={e=>alterar({regiao:e.target.value})}><option value="">Selecione</option>{regioesDecisao.map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>
 <Field label="Lateralidade"><NativeSelect value={d.lateralidade} onChange={e=>alterar({lateralidade:e.target.value})}>{["","Direita","Esquerda","Bilateral","Central","Não aplicável"].map(x=><option key={x} value={x}>{x||"Selecione"}</option>)}</NativeSelect></Field></div>
 <Field label="Sintomas e queixa"><Textarea value={d.sintomas} onChange={e=>alterar({sintomas:e.target.value})}/></Field>
 <Field label="Início e evolução"><Textarea value={d.inicio} onChange={e=>alterar({inicio:e.target.value})}/></Field>
 <Field label="Fatores associados, agravantes e atenuantes"><Textarea value={d.fatores} onChange={e=>alterar({fatores:e.target.value})}/></Field>
 <div className="space-y-2 rounded-lg border p-3">
   <div className="flex flex-wrap items-center justify-between gap-2">
     <label htmlFor={idDor} className="text-sm font-medium">Intensidade numérica da dor (opcional)</label>
     <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
       {d.dor === "" ? "Não registrada" : d.dor + "/10"}
     </span>
   </div>
   <input
     id={idDor}
     type="range"
     min={0}
     max={10}
     step={1}
     value={d.dor || "0"}
     aria-valuetext={d.dor === "" ? "Não registrada" : d.dor + " de 10"}
     onChange={(event) => alterar({ dor: event.target.value })}
     className="h-8 w-full cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
   />
   <div className="flex justify-between text-xs text-muted-foreground">
     <span>0 · Sem dor</span>
     <span>10 · Dor máxima</span>
   </div>
   {d.dor === ""
     ? <Button type="button" variant="outline" size="sm" onClick={() => alterar({ dor: "0" })}>Registrar 0/10</Button>
     : <Button type="button" variant="ghost" size="sm" onClick={() => alterar({ dor: "" })}>Limpar intensidade</Button>}
 </div>
 </>}
 {etapa===1&&<>
 <Field label="Resultado da triagem profissional"><NativeSelect value={d.triagem} onChange={e=>alterar({triagem:e.target.value as Triagem})}>{Object.entries(rotulosTriagem).map(([k,v])=><option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
 <Field label="Achados, sinais investigados e limitações da triagem"><Textarea value={d.detalhesTriagem} onChange={e=>alterar({detalhesTriagem:e.target.value})}/></Field>
 {(d.triagem==="presentes"||d.triagem==="inconclusiva")&&<p role="alert" className="rounded-md border p-3 text-sm font-medium">Há sinais registrados ou incerteza. O plano de tratamento fica indisponível neste formulário. Avalie a necessidade de encaminhamento ou atendimento urgente conforme o quadro.</p>}
 </>}
 {etapa===2&&<>
 <Field label="Resultados de testes especiais, medidas e exame físico"><Textarea value={d.testes} onChange={e=>alterar({testes:e.target.value})}/></Field>
 <Field label="Hipóteses e diagnósticos diferenciais do profissional"><Textarea value={d.hipoteses} onChange={e=>alterar({hipoteses:e.target.value})}/></Field>
 </>}
 {etapa===3&&<>
 <Field label="Decisão do profissional"><NativeSelect value={d.destino} onChange={e=>alterar({destino:e.target.value as Destino})}>{Object.entries(rotulosDestino).filter(([k])=>k!=="plano_individual"||d.triagem==="nao_identificados").map(([k,v])=><option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
 <Field label="Justificativa e próximos passos"><Textarea value={d.justificativa} onChange={e=>alterar({justificativa:e.target.value})}/></Field>
 {permiteProtocolo(d)&&<Field label="Protocolo revisado (opcional)"><NativeSelect disabled={q.isLoading||q.isError} value={d.protocoloId} onChange={e=>alterar({protocoloId:e.target.value,protocoloTitulo:lista.find(x=>x.id===e.target.value)?.titulo??""})}><option value="">Nenhum</option>{lista.map(x=><option key={x.id} value={x.id}>{x.titulo}</option>)}</NativeSelect></Field>}
 {permiteProtocolo(d)&&q.isError&&<p className="text-sm">Biblioteca indisponível. Confira a migração.</p>}
 {permiteProtocolo(d)&&!q.isError&&!q.isLoading&&!lista.length&&<p className="text-sm">Nenhum protocolo revisado para esta região.</p>}
 </>}
 </fieldset>
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy||etapa===0} onClick={()=>setEtapa(i=>i-1)}>Anterior</Button>{etapa<3?<Button disabled={busy} onClick={()=>setEtapa(i=>i+1)}>Próxima</Button>:<Button disabled={busy} onClick={()=>void salvar()}>Registrar decisão</Button>}</div>
 </Card>;
}
