export type VistaCorporal = "Anterior" | "Posterior";
export type Vetor3 = [number, number, number];

const pontos = [
  { regiao: "Cabeça", x: 100, y: 30, coordenada: [0, 1.47, 0.17] },
  { regiao: "Pescoço", x: 100, y: 62, coordenada: [0, 1.22, 0.095] },
  { regiao: "Ombro", x: 62, y: 83, coordenada: [-0.34, 1.05, 0.1] },
  { regiao: "Ombro", x: 138, y: 83, coordenada: [0.34, 1.05, 0.1] },
  { regiao: "Tórax", x: 100, y: 100, coordenada: [0, 0.87, 0.172] },
  { regiao: "Cotovelo", x: 43, y: 137, coordenada: [-0.43, 0.63, 0.075] },
  { regiao: "Cotovelo", x: 157, y: 137, coordenada: [0.43, 0.63, 0.075] },
  { regiao: "Abdome", x: 100, y: 150, coordenada: [0, 0.48, 0.151] },
  { regiao: "Punho", x: 30, y: 183, coordenada: [-0.49, 0.29, 0.105] },
  { regiao: "Punho", x: 170, y: 183, coordenada: [0.49, 0.29, 0.105] },
  { regiao: "Quadril", x: 78, y: 193, coordenada: [-0.18, 0.13, 0.149] },
  { regiao: "Quadril", x: 122, y: 193, coordenada: [0.18, 0.13, 0.149] },
  { regiao: "Joelho", x: 77, y: 260, coordenada: [-0.17, -0.66, 0.113] },
  { regiao: "Joelho", x: 123, y: 260, coordenada: [0.17, -0.66, 0.113] },
  { regiao: "Tornozelo", x: 74, y: 320, coordenada: [-0.185, -1.39, 0.089] },
  { regiao: "Tornozelo", x: 126, y: 320, coordenada: [0.185, -1.39, 0.089] },
] satisfies { regiao: string; x: number; y: number; coordenada: Vetor3 }[];

export type PontoCorporal = {
  nome: string;
  regiao: string;
  vista: VistaCorporal;
  lateralidade: "Direita" | "Esquerda" | "Central";
  x: number;
  y: number;
  coordenada: Vetor3;
};

export const pontosCorporais: PontoCorporal[] = (["Anterior", "Posterior"] as const).flatMap((vista) =>
  pontos.map(({ regiao, x, y, coordenada: [mx, my, mz] }): PontoCorporal => {
    const posterior = vista === "Posterior";
    const nomeRegiao = posterior && regiao === "Tórax" ? "Dorso torácico"
      : posterior && regiao === "Abdome" ? "Lombar" : regiao;
    const lateralidade = x === 100 ? "Central" : (posterior ? x > 100 : x < 100) ? "Direita" : "Esquerda";
    return {
      nome: `${vista} · ${nomeRegiao} · ${lateralidade}`,
      regiao: nomeRegiao,
      vista,
      lateralidade,
      x,
      y,
      coordenada: [posterior ? -mx : mx, my, posterior ? -mz : mz],
    };
  }),
);

export function pontosVisiveis(angulo: number): PontoCorporal[] {
  const frente = Math.cos(angulo);
  const lado = Math.sin(angulo);
  return pontosCorporais.filter((ponto) => {
    const face = ponto.vista === "Anterior" ? 1 : -1;
    const margemLateral = ponto.lateralidade === "Central" ? 0
      : ponto.lateralidade === "Direita" ? lado : -lado;
    return face * frente + margemLateral * 0.52 > 0.05;
  });
}
