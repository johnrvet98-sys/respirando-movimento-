import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, FileUp, Loader2, Sparkles, TriangleAlert, UserCheck, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/session";
import { errMsg, normalizePhoneBR, todayISO } from "@/lib/format";
import { ACEITOS, lerPlanilha, prepararArquivo } from "@/lib/importar-arquivo";
import { lerFichaComIA } from "@/lib/importacao.functions";
import {
  encontrarModelo,
  encontrarPaciente,
  montarAvaliacao,
  montarNovoModelo,
  normalizar,
  pacientesDaPlanilha,
  paraDataISO,
  parseEstrutura,
  type PacienteImportado,
} from "@/lib/importacao";
import { enviarArquivo } from "@/lib/storage";
import { Modal, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";

type Item = { chave: string; arquivo: File; p: PacienteImportado; marcado: boolean };
type Leitura = { nome: string; status: "fila" | "lendo" | "ok" | "erro"; detalhe?: string };

type PacienteDb = { id: string; nome: string; cpf: string | null; telefone_e164: string | null; data_nascimento: string | null; [k: string]: unknown };
type ModeloDb = { id: string; nome: string; estrutura: unknown; ativo: boolean };

async function carregarBase() {
  const [p, m] = await Promise.all([
    supabase.from("pacientes").select("id, nome, cpf, telefone_e164, data_nascimento, email, endereco, sexo, profissao, contato_emergencia, observacoes, telefone").limit(10000),
    supabase.from("avaliacao_modelos").select("id, nome, estrutura, ativo"),
  ]);
  if (p.error) throw p.error;
  if (m.error) throw m.error;
  return { pacientes: (p.data ?? []) as PacienteDb[], modelos: (m.data ?? []) as ModeloDb[] };
}

export function ImportarFichasModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [etapa, setEtapa] = useState<"escolher" | "lendo" | "revisar" | "salvando" | "pronto">("escolher");
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [itens, setItens] = useState<Item[]>([]);
  const [base, setBase] = useState<{ pacientes: PacienteDb[]; modelos: ModeloDb[] } | null>(null);
  const [progresso, setProgresso] = useState("");
  const [verTodos, setVerTodos] = useState(false);
  const [resumo, setResumo] = useState<{ novos: number; atualizados: number; avaliacoes: number; modelosNovos: string[]; erros: string[] } | null>(null);

  function fechar() {
    if (etapa === "lendo" || etapa === "salvando") return;
    setEtapa("escolher");
    setLeituras([]);
    setItens([]);
    setResumo(null);
    onClose();
  }

  async function ler(files: File[]) {
    if (!files.length) return;
    setEtapa("lendo");
    setLeituras(files.map((f) => ({ nome: f.name, status: "fila" })));
    const encontrados: Item[] = [];
    try {
      setBase(await carregarBase());
    } catch (e) {
      toast.error(errMsg(e));
      setEtapa("escolher");
      return;
    }
    for (const [i, f] of files.entries()) {
      const marcar = (l: Partial<Leitura>) => setLeituras((ls) => ls.map((x, j) => (j === i ? { ...x, ...l } : x)));
      marcar({ status: "lendo" });
      try {
        // Planilha de cadastro (nome, CPF, telefone…): lida direto pelas colunas, sem IA.
        const abas = await lerPlanilha(f).catch(() => null);
        const daPlanilha = abas ? pacientesDaPlanilha(abas, f.name) : null;
        if (daPlanilha) {
          daPlanilha.forEach((p, j) => encontrados.push({ chave: `${i}-p-${j}`, arquivo: f, p, marcado: true }));
          marcar({ status: daPlanilha.length ? "ok" : "erro", detalhe: daPlanilha.length ? `${daPlanilha.length} paciente(s) na planilha` : "planilha sem pacientes" });
          continue;
        }
        const partes = await prepararArquivo(f);
        let n = 0;
        for (const [k, parte] of partes.entries()) {
          if (partes.length > 1) marcar({ detalhe: `parte ${k + 1} de ${partes.length}` });
          const r = await lerFichaComIA({ data: { arquivo: f.name, parte } });
          r.pacientes.forEach((p, j) => encontrados.push({ chave: `${i}-${k}-${j}`, arquivo: f, p, marcado: true }));
          n += r.pacientes.length;
        }
        marcar({ status: n ? "ok" : "erro", detalhe: n ? `${n} paciente${n > 1 ? "s" : ""}` : "nenhum paciente encontrado" });
      } catch (e) {
        marcar({ status: "erro", detalhe: errMsg(e) });
      }
    }
    // Junta o mesmo paciente vindo em partes/arquivos diferentes.
    const unidos: Item[] = [];
    for (const it of encontrados) {
      const cpf = (it.p.cpf ?? "").replace(/\D/g, "");
      const igual = unidos.find((u) => (cpf.length === 11 && (u.p.cpf ?? "").replace(/\D/g, "") === cpf) || normalizar(u.p.nome) === normalizar(it.p.nome));
      if (igual) {
        for (const k of ["cpf", "data_nascimento", "sexo", "telefone", "email", "endereco", "profissao", "contato_emergencia", "observacoes"] as const) {
          igual.p[k] = igual.p[k] ?? it.p[k];
        }
        igual.p.avaliacoes.push(...it.p.avaliacoes);
      } else unidos.push(it);
    }
    setItens(unidos);
    setEtapa(unidos.length ? "revisar" : "escolher");
    if (!unidos.length) toast.error("Nenhum paciente encontrado nos arquivos.");
  }

  async function importar() {
    if (!base) return;
    setEtapa("salvando");
    const r = { novos: 0, atualizados: 0, avaliacoes: 0, modelosNovos: [] as string[], erros: [] as string[] };
    const pacientes = [...base.pacientes];
    const modelos = [...base.modelos];
    const anexados = new Set<string>();

    // Pacientes novos sem fichas: cadastro em lotes (rápido para planilhas grandes).
    const simples: Item[] = [];
    const restantes: Item[] = [];
    for (const it of itens.filter((x) => x.marcado)) {
      const e164 = it.p.telefone ? normalizePhoneBR(it.p.telefone) : null;
      const ja = encontrarPaciente({ ...it.p, data_nascimento: paraDataISO(it.p.data_nascimento) }, e164, pacientes);
      if (!ja && it.p.avaliacoes.length === 0) simples.push(it);
      else restantes.push(it);
    }
    for (let k = 0; k < simples.length; k += 100) {
      setProgresso(`Cadastrando ${Math.min(k + 100, simples.length)} de ${simples.length}…`);
      const lote = simples.slice(k, k + 100).map(({ p }) => ({
        nome: p.nome.trim(),
        cpf: p.cpf,
        data_nascimento: paraDataISO(p.data_nascimento),
        sexo: p.sexo,
        telefone: p.telefone,
        telefone_e164: p.telefone ? normalizePhoneBR(p.telefone) : null,
        email: p.email?.toLowerCase() ?? null,
        endereco: p.endereco,
        profissao: p.profissao,
        contato_emergencia: p.contato_emergencia,
        observacoes: p.observacoes,
        ativo: p.ativo ?? true,
        origem: "importacao",
        created_by: me.userId,
      }));
      const { data, error } = await supabase.from("pacientes").insert(lote).select("id, nome, cpf, telefone_e164, data_nascimento");
      if (error) {
        r.erros.push(`Lote ${k / 100 + 1}: ${errMsg(error)}`);
        continue;
      }
      pacientes.push(...((data ?? []) as PacienteDb[]));
      r.novos += data?.length ?? 0;
    }

    for (const [n, it] of restantes.entries()) {
      setProgresso(`Salvando fichas ${n + 1} de ${restantes.length}…`);
      const p = it.p;
      try {
        const e164 = p.telefone ? normalizePhoneBR(p.telefone) : null;
        const nasc = paraDataISO(p.data_nascimento);
        const dados = {
          nome: p.nome.trim(),
          cpf: p.cpf,
          data_nascimento: nasc,
          sexo: p.sexo,
          telefone: p.telefone,
          telefone_e164: e164,
          email: p.email?.toLowerCase() ?? null,
          endereco: p.endereco,
          profissao: p.profissao,
          contato_emergencia: p.contato_emergencia,
          observacoes: p.observacoes,
          ...(p.ativo === false ? { ativo: false } : {}),
        };
        let existente = encontrarPaciente({ ...p, data_nascimento: nasc }, e164, pacientes);
        let pid: string;
        if (existente) {
          // Só completa o que estiver vazio: nunca sobrescreve o que a clínica já cadastrou.
          const patch: Partial<typeof dados> = {};
          for (const campo of Object.keys(dados) as (keyof typeof dados)[]) {
            const valor = dados[campo];
            if (valor && !existente[campo]) patch[campo] = valor;
          }
          if (Object.keys(patch).length) {
            const { error } = await supabase.from("pacientes").update(patch).eq("id", existente.id);
            if (error) throw error;
          }
          pid = existente.id;
          r.atualizados++;
        } else {
          const { data, error } = await supabase
            .from("pacientes")
            .insert({ ...dados, origem: "importacao", created_by: me.userId, profissional_responsavel_id: me.profissional?.id ?? null })
            .select("id, nome, cpf, telefone_e164, data_nascimento")
            .single();
          if (error) throw error;
          pid = data.id;
          existente = { ...data, ...dados };
          pacientes.push(existente);
          r.novos++;
        }

        if (!p.avaliacoes.length && /\.(xlsx|xlsm|ods|csv|tsv)$/i.test(it.arquivo.name)) continue;
        // Avaliações (pula as já importadas: mesma ficha na mesma data)
        const { data: jaTem } = await supabase.from("avaliacoes").select("modelo_nome, data").eq("paciente_id", pid);
        for (const av of p.avaliacoes) {
          if (!av.secoes.some((s) => s.campos.length)) continue;
          const data = paraDataISO(av.data) ?? todayISO();
          if ((jaTem ?? []).some((a) => normalizar(a.modelo_nome) === normalizar(av.titulo) && a.data === data)) continue;
          let modelo = encontrarModelo(av.titulo, modelos);
          let snapshot;
          let respostas;
          if (modelo) {
            ({ snapshot, respostas } = montarAvaliacao(av, parseEstrutura(modelo.estrutura)));
          } else {
            const novo = montarNovoModelo(av);
            const { data: m, error } = await supabase
              .from("avaliacao_modelos")
              .insert({ nome: av.titulo.trim(), categoria: av.categoria, estrutura: novo.estrutura, descricao: "Criada automaticamente na importação de fichas", created_by: me.userId })
              .select("id, nome, estrutura, ativo")
              .single();
            if (error) throw error;
            modelo = m as ModeloDb;
            modelos.push(modelo);
            r.modelosNovos.push(modelo.nome);
            snapshot = novo.estrutura;
            respostas = novo.respostas;
          }
          const { error } = await supabase.from("avaliacoes").insert({
            paciente_id: pid,
            modelo_id: modelo.id,
            modelo_nome: modelo.nome,
            modelo_snapshot: snapshot,
            respostas,
            profissional_id: me.profissional?.id ?? null,
            status: "finalizada",
            data,
            created_by: me.userId,
          });
          if (error) throw error;
          r.avaliacoes++;
        }

        // Guarda o arquivo original na pasta do paciente (PDF/imagem/documento individual).
        const chaveAnexo = `${pid}|${it.arquivo.name}`;
        const porArquivo = itens.filter((x) => x.arquivo === it.arquivo).length;
        if (porArquivo <= 3 && !anexados.has(chaveAnexo)) {
          anexados.add(chaveAnexo);
          try {
            const up = await enviarArquivo(`pacientes/${pid}`, it.arquivo);
            await supabase.from("paciente_arquivos").insert({
              paciente_id: pid, categoria: "documento", nome: `Ficha importada — ${up.nome}`, path: up.path, mime: it.arquivo.type || null, tamanho: it.arquivo.size, created_by: me.userId,
            });
          } catch {
            /* anexo é opcional */
          }
        }
      } catch (e) {
        r.erros.push(`${p.nome}: ${errMsg(e)}`);
      }
    }
    setResumo(r);
    setEtapa("pronto");
    void qc.invalidateQueries();
  }

  const marcados = itens.filter((i) => i.marcado);

  return (
    <Modal open={open} onClose={fechar} title="Fazer upload de dados do paciente" wide>
      {etapa === "escolher" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Envie as fichas exportadas do outro aplicativo: <strong>PDF, planilha (Excel, CSV, ODS), Word, foto ou texto</strong>. O sistema lê os dados de cada paciente, mostra para você conferir e cadastra tudo. Fichas de avaliação que ainda não existem aqui são criadas automaticamente.
          </p>
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void ler(Array.from(e.dataTransfer.files));
            }}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-rm-blue/40 bg-rm-blue-soft/30 px-4 py-10 text-center hover:bg-rm-blue-soft/50"
          >
            <FileUp className="h-10 w-10 text-rm-blue" />
            <span className="font-semibold">Escolher arquivos</span>
            <span className="text-xs text-muted-foreground">ou arraste aqui · vários de uma vez · até 20 MB cada</span>
          </button>
          <input ref={input} type="file" multiple accept={ACEITOS} className="hidden" onChange={(e) => void ler(Array.from(e.target.files ?? []))} />
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rm-green" /> A leitura é feita por inteligência artificial. Nada é salvo antes de você conferir.
          </p>
        </div>
      )}

      {(etapa === "lendo" || (etapa === "revisar" && leituras.some((l) => l.status === "erro"))) && (
        <ul className="mb-4 space-y-1.5 text-sm">
          {leituras.map((l, i) => (
            <li key={i} className="flex items-center gap-2">
              {l.status === "lendo" ? (
                <Loader2 className="h-4 w-4 animate-spin text-rm-blue" />
              ) : l.status === "ok" ? (
                <CheckCircle2 className="h-4 w-4 text-rm-green" />
              ) : l.status === "erro" ? (
                <TriangleAlert className="h-4 w-4 text-destructive" />
              ) : (
                <span className="h-4 w-4 rounded-full border" />
              )}
              <span className="truncate font-medium">{l.nome}</span>
              {l.detalhe && <span className={`text-xs ${l.status === "erro" ? "text-destructive" : "text-muted-foreground"}`}>{l.detalhe}</span>}
            </li>
          ))}
          {etapa === "lendo" && <li className="pt-1 text-xs text-muted-foreground">Lendo com IA… pode levar alguns segundos por arquivo.</li>}
        </ul>
      )}

      {etapa === "revisar" && base && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <strong>{itens.length}</strong> paciente(s) encontrados. Confira e desmarque o que não quiser importar.
            </span>
            <button className="text-xs text-primary hover:underline" onClick={() => setItens(itens.map((i) => ({ ...i, marcado: marcados.length !== itens.length })))}>
              {marcados.length === itens.length ? "Desmarcar todos" : "Marcar todos"}
            </button>
          </div>
          <ul className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {itens.slice(0, verTodos ? itens.length : 60).map((it) => {
              const e164 = it.p.telefone ? normalizePhoneBR(it.p.telefone) : null;
              const existe = encontrarPaciente({ ...it.p, data_nascimento: paraDataISO(it.p.data_nascimento) }, e164, base.pacientes);
              return (
                <li key={it.chave} className={`rounded-xl border p-3 ${it.marcado ? "" : "opacity-50"}`}>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" className="mt-1" checked={it.marcado} onChange={(e) => setItens(itens.map((x) => (x.chave === it.chave ? { ...x, marcado: e.target.checked } : x)))} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{it.p.nome}</span>
                        {existe ? (
                          <Pill className="bg-rm-blue-soft text-rm-blue-deep"><UserCheck className="mr-1 inline h-3 w-3" />já cadastrado · completa dados vazios</Pill>
                        ) : (
                          <Pill className="bg-rm-green-soft text-rm-green-deep"><UserPlus className="mr-1 inline h-3 w-3" />novo paciente</Pill>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {[it.p.cpf && `CPF ${it.p.cpf}`, it.p.data_nascimento && `nasc. ${it.p.data_nascimento}`, it.p.telefone, it.p.email, it.p.endereco].filter(Boolean).join(" · ") || "Sem dados cadastrais além do nome"}
                      </div>
                      {it.p.avaliacoes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {it.p.avaliacoes.map((a, k) => {
                            const m = encontrarModelo(a.titulo, base.modelos);
                            const n = a.secoes.reduce((s, x) => s + x.campos.filter((c) => c.valor.trim()).length, 0);
                            return (
                              <Pill key={k} className={m ? "bg-muted text-foreground" : "bg-warning-soft text-warning"} title={m ? "Usa a ficha que já existe" : "Ficha nova: será criada automaticamente"}>
                                {a.titulo} · {n} resp.{m ? "" : " · nova ficha"}
                              </Pill>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
          {!verTodos && itens.length > 60 && (
            <button className="text-xs font-medium text-primary hover:underline" onClick={() => setVerTodos(true)}>Mostrar todos os {itens.length}</button>
          )}
          <div className="flex justify-end gap-2 border-t pt-3">
            <Button variant="ghost" onClick={fechar}>Cancelar</Button>
            <Button disabled={!marcados.length} onClick={() => void importar()}>Importar {marcados.length} paciente(s)</Button>
          </div>
        </div>
      )}

      {etapa === "salvando" && (
        <div className="flex items-center gap-2 py-8 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> {progresso || "Cadastrando pacientes e fichas…"}</div>
      )}

      {etapa === "pronto" && resumo && (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2 text-base font-semibold"><CheckCircle2 className="h-5 w-5 text-rm-green" /> Importação concluída</div>
          <ul className="space-y-1">
            <li><strong>{resumo.novos}</strong> paciente(s) novo(s) cadastrado(s)</li>
            <li><strong>{resumo.atualizados}</strong> paciente(s) já existente(s) completado(s)</li>
            <li><strong>{resumo.avaliacoes}</strong> avaliação(ões) registrada(s)</li>
            {resumo.modelosNovos.length > 0 && <li>Fichas criadas automaticamente: <strong>{resumo.modelosNovos.join(", ")}</strong> (edite em Fichas de avaliação)</li>}
          </ul>
          {resumo.erros.length > 0 && (
            <div className="rounded-lg bg-danger-soft p-3 text-xs text-destructive">
              {resumo.erros.map((e) => <div key={e}>{e}</div>)}
            </div>
          )}
          <div className="flex justify-end"><Button onClick={fechar}>Fechar</Button></div>
        </div>
      )}
    </Modal>
  );
}
