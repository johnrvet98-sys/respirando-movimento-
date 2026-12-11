import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, Field, NativeSelect, Empty, Pill, Modal } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { unwrap } from "@/lib/queries";
import { inventario, normalizarBusca, pontuarNDI } from "@/lib/assistente-clinico";
import { conteudos } from "@/lib/assistente-conteudos";
import { PrescricaoExercicios } from "@/components/PrescricaoExercicios";
import { DecisaoClinica } from "@/components/DecisaoClinica";
import { MapaCorporal } from "@/components/MapaCorporal";
import { MedidasClinicas } from "@/components/MedidasClinicas";
import { ExportarRegistro } from "@/components/ExportarRegistro";
import type { PacienteRow } from "@/integrations/supabase/types";

export const categorias = ["Protocolos","Conduta clínica","Guias rápidos","Decisão clínica","Exercícios","Testes especiais","Escalas clínicas","Materiais para pacientes"] as const;
export const regioes = ["Coluna","Ombro","Cotovelo","Punho e mão","Quadril","Joelho","Tornozelo e pé","Fraturas","Geral"];
const campos: Record<string,string[]> = {
  "Protocolos":["Patologia e indicação","Objetivos","Contraindicações","Fase aguda","Fase subaguda","Reabilitação","Retorno funcional","Critérios de progressão e alta"],
  "Conduta clínica":["Objetivo da sessão","Intervenções","Dosagem","Precauções","Reavaliação"],
  "Guias rápidos":["Contexto","Fazer","Evitar","Sinais de alerta","Encaminhamento"],
  "Decisão clínica":["Hipóteses","Dados de avaliação","Sinais de alerta","Alternativas","Justificativa"],
  "Exercícios":["Objetivo","Nível","Posição inicial","Execução","Séries","Repetições","Duração","Progressão","Precauções"],
  "Testes especiais":["Objetivo","Execução","Interpretação","Limitações","Contraindicações"],
  "Escalas clínicas":["Instrumento","Versão","Instruções","Pontuação","Interpretação","Licença"],
  "Materiais para pacientes":["Orientações","Cuidados","Exercícios domiciliares","Quando procurar ajuda"],
  "Mapa anatômico":["Região","Lateralidade","Localização","Sintomas","Intensidade","Observações"],
};
function Campos({ categoria, dados, setDados }: {categoria:string;dados:Record<string,string>;setDados:(d:Record<string,string>)=>void}) {
  return <div className="grid gap-3 sm:grid-cols-2">{(campos[categoria] ?? ["Observações"]).map(k=><Field key={k} label={k}><Textarea value={dados[k] ?? ""} onChange={e=>setDados({...dados,[k]:e.target.value})}/></Field>)}</div>;
}
export function BibliotecaClinica() {
  const me=useMe(); const qc=useQueryClient();
  const [categoria,setCategoria]=useState<string>(categorias[0]); const [regiao,setRegiao]=useState(""); const [busca,setBusca]=useState("");
  const [titulo,setTitulo]=useState(""); const [referencia,setReferencia]=useState(""); const [dados,setDados]=useState<Record<string,string>>({}); const [editId,setEditId]=useState<string|null>(null); const [busy,setBusy]=useState(false);
  const [revisaoId,setRevisaoId]=useState<string|null>(null);const [parecer,setParecer]=useState("");const [confirmado,setConfirmado]=useState(false);
  const podeRevisar=me.isClinico&&!!me.profissional?.ativo&&!!me.profissional?.registro?.trim();
  const q=useQuery({queryKey:["assistente-biblioteca"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_biblioteca").select("*").order("titulo"))});
  const catalogo=Object.entries(inventario[categoria]??{}).flatMap(([r,nomes])=>nomes.map(nome=>({r,nome}))).filter(x=>(!regiao||x.r===regiao)&&normalizarBusca(x.nome).includes(normalizarBusca(busca)));
  const lista=(q.data??[]).filter(x=>x.categoria===categoria && (!regiao||x.regiao===regiao) && normalizarBusca(x.titulo).includes(normalizarBusca(busca)));
  function limpar(){setTitulo("");setReferencia("");setDados({});setEditId(null);}
  async function salvar(){
    if(!titulo.trim()||!regiao||!Object.values(dados).some(v=>v.trim()))return void toast.error("Informe título, região e conteúdo.");
    setBusy(true);
    try { const row={categoria,regiao,titulo:titulo.trim(),conteudo:dados,referencia:referencia.trim()};
      const {error}=editId?await supabase.from("assistente_biblioteca").update(row).eq("id",editId).eq("estado","rascunho").select("id").single():await supabase.from("assistente_biblioteca").insert(row);
      if(error)throw error;limpar();await qc.invalidateQueries({queryKey:["assistente-biblioteca"]});toast.success("Rascunho salvo.");
    }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false);}
  }
  async function revisar(id:string) {
    if(!podeRevisar || !me.userId || busy || !confirmado || parecer.trim().length<30)return;
    const item=lista.find(x=>x.id===id);
    if(!item || item.estado!=="rascunho" || !item.referencia.trim())return void toast.error("Informe uma referência antes da revisão.");
    const conteudo=item.conteudo as Record<string,string>;
    if(!(campos[item.categoria]??[]).every(k=>typeof conteudo[k]==="string"&&conteudo[k].trim()))return void toast.error("Preencha todos os campos clínicos antes da aprovação.");
    setBusy(true);
    try {
      const {error}=await supabase.rpc("aprovar_ficha_clinica",{_id:id,_parecer:parecer.trim()});
      if(error)throw error;
      await Promise.all([qc.invalidateQueries({queryKey:["assistente-biblioteca"]}),qc.invalidateQueries({queryKey:["exercicios-validados"]}),qc.invalidateQueries({queryKey:["protocolos-validados"]}),qc.invalidateQueries({queryKey:["materiais-validados"]})]);setRevisaoId(null);setParecer("");setConfirmado(false);toast.success("Revisão registrada.");
    }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível registrar revisão.");}finally{setBusy(false);}
  }
  if(!me.isClinico)return null;
  return <div className="space-y-4">
    <Card><p className="text-sm text-muted-foreground">Biblioteca de autoria da clínica. Rascunhos não são recomendações validadas. Registre fontes e obtenha revisão profissional antes de aplicar conteúdo clínico.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-3"><Field label="Módulo"><NativeSelect value={categoria} onChange={e=>{setCategoria(e.target.value);limpar();}}>{categorias.map(x=><option key={x}>{x}</option>)}</NativeSelect></Field><Field label="Região"><NativeSelect value={regiao} onChange={e=>setRegiao(e.target.value)}><option value="">Todas</option>{regioes.map(x=><option key={x}>{x}</option>)}</NativeSelect></Field><Field label="Pesquisar"><Input value={busca} onChange={e=>setBusca(e.target.value)}/></Field></div></Card>
    <Card><h2 className="font-semibold">Catálogo editorial · {catalogo.length} tópicos</h2><p className="my-2 text-sm text-muted-foreground">Índice inicial para autoria e revisão. Os títulos não representam protocolos prontos. Os tópicos marcados com rascunho disponível incluem conteúdo inicial e referência. Selecione um para revisar e salvar no formulário.</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{catalogo.map(x=><Button key={x.r+":"+x.nome} variant="outline" className="h-auto justify-start whitespace-normal text-left" onClick={()=>{limpar();setRegiao(x.r);setTitulo(x.nome);const ficha=conteudos.find(y=>y.categoria===categoria&&y.regiao===x.r&&y.titulo===x.nome);if(ficha){setDados({...ficha.campos});setReferencia(ficha.referencia);}}}>{x.nome} · {x.r}{conteudos.some(y=>y.categoria===categoria&&y.regiao===x.r&&y.titulo===x.nome)?" · Rascunho disponível":""}</Button>)}</div></Card>
    <Modal open={!!revisaoId} onClose={()=>{if(!busy)setRevisaoId(null);}} title="Revisão científica e clínica" wide><div className="space-y-3"><p className="font-medium">{lista.find(x=>x.id===revisaoId)?.titulo}</p><p className="text-sm">Responsável: {me.profissional?.nome} · Registro: {me.profissional?.registro}</p><Field label="Parecer técnico (mínimo 30 caracteres)"><Textarea rows={7} disabled={busy} value={parecer} onChange={e=>setParecer(e.target.value)} placeholder="Fonte específica e seção consultada; população, indicação, contraindicações, limitações, licença e conclusão da revisão."/></Field><label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={confirmado} onChange={e=>setConfirmado(e.target.checked)}/>Declaro que sou profissional habilitado e conferi integralmente o conteúdo, a aplicabilidade das fontes, as contraindicações e a licença.</label><Button disabled={busy||!podeRevisar||!confirmado||parecer.trim().length<30} onClick={()=>{if(revisaoId)void revisar(revisaoId);}}>Aprovar ficha e registrar parecer</Button></div></Modal>
    {categoria==="Escalas clínicas" && <CalculadoraNDI />}
    {q.isError?<Empty>Não foi possível carregar a biblioteca. Confira a migração do banco.</Empty>:q.isLoading?<p>Carregando…</p>:lista.length===0?<Empty>Nenhum conteúdo cadastrado nesta categoria.</Empty>:lista.map(x=><Card key={x.id}><h3 className="font-semibold">{x.titulo}</h3><Pill>{x.estado} · {x.regiao}</Pill><dl className="mt-3 grid gap-3 sm:grid-cols-2">{Object.entries((x.conteudo??{}) as Record<string,string>).map(([k,v])=><div key={k}><dt className="text-xs font-semibold">{k}</dt><dd className="whitespace-pre-wrap text-sm">{String(v)}</dd></div>)}</dl><p className="mt-3 text-xs">Referência: {x.referencia||"Não informada"}</p>{x.estado==="rascunho"&&(me.isAdmin||x.created_by===me.userId)&&<Button variant="outline" className="mt-3" onClick={()=>{setEditId(x.id);setRegiao(x.regiao);setTitulo(x.titulo);setReferencia(x.referencia);setDados(x.conteudo as Record<string,string>);}}>Editar rascunho</Button>}{podeRevisar&&x.estado==="rascunho"&&<Button className="mt-3 ml-2" disabled={busy||!x.referencia.trim()} onClick={()=>{setRevisaoId(x.id);setParecer("");setConfirmado(false);}}>Registrar revisão profissional</Button>}{x.revisado_em&&<div className="mt-2 text-sm text-muted-foreground"><p>Revisão registrada em {new Date(x.revisado_em).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})} · Registro: {x.registro_revisor??"Não informado"}</p><p className="whitespace-pre-wrap">{x.parecer_revisao}</p></div>}</Card>)}
    <Card><h2 className="mb-4 font-semibold">{editId?"Editar rascunho":"Novo conteúdo"}</h2><div className="space-y-3"><Field label="Título"><Input value={titulo} onChange={e=>setTitulo(e.target.value)}/></Field><Campos categoria={categoria} dados={dados} setDados={setDados}/><Field label="Referência e licença"><Textarea value={referencia} onChange={e=>setReferencia(e.target.value)}/></Field><div className="flex gap-2"><Button disabled={busy} onClick={()=>void salvar()}>Salvar rascunho</Button><Button variant="ghost" onClick={limpar}>Limpar</Button></div></div></Card>
  </div>;
}
export function RegistrosAssistente({paciente}:{paciente:PacienteRow}) {
  const pacienteId=paciente.id;
  const me=useMe();const qc=useQueryClient();const [categoria,setCategoria]=useState("Protocolos");const [titulo,setTitulo]=useState("");const [dados,setDados]=useState<Record<string,string>>({});const [busy,setBusy]=useState(false);
  const [materialId,setMaterialId]=useState("");
  const materiais=useQuery({queryKey:["materiais-validados"],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_biblioteca").select("*").eq("categoria","Materiais para pacientes").eq("estado","validado").order("titulo"))});
  const q=useQuery({queryKey:["assistente-registros",pacienteId],enabled:me.isClinico,queryFn:()=>unwrap(supabase.from("assistente_registros").select("*").eq("paciente_id",pacienteId).order("created_at",{ascending:false}))});
  async function salvar(){if(materialId&&(materiais.isError||!materiais.data?.some(x=>x.id===materialId)))return void toast.error("Material revisado indisponível. Selecione novamente.");if(!titulo.trim()||!Object.values(dados).some(v=>v.trim()))return void toast.error("Preencha título e conteúdo.");setBusy(true);try{const {error}=await supabase.from("assistente_registros").insert({paciente_id:pacienteId,categoria,titulo:titulo.trim(),dados:materialId?{...dados,"Identificador da ficha revisada":materialId}:dados});if(error)throw error;setTitulo("");setDados({});setMaterialId("");await qc.invalidateQueries({queryKey:["assistente-registros",pacienteId]});toast.success("Registro salvo.");}catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false);}}
  if(!me.isClinico)return null;
  return <div className="space-y-4"><MapaCorporal pacienteId={pacienteId}/><MedidasClinicas pacienteId={pacienteId}/><DecisaoClinica pacienteId={pacienteId}/><PrescricaoExercicios pacienteId={pacienteId}/><Card><h2 className="font-semibold">Registro clínico complementar</h2><p className="my-2 text-sm text-muted-foreground">Registro manual pelo profissional, sem diagnóstico ou prescrição automática. Correções são novos registros.</p><div className="space-y-3"><Field label="Categoria"><NativeSelect value={categoria} onChange={e=>{setCategoria(e.target.value);setDados({});setTitulo("");setMaterialId("");}}>{[...categorias.filter(x=>x!=="Guias rápidos"),"Mapa anatômico"].map(x=><option key={x}>{x}</option>)}</NativeSelect></Field>{categoria==="Materiais para pacientes"&&<><Field label="Material revisado (opcional)"><NativeSelect disabled={busy||materiais.isError||materiais.isLoading} value={materialId} onChange={e=>{const id=e.target.value;setMaterialId(id);const f=materiais.data?.find(x=>x.id===id);setTitulo(f?.titulo??"");setDados(f?{...f.conteudo as Record<string,string>}:{});}}><option value="">Material personalizado</option>{(materiais.data??[]).map(x=><option key={x.id} value={x.id}>{x.titulo} · {x.regiao}</option>)}</NativeSelect></Field><p className="text-sm text-muted-foreground">Somente fichas aprovadas aparecem aqui. Revise e adapte o texto antes de registrar.</p>{materiais.isError&&<p className="text-sm">Biblioteca indisponível.</p>}</>}<Field label="Título"><Input value={titulo} onChange={e=>setTitulo(e.target.value)}/></Field><Campos categoria={categoria} dados={dados} setDados={setDados}/><Button disabled={busy} onClick={()=>void salvar()}>Registrar no paciente</Button></div></Card>{q.isError?<Empty>Não foi possível carregar os registros. Confira a migração.</Empty>:q.isLoading?<p>Carregando…</p>:(q.data??[]).length===0?<Empty>Sem registros complementares.</Empty>:(q.data??[]).map(x=><Card key={x.id}><h3 className="font-semibold">{x.titulo}</h3><p className="text-xs text-muted-foreground">{x.categoria} · {new Date(x.created_at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p><dl className="mt-3 grid gap-3 sm:grid-cols-2">{Object.entries(x.dados as Record<string,string>).map(([k,v])=><div key={k}><dt className="text-xs font-semibold">{k}</dt><dd className="whitespace-pre-wrap text-sm">{String(v)}</dd></div>)}</dl><ExportarRegistro registro={x} paciente={paciente}/></Card>)}</div>;
}

export function CalculadoraNDI() {
 const [respostas,setRespostas]=useState<(number|null)[]>(Array.from({length:10},()=>null));
 const resultado=pontuarNDI(respostas);
 return <Card><h2 className="font-semibold">NDI — cálculo de pontuação</h2><p className="my-2 text-sm text-muted-foreground">Transcreva os valores de uma versão autorizada do questionário Neck Disability Index. Esta ferramenta não contém o questionário nem interpreta o resultado. Exige as dez respostas completas.</p><div className="grid gap-3 sm:grid-cols-2">{respostas.map((v,i)=><Field key={i} label={"Item "+(i+1)}><NativeSelect value={v===null?"":String(v)} onChange={e=>setRespostas(prev=>prev.map((x,j)=>j===i?(e.target.value===""?null:Number(e.target.value)):x))}><option value="">Não informado</option>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</NativeSelect></Field>)}</div><p className="mt-4 font-semibold">{resultado?resultado.total+" / 50 · "+resultado.percentual+"%":"Preencha todos os itens para calcular."}</p><Button variant="outline" className="mt-3" onClick={()=>setRespostas(Array.from({length:10},()=>null))}>Limpar pontuação</Button></Card>;
}
