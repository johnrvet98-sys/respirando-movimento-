export const zoomMaximoAnatomico = 1.45;

type PontoNoQuadro = { x: number; y: number };

export function enquadrarPonto(
  zoom: number,
  centro: PontoNoQuadro,
  alvo?: PontoNoQuadro,
): PontoNoQuadro {
  if (!alvo || zoom <= 1) return centro;
  const peso = Math.min(1, (zoom - 1) / (zoomMaximoAnatomico - 1));
  return {
    x: centro.x + (alvo.x - centro.x) * peso,
    y: centro.y + (alvo.y - centro.y) * peso,
  };
}

export function normalizarGiro(graus: number) {
  return ((Math.round(graus) % 360) + 360) % 360;
}
