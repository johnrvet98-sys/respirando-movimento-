import type { Vetor3 } from "@/lib/mapa-corporal";

type Triangulo = { vertices: [Vetor3, Vetor3, Vetor3]; normal: Vetor3; material: number };

export type DetalhesAnatomicos = { cabeca: Triangulo[]; mao: Triangulo[] };

function lerMalhas(partes: unknown): Triangulo[] | null {
  if (!Array.isArray(partes) || !partes.length || partes.length > 8) return null;
  const faces: Triangulo[] = [];
  for (const parte of partes) {
    if (!Array.isArray(parte) || parte.length !== 3) return null;
    const [pontos, normais, indices] = parte;
    if (!Array.isArray(pontos) || !Array.isArray(normais) || !Array.isArray(indices)
      || pontos.length !== normais.length || pontos.length > 15000 || pontos.length % 3 !== 0
      || indices.length > 24000 || indices.length % 4 !== 0) return null;
    if (pontos.some((n) => !Number.isInteger(n) || Math.abs(n) > 20000)
      || normais.some((n) => !Number.isInteger(n) || Math.abs(n) > 127)
      || indices.some((n) => !Number.isInteger(n) || n < 0)) return null;

    const vetor = (valores: number[], indice: number, escala: number): Vetor3 => [
      (valores[indice * 3] ?? 0) / escala,
      (valores[indice * 3 + 1] ?? 0) / escala,
      (valores[indice * 3 + 2] ?? 0) / escala,
    ];

    for (let i = 0; i < indices.length; i += 4) {
      const [a, b, c, material] = indices.slice(i, i + 4) as [number, number, number, number];
      if (Math.max(a, b, c) >= pontos.length / 3 || material > 10) return null;
      const [x, y, z] = [vetor(normais, a, 127), vetor(normais, b, 127), vetor(normais, c, 127)];
      faces.push({
        vertices: [vetor(pontos, a, 10000), vetor(pontos, b, 10000), vetor(pontos, c, 10000)],
        normal: [x[0] + y[0] + z[0], x[1] + y[1] + z[1], x[2] + y[2] + z[2]],
        material,
      });
    }
  }
  return faces.length ? faces : null;
}

export function lerDetalhesAnatomicos(dados: unknown): DetalhesAnatomicos | null {
  if (!dados || typeof dados !== "object" || !("cabeca" in dados) || !("mao" in dados)) return null;
  const cabeca = lerMalhas(dados.cabeca);
  const mao = lerMalhas(dados.mao);
  return cabeca && mao ? { cabeca, mao } : null;
}
