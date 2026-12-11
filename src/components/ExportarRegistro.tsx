import {useState} from "react";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {Modal,Field} from "@/components/kit";
import {Textarea} from "@/components/ui/textarea";
import {useSettings} from "@/lib/queries";
import {useMe} from "@/lib/session";
import {imprimir,paragrafos} from "@/lib/print";
import {normalizePhoneBR} from "@/lib/format";
import type {AssistenteRegistroRow,PacienteRow} from "@/integrations/supabase/types";

export function textoRegistro(r:AssistenteRegistroRow):string{
 const d=r.dados;
 if(!d||typeof d!=="object"||Array.isArray(d))return "";
 return Object.entries(d).filter(([,v])=>typeof v==="string"&&v.trim()).map(([k,v])=>k+": "+v).join("\n\n");
}
export function ExportarRegistro({registro,paciente}:{registro:AssistenteRegistroRow;paciente:PacienteRow}){
 const me=useMe();const {data:settings}=useSettings();
 const [aberto,setAberto]=useState(false),[mensagem,setMensagem]=useState("");
 const telefone=normalizePhoneBR(paciente.telefone_e164??paciente.telefone??"");
 const podeCompartilhar=!!telefone&&!!paciente.consentimento_whatsapp_at&&(registro.categoria==="Materiais para pacientes"||registro.categoria==="Exercícios");
 const texto=textoRegistro(registro);
 function pdf(){
 if(!me.isClinico||!settings)return;
 const data=new Date(registro.created_at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
 imprimir({titulo:registro.titulo,corpoHtml:paragrafos("Paciente: "+paciente.nome+"\nRegistro: "+data+"\nCategoria: "+registro.categoria+"\n\n"+texto),timbre:{clinica:settings.nome,subtitulo:settings.subtitulo,endereco:settings.endereco,telefone:settings.telefone}});
 }
 function compartilhar(){
 if(!me.isClinico||!podeCompartilhar||!mensagem.trim())return;
 if(!window.confirm("Confirma que este conteúdo pode ser compartilhado com o paciente e que o telefone está correto?"))return;
 // O profissional revisa e envia no WhatsApp; não há envio automático.
 window.open("https://wa.me/"+telefone+"?text="+encodeURIComponent(mensagem.trim()),"_blank","noopener,noreferrer");
 setAberto(false);toast.info("Revise e envie a mensagem no WhatsApp.");
 }
 if(!me.isClinico)return null;
 return <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!settings} onClick={pdf}>Imprimir / PDF</Button>{podeCompartilhar&&<Button variant="outline" size="sm" onClick={()=>{setMensagem("");setAberto(true);}}>Preparar WhatsApp</Button>}<Modal open={aberto} onClose={()=>setAberto(false)} title="Preparar mensagem ao paciente" wide><div className="space-y-3"><p className="text-sm text-muted-foreground">Destinatário: {paciente.nome} · {telefone}. Escreva somente as orientações necessárias. Nenhum dado do prontuário é incluído automaticamente.</p><Field label="Mensagem revisada"><Textarea rows={8} value={mensagem} onChange={e=>setMensagem(e.target.value)}/></Field><Button disabled={!mensagem.trim()||!podeCompartilhar} onClick={compartilhar}>Abrir WhatsApp</Button></div></Modal></div>;
}
