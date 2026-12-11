export type ExercicioPrescrito = { id:string; bibliotecaId:string|null; nome:string; regiao:string; series:string; repeticoes:string; duracao:string; frequencia:string; carga:string; orientacoes:string };
export function validarPlano(titulo:string, itens:readonly ExercicioPrescrito[]):string|null {
  if(!titulo.trim()) return "Informe o título do plano.";
  if(!itens.length) return "Adicione pelo menos um exercício.";
  for(const item of itens){
    if(!item.nome.trim() || !item.orientacoes.trim() || !item.frequencia.trim()) return "Informe nome, frequência e orientações de cada exercício.";
    if(!item.repeticoes.trim() && !item.duracao.trim()) return "Informe repetições ou duração de cada exercício.";
  }
  return null;
}
export function formatarPlano(itens:readonly ExercicioPrescrito[]):string {
 return itens.map((x,i)=>[
  (i+1)+". "+x.nome, "Região: "+x.regiao,
  ...([["Séries",x.series],["Repetições",x.repeticoes],["Duração",x.duracao],["Frequência",x.frequencia],["Carga",x.carga],["Orientações",x.orientacoes]] as const).filter(([,v])=>v.trim()).map(([k,v])=>k+": "+v)
 ].join("\n")).join("\n\n");
}
