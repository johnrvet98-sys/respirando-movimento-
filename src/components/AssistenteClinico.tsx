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
export type CategoriaClinica = (typeof categorias)[number];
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
export function BibliotecaClinica({
  categoria,
  regiaoInicial = "",
  topicoInicial = "",
}: {
  categoria: CategoriaClinica;
  regiaoInicial?: string;
  topicoInicial?: string;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const [filtroRegiao, setFiltroRegiao] = useState(regiaoInicial);
  const [busca, setBusca] = useState(topicoInicial);
  const [rascunho, setRascunho] = useState<EditorClinico | null>(null);
  const [revisao, setRevisao] = useState<{ id: string; titulo: string } | null>(null);
  const [parecer, setParecer] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [busy, setBusy] = useState(false);

  const podeRevisar = me.isClinico && !!me.profissional?.ativo && !!me.profissional?.registro?.trim();
  const q = useQuery({
    queryKey: ["assistente-biblioteca"],
    enabled: me.isClinico,
    queryFn: () => unwrap(supabase.from("assistente_biblioteca").select("*").order("titulo")),
  });
  const termo = normalizarBusca(busca);
  const correspondeAoFiltro = (regiao: string, titulo: string) =>
    (!filtroRegiao || regiao === filtroRegiao) && normalizarBusca(titulo).includes(termo);
  const catalogo = Object.entries(inventario[categoria] ?? {}).flatMap(([regiao, nomes]) =>
    nomes.filter((nome) => correspondeAoFiltro(regiao, nome)).map((titulo) => ({
      regiao,
      titulo,
      ficha: conteudos.find((ficha) =>
        ficha.categoria === categoria && ficha.regiao === regiao && ficha.titulo === titulo),
    })),
  );
  const lista = (q.data ?? []).filter(
    (ficha) => ficha.categoria === categoria && correspondeAoFiltro(ficha.regiao, ficha.titulo),
  );

  async function salvar() {
    if (!rascunho || busy) return;
    const { id, regiao, titulo, referencia, dados } = rascunho;
    if (!titulo.trim() || !regiao || !Object.values(dados).some((valor) => valor.trim())) {
      toast.error("Informe título, região e conteúdo.");
      return;
    }

    setBusy(true);
    try {
      const row = { categoria, regiao, titulo: titulo.trim(), conteudo: dados, referencia: referencia.trim() };
      const { error } = id
        ? await supabase.from("assistente_biblioteca").update(row).eq("id", id).eq("estado", "rascunho").select("id").single()
        : await supabase.from("assistente_biblioteca").insert(row);
      if (error) throw error;
      setRascunho(null);
      await qc.invalidateQueries({ queryKey: ["assistente-biblioteca"] });
      toast.success("Rascunho salvo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function revisar() {
    if (!revisao || !podeRevisar || !me.userId || busy || !confirmado || parecer.trim().length < 30) return;
    const item = lista.find((ficha) => ficha.id === revisao.id);
    if (!item || item.estado !== "rascunho" || !item.referencia.trim()) {
      toast.error("Informe uma referência antes da revisão.");
      return;
    }
    const conteudo = item.conteudo as Record<string, string>;
    if (!(campos[item.categoria] ?? []).every((campo) => typeof conteudo[campo] === "string" && conteudo[campo].trim())) {
      toast.error("Preencha todos os campos clínicos antes da aprovação.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.rpc("aprovar_ficha_clinica", {
        _id: revisao.id,
        _parecer: parecer.trim(),
      });
      if (error) throw error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["assistente-biblioteca"] }),
        qc.invalidateQueries({ queryKey: ["exercicios-validados"] }),
        qc.invalidateQueries({ queryKey: ["protocolos-validados"] }),
        qc.invalidateQueries({ queryKey: ["materiais-validados"] }),
      ]);
      setRevisao(null);
      toast.success("Revisão registrada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível registrar revisão.");
    } finally {
      setBusy(false);
    }
  }

  if (!me.isClinico) return null;

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Região">
            <NativeSelect value={filtroRegiao} onChange={(event) => setFiltroRegiao(event.target.value)}>
              <option value="">Todas</option>
              {regioes.map((regiao) => <option key={regiao}>{regiao}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Pesquisar neste módulo">
            <Input type="search" value={busca} onChange={(event) => setBusca(event.target.value)} />
          </Field>
          <Button onClick={() => setRascunho({ regiao: filtroRegiao, titulo: "", referencia: "", dados: {} })}>
            Novo rascunho
          </Button>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold">Catálogo editorial</h2>
        <p className="my-2 text-sm text-muted-foreground">
          As fichas do catálogo são rascunhos para revisão profissional.
        </p>
        {catalogo.length === 0 ? (
          <Empty>Nenhum tópico para estes filtros.</Empty>
        ) : (
          <div className="mt-3 space-y-2">
            {catalogo.map(({ regiao, titulo, ficha }) => (
              <details
                key={JSON.stringify([regiao, titulo])}
                open={titulo === topicoInicial && regiao === regiaoInicial ? true : undefined}
                className="rounded-lg border"
              >
                <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
                  {titulo}
                  <span className="ml-2 font-normal text-muted-foreground">· {regiao}</span>
                </summary>
                <div className="space-y-3 border-t p-4">
                  {ficha && (
                    <>
                      <Pill className="bg-muted text-muted-foreground">Rascunho editorial</Pill>
                      <CamposFicha conteudo={ficha.campos} />
                      <p className="break-words text-xs text-muted-foreground">Referência · {ficha.referencia}</p>
                    </>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => setRascunho({
                      regiao,
                      titulo,
                      referencia: ficha?.referencia ?? "",
                      dados: { ...ficha?.campos },
                    })}
                  >
                    Abrir no editor de rascunhos
                  </Button>
                </div>
              </details>
            ))}
          </div>
        )}
      </Card>

      {categoria === "Escalas clínicas" && <CalculadoraNDI />}

      <section aria-labelledby="fichas-da-clinica" className="space-y-3">
        <h2 id="fichas-da-clinica" className="font-semibold">Fichas da clínica</h2>
        {q.isError ? <Empty>Não foi possível carregar as fichas. Confira a migração do banco.</Empty>
          : q.isLoading ? <p role="status">Carregando…</p>
          : lista.length === 0 ? <Empty>Nenhuma ficha da clínica para estes filtros.</Empty>
          : lista.map((item) => (
            <details key={item.id} className="card-elegant">
              <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-ring">
                {item.titulo}
                <Pill className="ml-2 bg-muted text-muted-foreground">{item.estado} · {item.regiao}</Pill>
              </summary>
              <div className="space-y-3 border-t p-4">
                <CamposFicha conteudo={item.conteudo as Record<string, string>} />
                <p className="break-words text-xs text-muted-foreground">Referência · {item.referencia || "Não informada"}</p>
                {item.estado === "rascunho" && (
                  <div className="flex flex-wrap gap-2">
                    {(me.isAdmin || item.created_by === me.userId) && (
                      <Button variant="outline" onClick={() => setRascunho({
                        id: item.id,
                        regiao: item.regiao,
                        titulo: item.titulo,
                        referencia: item.referencia,
                        dados: item.conteudo as Record<string, string>,
                      })}>
                        Editar rascunho
                      </Button>
                    )}
                    {podeRevisar && (
                      <Button disabled={busy || !item.referencia.trim()} onClick={() => {
                        setRevisao({ id: item.id, titulo: item.titulo });
                        setParecer("");
                        setConfirmado(false);
                      }}>
                        Registrar revisão profissional
                      </Button>
                    )}
                  </div>
                )}
                {item.revisado_em && (
                  <div className="text-sm text-muted-foreground">
                    <p>Revisão registrada em {new Date(item.revisado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Registro {item.registro_revisor ?? "não informado"}</p>
                    <p className="whitespace-pre-wrap">{item.parecer_revisao}</p>
                  </div>
                )}
              </div>
            </details>
          ))}
      </section>

      <Modal open={!!rascunho} onClose={() => { if (!busy) setRascunho(null); }} title={rascunho?.id ? "Editar rascunho" : "Novo rascunho"} wide>
        {rascunho && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
            <fieldset disabled={busy} className="space-y-3">
              <Field label="Região">
                <NativeSelect required value={rascunho.regiao} onChange={(event) => setRascunho({ ...rascunho, regiao: event.target.value })}>
                  <option value="">Selecione a região</option>
                  {rascunho.regiao && !regioes.includes(rascunho.regiao) && <option>{rascunho.regiao}</option>}
                  {regioes.map((regiao) => <option key={regiao}>{regiao}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Título">
                <Input required value={rascunho.titulo} onChange={(event) => setRascunho({ ...rascunho, titulo: event.target.value })} />
              </Field>
              <Campos categoria={categoria} dados={rascunho.dados} setDados={(dados) => setRascunho({ ...rascunho, dados })} />
              <Field label="Referência e licença">
                <Textarea value={rascunho.referencia} onChange={(event) => setRascunho({ ...rascunho, referencia: event.target.value })} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">Salvar rascunho</Button>
                <Button type="button" variant="outline" onClick={() => setRascunho(null)}>Cancelar</Button>
              </div>
            </fieldset>
          </form>
        )}
      </Modal>

      <Modal open={!!revisao} onClose={() => { if (!busy) setRevisao(null); }} title="Revisão científica e clínica" wide>
        <div className="space-y-3">
          <p className="font-medium">{revisao?.titulo}</p>
          <p className="text-sm">Responsável · {me.profissional?.nome} · Registro {me.profissional?.registro}</p>
          <Field label="Parecer técnico (mínimo 30 caracteres)">
            <Textarea rows={7} disabled={busy} value={parecer} onChange={(event) => setParecer(event.target.value)} placeholder="Fonte específica e seção consultada, população, indicação, contraindicações, limitações, licença e conclusão da revisão." />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" disabled={busy} checked={confirmado} onChange={(event) => setConfirmado(event.target.checked)} />
            Declaro que sou profissional habilitado e conferi integralmente o conteúdo, a aplicabilidade das fontes, as contraindicações e a licença.
          </label>
          <Button disabled={busy || !podeRevisar || !confirmado || parecer.trim().length < 30} onClick={() => void revisar()}>
            Aprovar ficha e registrar parecer
          </Button>
        </div>
      </Modal>
    </div>
  );
}

type EditorClinico = {
  id?: string;
  regiao: string;
  titulo: string;
  referencia: string;
  dados: Record<string, string>;
};

function CamposFicha({ conteudo }: { conteudo: Record<string, string> }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {Object.entries(conteudo ?? {}).map(([campo, valor]) => (
        <div key={campo} className="rounded-lg bg-muted/60 p-3">
          <dt className="mb-1 text-xs font-semibold">{campo}</dt>
          <dd className="break-words whitespace-pre-wrap text-sm">{String(valor)}</dd>
        </div>
      ))}
    </dl>
  );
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
