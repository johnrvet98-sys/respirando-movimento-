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
import { formatarPlano, validarPlano, type ExercicioPrescrito } from "@/lib/prescricao-exercicios";

const parametros = [["series","Séries"],["repeticoes","Repetições"],["duracao","Duração"],["frequencia","Frequência"],["carga","Carga"]] as const;
export function PrescricaoExercicios({pacienteId}:{pacienteId:string}) {
 const me=useMe();const qc=useQueryClient();
 const [titulo,setTitulo]=useState("Plano de exercícios");const [itens,setItens]=useState<ExercicioPrescrito[]>([]);
 const [escolha,setEscolha]=useState("");const [regiao,setRegiao]=useState("");const [busy,setBusy]=useState(false);
 const q=useQuery({queryKey:["exercicios-validados"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_biblioteca").select("*").eq("categoria","Exercícios").eq("estado","validado").order("titulo"))});
 const lista=q.data??[];
 function adicionar(personalizado:boolean){
  const f=lista.find(x=>x.id===escolha);
  if(!personalizado&&!f)return;
  const conteudo=f?.conteudo as Record<string,string>|undefined;
  setItens(prev=>[...prev,{id:crypto.randomUUID(),bibliotecaId:personalizado?null:f?.id??null,nome:personalizado?"":f?.titulo??"",regiao:personalizado?"":f?.regiao??"",series:"",repeticoes:"",duracao:"",frequencia:"",carga:"",orientacoes:personalizado?"":conteudo?.Execução??""}]);
  setEscolha("");
 }
 function editar(id:string,patch:Partial<ExercicioPrescrito>){setItens(prev=>prev.map(x=>x.id===id?{...x,...patch}:x));}
 async function salvar(){
  if(!me.isClinico||busy)return;
  const erro=validarPlano(titulo,itens);if(erro)return void toast.error(erro);
  if(itens.some(x=>x.bibliotecaId&&!lista.some(f=>f.id===x.bibliotecaId)))return void toast.error("Revise os exercícios da biblioteca antes de salvar.");
  setBusy(true);
  try{
   const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria:"Exercícios",titulo:titulo.trim(),dados:{"Plano":formatarPlano(itens)}});
   if(error)throw error;
   setItens([]);await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Plano registrado no prontuário.");
  }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar o plano.");}finally{setBusy(false);}
 }
 if(!me.isClinico)return null;
 return <Card className="space-y-4">
  <h2 className="font-semibold">Prescrição individual de exercícios</h2>
  <p className="text-sm text-muted-foreground">Escolha fichas revisadas ou descreva exercícios próprios. O fisioterapeuta define e confere todos os parâmetros; não há dosagem automática.</p>
  <Field label="Título do plano"><Input disabled={busy} value={titulo} onChange={e=>setTitulo(e.target.value)}/></Field>
  <div className="grid gap-3 sm:grid-cols-2"><Field label="Região"><NativeSelect disabled={busy} value={regiao} onChange={e=>{setRegiao(e.target.value);setEscolha("");}}><option value="">Todas</option>{[...new Set(lista.map(x=>x.regiao))].map(r=><option key={r}>{r}</option>)}</NativeSelect></Field>
  <Field label="Exercício revisado"><NativeSelect disabled={busy||q.isError||q.isLoading} value={escolha} onChange={e=>setEscolha(e.target.value)}><option value="">Selecione</option>{lista.filter(x=>!regiao||x.regiao===regiao).map(x=><option key={x.id} value={x.id}>{x.titulo}</option>)}</NativeSelect></Field></div>
  {q.isError&&<p className="text-sm text-muted-foreground">Biblioteca indisponível. Confira a migração.</p>}
  {!q.isLoading&&!q.isError&&!lista.length&&<p className="text-sm text-muted-foreground">Nenhum exercício revisado disponível.</p>}
  <div className="flex flex-wrap gap-2"><Button disabled={busy||!escolha} onClick={()=>adicionar(false)}>Adicionar da biblioteca</Button><Button disabled={busy} variant="outline" onClick={()=>adicionar(true)}>Exercício personalizado</Button></div>
  {itens.map((x,i)=><div key={x.id} className="space-y-3 rounded-xl border p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">Exercício {i+1}</h3><Button disabled={busy} variant="ghost" onClick={()=>setItens(prev=>prev.filter(y=>y.id!==x.id))}>Remover</Button></div>
  <div className="grid gap-3 sm:grid-cols-2"><Field label="Nome"><Input disabled={busy||!!x.bibliotecaId} value={x.nome} onChange={e=>editar(x.id,{nome:e.target.value})}/></Field><Field label="Região"><Input disabled={busy||!!x.bibliotecaId} value={x.regiao} onChange={e=>editar(x.id,{regiao:e.target.value})}/></Field>{parametros.map(([k,label])=><Field key={k} label={label}><Input disabled={busy} value={x[k]} onChange={e=>editar(x.id,{[k]:e.target.value})}/></Field>)}</div>
  <Field label="Orientações individualizadas e precauções"><Textarea disabled={busy} value={x.orientacoes} onChange={e=>editar(x.id,{orientacoes:e.target.value})}/></Field></div>)}
  <Button disabled={busy||!itens.length} onClick={()=>void salvar()}>Salvar plano no paciente</Button>
 </Card>;
}
