import { describe, expect, it } from "vitest";
import { observacaoId } from "@/lib/avaliacao";
import { exercicioParaPaciente } from "@/lib/portal-exercicios";
import { dadosPrescricao, formatarPlano, lerPrescricao, validarPlano, type ExercicioPrescrito } from "@/lib/prescricao-exercicios";
const item:ExercicioPrescrito={id:"1",bibliotecaId:null,nome:"Exercício A",regiao:"Joelho",series:"2",repeticoes:"8",duracao:"",frequencia:"Definida pelo profissional",carga:"",orientacoes:"Orientação individual"};
describe("Prescrição individual",()=>{
 it("rejeita planos vazios e títulos ausentes",()=>{expect(validarPlano("Plano",[])).not.toBeNull();expect(validarPlano(" ",[item])).not.toBeNull();});
 it("exige frequência, orientação e repetições ou duração",()=>{expect(validarPlano("Plano",[{...item,frequencia:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,orientacoes:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,repeticoes:""}])).not.toBeNull();expect(validarPlano("Plano",[{...item,repeticoes:"",duracao:"10 s"}])).toBeNull();});
 it("formata múltiplos exercícios mantendo parâmetros",()=>{expect(validarPlano("Plano",[item])).toBeNull();expect(formatarPlano([item,{...item,id:"2",nome:"Exercício B"}])).toContain("2. Exercício B");expect(formatarPlano([item])).toContain("Repetições: 8");});
});

describe("Histórico de prescrições", () => {
  it("preserva o texto legado como referência para uma nova versão", () => {
    expect(lerPrescricao({ Plano: "Exercício A\nOrientações: Orientação individual" })).toEqual({
      texto: "Exercício A\nOrientações: Orientação individual",
      itens: null,
      versaoAnteriorId: null,
    });
  });

  it("mantém dados estruturados e inclui ajustes no texto exportável", () => {
    const exercicio = { ...item, intervalo: "Intervalo definido", progressao: "Progressão registrada", regressao: "Regressão registrada" };
    const dados = dadosPrescricao([exercicio], "versao-anterior");
    expect(lerPrescricao(dados)).toEqual({ texto: dados.Plano, itens: [exercicio], versaoAnteriorId: "versao-anterior" });
    for (const campo of ["Intervalo", "Progressão", "Regressão"]) {
      expect(dados.Plano).toContain(campo + ": ");
    }
    expect(dados.Plano).not.toContain("versao-anterior");
  });

  it("mantém o texto quando há metadados incompletos", () => {
    expect(lerPrescricao({ Plano: "Plano anterior", prescricao: { itens: [{ nome: "Incompleto" }] } })?.itens).toBeNull();
  });
});

describe("Perguntas internas do exercício", () => {
  const exercicio: ExercicioPrescrito = {
    ...item,
    perguntas: [
      { id: "dor", rotulo: "Intensidade da dor", tipo: "escala_0_10", obrigatorio: true, observacao: true },
      { id: "pausa", rotulo: "Precisou pausar?", tipo: "sim_nao", obrigatorio: true },
    ],
  };

  it("salva perguntas em branco, mas exige as respostas obrigatórias ao iniciar o preenchimento", () => {
    expect(validarPlano("Plano", [exercicio])).toBeNull();
    expect(validarPlano("Plano", [{ ...exercicio, respostas: { dor: 0 } }])).toContain("Precisou pausar?");
    expect(validarPlano("Plano", [{ ...exercicio, respostas: { dor: 0, pausa: false } }])).toBeNull();
  });

  it("rejeita perguntas vazias e alternativas sem opções", () => {
    expect(validarPlano("Plano", [{ ...exercicio, perguntas: [{ id: "a", rotulo: " ", tipo: "texto" }] }])).toContain("enunciado");
    expect(validarPlano("Plano", [{ ...exercicio, perguntas: [{ id: "a", rotulo: "Modo", tipo: "escolha_unica", opcoes: [" "] }] }])).toContain("opção de resposta");
  });

  it("restaura as perguntas e respostas da versão registrada e só guarda observações habilitadas", () => {
    const respostas = { dor: 0, pausa: false, [observacaoId("dor")]: "Ajuste individual" };
    const dados = dadosPrescricao([{
      ...exercicio,
      respostas: { ...respostas, [observacaoId("dor")]: " Ajuste individual ", [observacaoId("pausa")]: "Nota desabilitada", antiga: "Removida" },
    }], "versao-anterior");

    const plano = lerPrescricao(dados);
    expect(plano?.versaoAnteriorId).toBe("versao-anterior");
    expect(plano?.itens).toEqual([{ ...exercicio, respostas }]);
    expect(dados.Plano).toBe(formatarPlano([item]));
    expect(exercicioParaPaciente({ ...exercicio, respostas })).toEqual(exercicioParaPaciente(item));
  });
});
