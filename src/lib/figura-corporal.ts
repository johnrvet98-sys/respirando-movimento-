import type { DetalhesAnatomicos } from "@/lib/detalhes-anatomicos";
import type { PontoCorporal, Vetor3 } from "@/lib/mapa-corporal";

type Cor = [number, number, number];
type Anel = [number, number, number, number?];
type Quadrilatero<T> = [T, T, T, T];
type Face = { vertices: Quadrilatero<Vetor3>; cor: Cor; normal?: Vetor3 };
type Projecao = [number, number, number];

const pele: Cor = [173, 121, 92];
const cabelo: Cor = [48, 33, 30];
const camiseta: Cor = [16, 126, 182];
const gola: Cor = [25, 72, 116];
const calca: Cor = [47, 58, 72];
const sola: Cor = [105, 122, 130];
const sapato: Cor = [64, 80, 92];
const olho: Cor = [42, 35, 31];
const labio: Cor = [143, 78, 65];
const fundo: Cor = [234, 247, 250];
const materiaisAnatomicos: Cor[] = [
  pele, [188, 133, 104], [178, 117, 90], [153, 92, 76], [82, 57, 47],
  [45, 32, 28], [55, 39, 32], [64, 46, 35], [213, 204, 192], [77, 56, 40], olho,
];

