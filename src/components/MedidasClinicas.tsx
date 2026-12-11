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
import { mediaPSFS, velocidadeMarcha, medidaValida } from "@/lib/escalas-clinicas";

const instrumentos=["NDI","ODI","Escala numérica de dor","Força muscular 0–5","Amplitude de movimento (graus)","PSFS","Timed Up and Go (TUG)","Teste de caminhada de 10 metros","Teste de caminhada de 6 minutos","Sentar e levantar 5 vezes"] as const;
type Instrumento=typeof instrumentos[number];
export function MedidasClinicas({pacienteId}:{pacienteId:string}){
 const me=useMe(),qc=useQueryClient();
 const [tipo,setTipo]=useState<Instrumento>("Escala numérica de dor");
 const [valor,setValor]=useState(""),[local,setLocal]=useState(""),[obs,setObs]=useState(""),[versao,setVersao]=useState(""),[busy,setBusy]=useState(false);
 const [ndi,setNdi]=useState<(number|null)[]>(Array(10).fill(null));
 const resultado=pontuarNDI(ndi);
 const [atividades,setAtividades]=useState(["","",""]),[notas,setNotas]=useState<(number|null)[]>([null,null,null]),[distancia,setDistancia]=useState("");
 const questionario=tipo==="NDI"||tipo==="ODI",psfs=tipo==="PSFS",marcha=tipo==="Teste de caminhada de 10 metros";
 const media=mediaPSFS(notas),velocidade=velocidadeMarcha(Number(distancia),Number(valor));
 const q=useQuery({queryKey:["assistente-registros",pacienteId,"medidas"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_registros").select("*").eq("paciente_id",pacienteId).eq("categoria","Escalas clínicas").order("created_at",{ascending:false}))});
 function limpar(){setValor("");setLocal("");setObs("");setVersao("");setNdi(Array(10).fill(null));setAtividades(["","",""]);setNotas([null,null,null]);setDistancia("");}
 const limite=tipo==="Força muscular 0–5"?5:tipo==="Escala numérica de dor"?10:tipo==="Amplitude de movimento (graus)"?360:100000;
 const valido=questionario?!!resultado&&!!versao.trim():psfs?media!==null&&atividades.every(a=>a.trim())&&new Set(atividades.map(a=>a.trim().toLowerCase())).size===3&&!!versao.trim():marcha?velocidade!==null&&medidaValida(distancia,10,false,true)&&medidaValida(valor,100000,false,true)&&!!local.trim():medidaValida(valor,limite,tipo==="Força muscular 0–5"||tipo==="Escala numérica de dor",tipo==="Timed Up and Go (TUG)"||tipo==="Sentar e levantar 5 vezes")&&!!local.trim();
 async function salvar(){
 if(!me.isClinico||busy||!valido)return;
 setBusy(true);
 try{const dados:Record<string,string>=questionario&&resultado?{"Instrumento":tipo,"Versão autorizada":versao.trim(),"Respostas":ndi.join(", "),"Pontuação":String(resultado.total),"Percentual":String(resultado.percentual),"Observações":obs}:psfs&&media!==null?{"Instrumento":tipo,"Versão autorizada":versao.trim(),"Atividades e notas":atividades.map((a,i)=>a.trim()+": "+notas[i]).join("\n"),"Pontuação":media.toFixed(2),"Observações":obs}:marcha&&velocidade!==null?{"Instrumento":tipo,"Local e método de avaliação":local.trim(),"Distância cronometrada (m)":distancia,"Tempo (s)":valor,"Pontuação":velocidade.toFixed(3),"Unidade":"m/s","Observações":obs}:{"Instrumento":tipo,"Local e método de avaliação":local.trim(),"Pontuação":valor,"Unidade":tipo==="Amplitude de movimento (graus)"?"graus":tipo==="Teste de caminhada de 6 minutos"?"m":tipo==="Timed Up and Go (TUG)"||tipo==="Sentar e levantar 5 vezes"?"s":"pontos","Observações":obs};
 const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria:"Escalas clínicas",titulo:tipo,dados});if(error)throw error;limpar();await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Medida registrada.");
 }catch{toast.error("Não foi possível registrar a medida.");}finally{setBusy(false);}
 }
 if(!me.isClinico)return null;
 return <Card className="space-y-4"><h2 className="font-semibold">Escalas e medidas de evolução</h2><p className="text-sm text-muted-foreground">Registre medidas obtidas pelo profissional. Compare apenas resultados do mesmo instrumento, versão, região e método. Não há interpretação diagnóstica automática. Registre apenas testes concluídos e realizados com segurança; documente interrupções separadamente.</p>
 <Field label="Instrumento"><NativeSelect disabled={busy} value={tipo} onChange={e=>{setTipo(e.target.value as Instrumento);limpar();}}>{instrumentos.map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>
 {questionario?<><Field label="Versão autorizada utilizada"><Input disabled={busy} value={versao} onChange={e=>setVersao(e.target.value)}/></Field><div className="grid gap-2 sm:grid-cols-2">{ndi.map((v,i)=><Field key={i} label={"Item "+(i+1)}><NativeSelect disabled={busy} value={v===null?"":String(v)} onChange={e=>setNdi(a=>a.map((x,j)=>j===i?(e.target.value===""?null:Number(e.target.value)):x))}><option value="">Não informado</option>{[0,1,2,3,4,5].map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>)}</div><p className="font-medium">{resultado?resultado.total+" / 50 · "+resultado.percentual+"%":"Informe as dez respostas completas."}</p></>:psfs?<><Field label="Versão autorizada utilizada"><Input disabled={busy} value={versao} onChange={e=>setVersao(e.target.value)}/></Field>{atividades.map((a,i)=><div key={i} className="grid gap-2 sm:grid-cols-2"><Field label={"Atividade "+(i+1)}><Input disabled={busy} value={a} onChange={e=>setAtividades(old=>old.map((x,j)=>j===i?e.target.value:x))}/></Field><Field label="Nota (0–10)"><NativeSelect disabled={busy} value={notas[i]===null?"":String(notas[i])} onChange={e=>setNotas(old=>old.map((x,j)=>j===i?(e.target.value===""?null:Number(e.target.value)):x))}><option value="">Não informada</option>{Array.from({length:11},(_,n)=><option key={n}>{n}</option>)}</NativeSelect></Field></div>)}<p>{media===null?"Informe as três notas.":"Média: "+media.toFixed(2)+" / 10"}</p></>:<><Field label="Região, lado, posição e método"><Input disabled={busy} value={local} onChange={e=>setLocal(e.target.value)}/></Field>{marcha&&<Field label="Distância efetivamente cronometrada (m; até 10)"><Input type="number" min={0} max={10} step="any" disabled={busy} value={distancia} onChange={e=>setDistancia(e.target.value)}/></Field>}<Field label={marcha||tipo==="Timed Up and Go (TUG)"||tipo==="Sentar e levantar 5 vezes"?"Tempo em segundos":tipo==="Teste de caminhada de 6 minutos"?"Distância percorrida (m)":"Valor (0–"+limite+")"}><Input type="number" min={0} max={limite} step={tipo==="Força muscular 0–5"||tipo==="Escala numérica de dor"?1:"any"} disabled={busy} value={valor} onChange={e=>setValor(e.target.value)}/></Field>{marcha&&velocidade!==null&&<p>Velocidade: {velocidade.toFixed(3)} m/s</p>}</>}
 <Field label="Observações"><Textarea disabled={busy} value={obs} onChange={e=>setObs(e.target.value)}/></Field><Button disabled={busy||!valido} onClick={()=>void salvar()}>Salvar medida</Button>
 <h3 className="font-semibold">Histórico do instrumento</h3>{q.isError?<p className="text-sm">Histórico indisponível.</p>:q.isLoading?<p>Carregando…</p>:<div className="space-y-2">{(q.data??[]).filter(x=>x.titulo===tipo).map(x=>{const d=x.dados as Record<string,string>;return <div key={x.id} className="rounded-lg border p-3 text-sm"><p>{new Date(x.created_at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})} · {d.Pontuação??"—"} {d.Unidade??""}{d.Percentual?" ("+d.Percentual+"%)":""}</p><p className="text-muted-foreground">{d["Local e método de avaliação"]??d["Versão autorizada"]??""}</p></div>;})}</div>}</Card>;
}
