import {useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {toast} from "sonner";
import {Card,Field,NativeSelect} from "@/components/kit";
import {Button} from "@/components/ui/button";
import {Textarea} from "@/components/ui/textarea";
import {supabase} from "@/integrations/supabase/client";
import {useMe} from "@/lib/session";
type Vista="Anterior"|"Posterior";
const pontos=[["Cabeça",100,30],["Pescoço",100,62],["Ombro",62,83],["Ombro",138,83],["Tórax",100,100],["Cotovelo",43,137],["Cotovelo",157,137],["Abdome",100,150],["Punho",30,183],["Punho",170,183],["Quadril",78,193],["Quadril",122,193],["Joelho",77,260],["Joelho",123,260],["Tornozelo",74,320],["Tornozelo",126,320]] as const;
export function MapaCorporal({pacienteId}:{pacienteId:string}){
 const me=useMe(),qc=useQueryClient();
 const [vista,setVista]=useState<Vista>("Anterior"),[selecionados,setSelecionados]=useState<string[]>([]),[dor,setDor]=useState(""),[sintomas,setSintomas]=useState(""),[busy,setBusy]=useState(false);
 function nome(p:typeof pontos[number]){
 const [n,x]=p;const reg=vista==="Posterior"&&n==="Tórax"?"Dorso torácico":vista==="Posterior"&&n==="Abdome"?"Lombar":n;
 return vista+" · "+reg+(x===100?" · Central":" · "+((vista==="Anterior"?x<100:x>100)?"Direita":"Esquerda"));
 }
 function alternar(s:string){setSelecionados(a=>a.includes(s)?a.filter(x=>x!==s):[...a,s]);}
 async function salvar(){if(busy||!me.isClinico||!selecionados.length||dor===""||!sintomas.trim())return;setBusy(true);try{const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria:"Mapa anatômico",titulo:"Mapa corporal de sintomas",dados:{"Locais":selecionados.join("\n"),"Intensidade global (0–10)":dor,"Sintomas":sintomas.trim()}});if(error)throw error;setSelecionados([]);setDor("");setSintomas("");await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Mapa registrado.");}catch{toast.error("Não foi possível salvar o mapa.");}finally{setBusy(false);}}
 if(!me.isClinico)return null;
 return <Card className="space-y-4"><h2 className="font-semibold">Mapa corporal interativo</h2><p className="text-sm text-muted-foreground">Representação esquemática 2D para localização de sintomas, não exame anatômico ou diagnóstico. Direita e esquerda referem-se ao paciente.</p><div className="flex gap-2">{(["Anterior","Posterior"] as const).map(v=><Button key={v} variant={vista===v?"default":"outline"} disabled={busy} onClick={()=>setVista(v)}>{v}</Button>)}</div>
 <div className="grid gap-4 md:grid-cols-2"><svg viewBox="0 0 200 355" className="mx-auto w-full max-w-56 text-rm-gray" aria-label={"Vista "+vista}><g fill="currentColor" opacity=".18" stroke="currentColor" strokeWidth="2"><ellipse cx="100" cy="29" rx="22" ry="25"/><path d="M89 52 H111 L115 70 Q145 70 151 91 L174 186 L158 191 L133 115 L129 178 L132 220 L140 331 L115 331 L100 224 L85 331 L60 331 L68 220 L71 178 L67 115 L42 191 L26 186 L49 91 Q55 70 85 70 Z"/></g>{pontos.map(p=>{const s=nome(p);return <circle key={s} cx={p[1]} cy={p[2]} r="9" fill={selecionados.includes(s)?"#dc2626":"#0784CC"} stroke="white" strokeWidth="2" role="button" aria-label={s} aria-pressed={selecionados.includes(s)} tabIndex={busy?-1:0} onClick={()=>!busy&&alternar(s)} onKeyDown={e=>{if(!busy&&(e.key==="Enter"||e.key===" ")){e.preventDefault();alternar(s);}}} className="cursor-pointer"/>;})}</svg><div className="space-y-2"><h3 className="text-sm font-semibold">Selecionados</h3>{selecionados.length?selecionados.map(s=><Button key={s} disabled={busy} variant="outline" className="h-auto w-full justify-start whitespace-normal" onClick={()=>alternar(s)}>{s} ×</Button>):<p className="text-sm">Selecione pontos na figura.</p>}<details><summary className="cursor-pointer text-sm">Selecionar por lista</summary>{pontos.map(p=><label key={nome(p)} className="block text-sm"><input type="checkbox" disabled={busy} checked={selecionados.includes(nome(p))} onChange={()=>alternar(nome(p))}/> {nome(p)}</label>)}</details></div></div>
 <Field label="Intensidade global da dor (0–10)"><NativeSelect disabled={busy} value={dor} onChange={e=>setDor(e.target.value)}><option value="">Selecione</option>{Array.from({length:11},(_,i)=><option key={i}>{i}</option>)}</NativeSelect></Field><Field label="Características, localização detalhada e observações"><Textarea disabled={busy} value={sintomas} onChange={e=>setSintomas(e.target.value)}/></Field><Button disabled={busy||!selecionados.length||dor===""||!sintomas.trim()} onClick={()=>void salvar()}>Salvar mapa no prontuário</Button></Card>;
}