const ad = (a: Vetor3, b: Vetor3): Vetor3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vetor3, b: Vetor3): Vetor3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const escalar = (p: Vetor3, f: number): Vetor3 => [p[0] * f, p[1] * f, p[2] * f];
const produto = (a: Vetor3, b: Vetor3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruzar = (a: Vetor3, b: Vetor3): Vetor3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalizar = (p: Vetor3) => escalar(p, 1 / (Math.hypot(...p) || 1));
const pontoMedio = (a: Vetor3, b: Vetor3, t: number) => ad(a, escalar(sub(b, a), t));

function superficie(a: Vetor3, b: Vetor3, aneis: Anel[], cor: Cor, faces: Face[], lados = 16) {
  const eixo = normalizar(sub(b, a));
  const x = normalizar(cruzar(eixo, Math.abs(eixo[2]) > 0.96 ? [0, 1, 0] : [0, 0, 1]));
  const z = cruzar(x, eixo);
  const linhas = aneis.map(([t, rx, rz, desvio = 0]) => {
    const meio = ad(pontoMedio(a, b, t), escalar(z, desvio));
    return Array.from({ length: lados }, (_, i) => {
      const angulo = i * 2 * Math.PI / lados;
      return ad(ad(meio, escalar(x, Math.cos(angulo) * rx)), escalar(z, Math.sin(angulo) * rz));
    });
  });
  for (const [camada, superior] of linhas.slice(1).entries()) {
    const inferior = linhas[camada];
    if (!inferior) continue;
    for (const [i, primeiro] of inferior.entries()) {
      const proximo = (i + 1) % lados;
      const segundo = superior[i], terceiro = superior[proximo], quarto = inferior[proximo];
      if (segundo && terceiro && quarto) faces.push({ vertices: [primeiro, segundo, terceiro, quarto], cor });
    }
  }
}

function elipsoide(centro: Vetor3, raios: Vetor3, cor: Cor, faces: Face[], lados = 16) {
  const [x, y, z] = raios;
  const aneis: Anel[] = Array.from({ length: 7 }, (_, i) => {
    const angulo = Math.PI * i / 6;
    const raio = Math.max(0.002, Math.sin(angulo));
    return [(1 - Math.cos(angulo)) / 2, raio * x, raio * z];
  });
  superficie(ad(centro, [0, -y, 0]), ad(centro, [0, y, 0]), aneis, cor, faces, lados);
}

function rosto(faces: Face[]) {
  superficie([0, 1.27, 0], [0, 1.7, 0], [
    [0, 0.016, 0.012, 0.07], [0.09, 0.076, 0.09, 0.039], [0.23, 0.119, 0.114, 0.012],
    [0.48, 0.144, 0.131, -0.005], [0.71, 0.136, 0.135, -0.011], [0.89, 0.102, 0.103, -0.018], [1, 0.002, 0.002, -0.009],
  ], pele, faces, 28);
  superficie([0, 1.52, -0.024], [0, 1.72, -0.022], [
    [0, 0.136, 0.119, -0.021], [0.25, 0.143, 0.142, 0.003], [0.63, 0.113, 0.12, 0.01], [1, 0.001, 0.001],
  ], cabelo, faces, 28);
  elipsoide([0, 1.46, -0.084], [0.113, 0.108, 0.054], cabelo, faces);
  elipsoide([0, 1.471, 0.127], [0.025, 0.057, 0.041], pele, faces);
  elipsoide([0, 1.382, 0.129], [0.045, 0.008, 0.008], labio, faces);
  for (const lado of [-1, 1]) {
    elipsoide([lado * 0.135, 1.461, 0.001], [0.025, 0.048, 0.026], pele, faces);
    elipsoide([lado * 0.057, 1.504, 0.119], [0.023, 0.008, 0.016], [205, 194, 178], faces);
    elipsoide([lado * 0.055, 1.504, 0.135], [0.009, 0.008, 0.003], olho, faces);
    elipsoide([lado * 0.059, 1.53, 0.122], [0.029, 0.005, 0.008], cabelo, faces);
  }
}

function anexarDetalhe(
  faces: Face[],
  triangulos: DetalhesAnatomicos["cabeca"],
  transformar: (p: Vetor3) => Vetor3,
) {
  for (const { vertices: [a, b, c], material, normal } of triangulos) {
    const origem = transformar(a);
    // Amostra local para orientar a normal no referencial do membro articulado.
    const orientacao = normalizar(sub(transformar(ad(a, escalar(normal, 0.002))), origem));
    const fim = transformar(c);
    faces.push({
      vertices: [origem, transformar(b), fim, fim],
      cor: materiaisAnatomicos[material] ?? pele,
      normal: orientacao,
    });
  }
}

function baseCorpo(alvo?: PontoCorporal) {
  const giro = alvo && alvo.coordenada[1] < 0.2 ? Math.min(0.57, (0.2 - alvo.coordenada[1]) * 0.55) : 0;
  const cos = Math.cos(giro), sin = Math.sin(giro);
  return (p: Vetor3): Vetor3 => {
    if (p[1] < 0.2) return p;
    const altura = p[1] - 0.2;
    return [p[0], 0.2 + altura * cos - p[2] * sin, altura * sin + p[2] * cos];
  };
}

export function montarFigura(alvo?: PontoCorporal, detalhes?: DetalhesAnatomicos | null) {
  const tronco: Face[] = [];
  const faces: Face[] = [];
  const inclinar = baseCorpo(alvo);
  const bracos = new Map<number, { cotovelo: Vetor3; mao: Vetor3 }>();
  const posicao = (ponto: PontoCorporal): Vetor3 => {
    const braco = bracos.get(Math.sign(ponto.coordenada[0]));
    const superficie = ponto.vista === "Anterior" ? 1 : -1;
    if (braco && ponto.regiao === "Cotovelo") return ad(braco.cotovelo, [0, 0, superficie * 0.064]);
    if (braco && ponto.regiao === "Punho") return ad(braco.mao, [0, 0, superficie * 0.042]);
    return inclinar(ponto.coordenada);
  };

  function resolverBraco(sinal: number, destino: Vetor3) {
    const ombro = inclinar([sinal * 0.316, 1.041, 0.008]);
    const caminho = sub(destino, ombro);
    const eixo = normalizar(caminho);
    const distancia = Math.min(0.773, Math.max(0.12, Math.hypot(...caminho)));
    const mao = ad(ombro, escalar(eixo, distancia));
    // Cinemática inversa de dois segmentos com comprimentos fixos.
    const superior = 0.414, inferior = 0.371;
    const avanco = (superior ** 2 + distancia ** 2 - inferior ** 2) / (2 * distancia);
    const dobra = Math.sqrt(Math.max(0, superior ** 2 - avanco ** 2));
    const eixoDobra: Vetor3 = [sinal, -0.35, destino[2] < -0.08 ? -0.4 : 0.32];
    const perpendicular = normalizar(sub(eixoDobra, escalar(eixo, produto(eixoDobra, eixo))));
    const cotovelo = ad(ad(ombro, escalar(eixo, avanco)), escalar(perpendicular, dobra));
    return { ombro, cotovelo, mao };
  }

  const descanso = (sinal: number) => inclinar([sinal * 0.49, 0.293, 0.032]);
  for (const sinal of [-1, 1]) bracos.set(sinal, resolverBraco(sinal, descanso(sinal)));
  const alvoPosicao = alvo ? posicao(alvo) : undefined;
  const sinalAtivo = alvo && alvo.coordenada[0] > 0 ? -1 : 1;

  superficie([0, 0.17, 0], [0, 1.13, 0], [
    [0, 0.269, 0.129], [0.13, 0.26, 0.137], [0.31, 0.247, 0.144],
    [0.56, 0.28, 0.159], [0.75, 0.314, 0.175], [0.86, 0.326, 0.155],
    [0.92, 0.314, 0.134], [0.96, 0.252, 0.113], [1, 0.103, 0.079],
  ], camiseta, tronco, 36);
  superficie([0, 1.105, 0], [0, 1.16, 0], [[0, 0.11, 0.084], [1, 0.095, 0.081]], gola, tronco);
  superficie([0, 1.13, 0], [0, 1.334, 0], [[0, 0.088, 0.075], [0.5, 0.074, 0.078], [1, 0.094, 0.08]], pele, tronco);
  if (detalhes) anexarDetalhe(faces, detalhes.cabeca, inclinar);
  else rosto(tronco);

  superficie([0, -0.14, 0], [0, 0.184, 0], [
    [0, 0.219, 0.103], [0.24, 0.276, 0.144], [0.68, 0.283, 0.151], [1, 0.253, 0.117],
  ], calca, faces, 16);
  for (const sinal of [-1, 1]) {
    const quadril: Vetor3 = [sinal * 0.14, 0.047, 0];
    const joelho: Vetor3 = [sinal * 0.17, -0.662, 0.02];
    const tornozelo: Vetor3 = [sinal * 0.185, -1.39, 0.005];
    superficie(quadril, joelho, [[0, 0.145, 0.145], [0.32, 0.139, 0.134], [0.7, 0.111, 0.112], [1, 0.096, 0.089]], calca, faces);
    superficie(joelho, tornozelo, [[0, 0.096, 0.089], [0.3, 0.105, 0.103], [0.62, 0.086, 0.081], [1, 0.065, 0.065]], calca, faces);
    elipsoide([sinal * 0.186, -1.443, 0.072], [0.087, 0.077, 0.157], sapato, faces);
    elipsoide([sinal * 0.186, -1.485, 0.078], [0.091, 0.031, 0.16], sola, faces);

    const destino = sinal === sinalAtivo && alvoPosicao ? alvoPosicao : descanso(sinal);
    const braco = resolverBraco(sinal, destino);
    bracos.set(sinal, braco);
    const { ombro, cotovelo, mao } = braco;
    superficie(ombro, cotovelo, [[0, 0.09, 0.081], [0.32, 0.081, 0.074], [1, 0.066, 0.058]], pele, faces);
    superficie(ombro, cotovelo, [
      [-0.18, 0.044, 0.052], [-0.13, 0.074, 0.089], [-0.04, 0.103, 0.104],
      [0.12, 0.112, 0.103], [0.32, 0.104, 0.095], [0.52, 0.092, 0.088],
    ], camiseta, faces, 24);
    elipsoide(cotovelo, [0.061, 0.063, 0.058], pele, faces, 20);
    superficie(cotovelo, mao, [[0, 0.064, 0.058], [0.25, 0.067, 0.056], [0.58, 0.055, 0.047], [1, 0.043, 0.038]], pele, faces, 20);
    if (detalhes) {
      const eixoY = normalizar(sub(mao, cotovelo));
      const lateral: Vetor3 = [sinal, 0, 0];
      const eixoX = normalizar(sub(lateral, escalar(eixoY, produto(lateral, eixoY))));
      const eixoZ = escalar(cruzar(eixoX, eixoY), sinal);
      anexarDetalhe(faces, detalhes.mao, ([x, y, z]) =>
        ad(mao, ad(ad(escalar(eixoX, x), escalar(eixoY, y)), escalar(eixoZ, z))));
    } else elipsoide(mao, [0.053, 0.081, 0.042], pele, faces);
  }

  for (const { vertices: [a, b, c, d], cor } of tronco) {
    faces.push({ cor, vertices: [inclinar(a), inclinar(b), inclinar(c), inclinar(d)] });
  }

  return {
    faces,
    posicao,
    emblema: [inclinar([-0.227, 0.888, 0.167]), inclinar([-0.095, 0.888, 0.167]), inclinar([-0.227, 0.756, 0.176])] as const,
  };
}

export function interpolarFigura(de: ReturnType<typeof montarFigura>, para: ReturnType<typeof montarFigura>, passo: number): ReturnType<typeof montarFigura> {
  if (de.faces.length !== para.faces.length) return para;
  return {
    faces: de.faces.map((face, i) => {
      const outro = para.faces[i];
      if (!outro) return face;
      const [a, b, c, d] = face.vertices;
      const [e, f, g, h] = outro.vertices;
      const vertices: Quadrilatero<Vetor3> = [
        pontoMedio(a, e, passo), pontoMedio(b, f, passo), pontoMedio(c, g, passo), pontoMedio(d, h, passo),
      ];
      return face.normal && outro.normal
        ? { cor: face.cor, vertices, normal: normalizar(pontoMedio(face.normal, outro.normal, passo)) }
        : { cor: face.cor, vertices };
    }),
    posicao: (ponto) => pontoMedio(de.posicao(ponto), para.posicao(ponto), passo),
    emblema: [
      pontoMedio(de.emblema[0], para.emblema[0], passo),
      pontoMedio(de.emblema[1], para.emblema[1], passo),
      pontoMedio(de.emblema[2], para.emblema[2], passo),
    ],
  };
}

export function projetarPonto(p: Vetor3, angulo: number, zoom: number, w: number, h: number, foco: { x: number; y: number }): Projecao {
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const x = p[0] * c + p[2] * s;
  const z = p[2] * c - p[0] * s;
  const escala = h * zoom / 3.66 * 5 / (5 - z);
  return [w / 2 + (x - foco.x) * escala, h * 0.517 - (p[1] - foco.y) * escala, z];
}

export function desenharFigura(
  ctx: CanvasRenderingContext2D,
  figura: ReturnType<typeof montarFigura>,
  angulo: number,
  zoom: number,
  w: number,
  h: number,
  foco: { x: number; y: number },
  logo: HTMLImageElement | null,
) {
  ctx.clearRect(0, 0, w, h);
  const piso = projetarPonto([0, -1.515, 0], angulo, zoom, w, h, foco);
  ctx.fillStyle = `rgba(${fundo.join(",")}, 0.6)`;
  ctx.beginPath();
  ctx.ellipse(piso[0], piso[1], h * zoom * 0.12, h * zoom * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
  const luz = normalizar([-0.55, 0.8, 0.72]);
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const luzSuave = normalizar([0.72, 0.24, 0.42]);
  const planos = figura.faces.flatMap(({ vertices, cor, normal: normalDetalhe }) => {
    const n = normalDetalhe ?? normalizar(cruzar(sub(vertices[1], vertices[0]), sub(vertices[2], vertices[0])));
    const normal: Vetor3 = [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s];
    if (normal[2] < -0.15) return [];
    const intensidade = 0.63 + Math.max(0, produto(normal, luz)) * 0.47 + Math.max(0, produto(normal, luzSuave)) * 0.13;
    const projetar = (ponto: Vetor3) => projetarPonto(ponto, angulo, zoom, w, h, foco);
    const pontos: Quadrilatero<Projecao> = [projetar(vertices[0]), projetar(vertices[1]), projetar(vertices[2]), projetar(vertices[3])];
    const profundidade = pontos.reduce((total, ponto) => total + ponto[2], 0) / pontos.length;
    const preenchimento = `rgb(${cor.map((canal) => Math.min(255, Math.round(canal * intensidade))).join(",")})`;
    return [{ pontos, profundidade, preenchimento }];
  }).sort((a, b) => a.profundidade - b.profundidade);

  const canto = projetarPonto(figura.emblema[0], angulo, zoom, w, h, foco);
  const direita = projetarPonto(figura.emblema[1], angulo, zoom, w, h, foco);
  const baixo = projetarPonto(figura.emblema[2], angulo, zoom, w, h, foco);
  const profundidadeLogo = (canto[2] + direita[2] + baixo[2]) / 3 + 0.012;
  let logoPintado = !logo || !logo.complete || logo.naturalWidth < 1 || c <= 0.2;
  function desenharLogo() {
    if (!logo) return;
    ctx.save();
    ctx.transform(direita[0] - canto[0], direita[1] - canto[1], baixo[0] - canto[0], baixo[1] - canto[1], canto[0], canto[1]);
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.ellipse(0.5, 0.5, 0.52, 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(logo, 0.1, 0.1, 0.8, 0.8);
    ctx.restore();
  }

  ctx.lineWidth = 0.66;
  ctx.lineJoin = "round";
  for (const { pontos, profundidade, preenchimento } of planos) {
    if (!logoPintado && profundidade > profundidadeLogo) {
      desenharLogo();
      logoPintado = true;
    }
    ctx.strokeStyle = ctx.fillStyle = preenchimento;
    ctx.beginPath();
    ctx.moveTo(pontos[0][0], pontos[0][1]);
    for (const [x, y] of pontos.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  if (!logoPintado) desenharLogo();
}
