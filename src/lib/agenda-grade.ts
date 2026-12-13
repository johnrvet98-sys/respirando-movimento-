type Intervalo = { inicio: string; fim: string };

export function distribuirSobreposicoes<T extends Intervalo>(agendamentos: readonly T[], duracaoMinimaMs = 0) {
  const ordenados = agendamentos.map((agendamento) => {
    const inicio = Date.parse(agendamento.inicio);
    return { agendamento, inicio, fim: Math.max(Date.parse(agendamento.fim), inicio + duracaoMinimaMs) };
  }).sort((a, b) => a.inicio - b.inicio || b.fim - a.fim);

  const resultado: { agendamento: T; faixa: number; total: number }[] = [];
  let grupo: { agendamento: T; faixa: number }[] = [];
  let finais: number[] = [];
  let fimGrupo = -Infinity;

  function fecharGrupo() {
    resultado.push(...grupo.map((item) => ({ ...item, total: finais.length })));
    grupo = [];
    finais = [];
  }

  for (const { agendamento, inicio, fim } of ordenados) {
    if (inicio >= fimGrupo) {
      fecharGrupo();
      fimGrupo = fim;
    } else {
      fimGrupo = Math.max(fimGrupo, fim);
    }

    const livre = finais.findIndex((fimFaixa) => inicio >= fimFaixa);
    const faixa = livre === -1 ? finais.length : livre;
    finais[faixa] = fim;
    grupo.push({ agendamento, faixa });
  }
  fecharGrupo();

  return resultado;
}
