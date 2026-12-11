import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, Field, NativeSelect } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { unwrap } from "@/lib/queries";
import { pontuarNDI } from "@/lib/assistente-clinico";

const instrumentos=["NDI","Escala numérica de dor","Força muscular 0–5","Amplitude de movimento (graus)"] as const;
type Instrumento=typeof instrumentos[number];
export function MedidasClinicas({pacienteId}:{pacienteId:string}){
 const me=useMe(),qc=useQueryClient();
 const [tipo,setTipo]=useState<Instrumento>("Escala numérica de dor");
 const [valor,setValor]=useState(""),[local,setLocal]=useState(""),[obs,setObs]=useState(""),[versao,setVersao]=useState(""),[busy,setBusy]=useState(false);
 const [ndi,setNdi]=useState<(number|null)[]>(Array(10).fill(null));
 const resultado=pontuarNDI(ndi);
 const q=useQuery({queryKey:["assistente-registros",pacienteId,"medidas"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_registros").select("*").eq("paciente_id",pacienteId).eq("categoria","Escalas clínicas").order("created_at",{ascending:false}))});
 function limpar(){setValor("");setLocal("");setObs("");setVersao("");setNdi(Array(10).fill(null));}
 const n=Number(valor),limite=tipo==="Força muscular 0–5"?5:tipo==="Escala numérica de dor"?10:360;
 const valido=tipo==="NDI"?!!resultado&&!!versao.trim():!!valor.trim()&&Number.isFinite(n)&&n>=0&&n<=limite&&(tipo==="Amplitude de movimento (graus)"||Number.isInteger(n))&&!!local.trim();
 async function salvar(){
 if(!me.isClinico||busy||!valido)return;
 setBusy(true);
 try{const dados:Record<string,string>=tipo==="NDI"&&resultado?{"Instrumento":tipo,"Versão autorizada":versao.trim(),"Respostas":ndi.join(", "),"Pontuação":String(resultado.total),"Percentual":String(resultado.percentual),"Observações":obs}:{"Instrumento":tipo,"Local e método de avaliação":local.trim(),"Pontuação":valor,"Observações":obs};
 const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria:"Escalas clínicas",titulo:tipo,dados});if(error)throw error;limpar();await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Medida registrada.");
 }catch{toast.error("Não foi possível registrar a medida.");}finally{setBusy(false);}
 }
 if(!me.isClinico)return null;
 return <Card className="space-y-4"><h2 className="font-semibold">Escalas e medidas de evolução</h2><p className="text-sm text-muted-foreground">Registre medidas obtidas pelo profissional. Compare apenas resultados do mesmo instrumento, versão, região e método. Não há interpretação diagnóstica automática.</p>
 <Field label="Instrumento"><NativeSelect disabled={busy} value={tipo} onChange={e=>{setTipo(e.target.value as Instrumento);limpar();}}>{instrumentos.map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>
 {tipo==="NDI"?<><Field label="Versão autorizada utilizada"><Input disabled={busy} value={versao} onChange={e=>setVersao(e.target.value)}/></Field><div className="grid gap-2 sm:grid-cols-2">{ndi.map((v,i)=><Field key={i} label={"Item "+(i+1)}><NativeSelect disabled={busy} value={v===null?"":String(v)} onChange={e=>setNdi(a=>a.map((x,j)=>j===i?(e.target.value===""?null:Number(e.target.value)):x))}><option value="">Não informado</option>{[0,1,2,3,4,5].map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>)}</div><p className="font-medium">{resultado?resultado.total+" / 50 · "+resultado.percentual+"%":"Informe as dez respostas completas."}</p></>:<><Field label="Região, lado, posição e método"><Input disabled={busy} value={local} onChange={e=>setLocal(e.target.value)}/></Field><Field label={"Valor (0–"+limite+")"}><Input type="number" min={0} max={limite} step={tipo==="Amplitude de movimento (graus)"?"any":1} disabled={busy} value={valor} onChange={e=>setValor(e.target.value)}/></Field></>}
 <Field label="Observações"><Textarea disabled={busy} value={obs} onChange={e=>setObs(e.target.value)}/></Field><Button disabled={busy||!valido} onClick={()=>void salvar()}>Salvar medida</Button>
 <h3 className="font-semibold">Histórico do instrumento</h3>{q.isError?<p className="text-sm">Histórico indisponível.</p>:q.isLoading?<p>Carregando…</p>:<div className="space-y-2">{(q.data??[]).filter(x=>x.titulo===tipo).map(x=>{const d=x.dados as Record<string,string>;return <div key={x.id} className="rounded-lg border p-3 text-sm"><p>{new Date(x.created_at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})} · {d.Pontuação??"—"}{d.Percentual?" ("+d.Percentual+"%)":""}</p><p className="text-muted-foreground">{d["Local e método de avaliação"]??d["Versão autorizada"]??""}</p></div>;})}</div>}</Card>;
}
