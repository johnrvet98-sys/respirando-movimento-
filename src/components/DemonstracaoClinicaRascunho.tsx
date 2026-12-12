import { useEffect, useRef } from "react";
import { ArrowRight, ImageIcon } from "lucide-react";
import {
  localizarDemonstracaoClinica,
  type Braco,
  type Perna,
  type Ponto,
  type QuadroIlustrado,
} from "@/lib/demonstracoes-clinicas";

function desenhar(canvas: HTMLCanvasElement, quadro: QuadroIlustrado) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const estilos = getComputedStyle(canvas);
  const token = (nome: string, fallback: string) =>
    estilos.getPropertyValue(nome).trim() || fallback;
  const azul = token("--primary", "#0784CC");
  const escuro = token("--secondary-foreground", "#0568A3");
  const linha = token("--muted-foreground", "#5F666D");
  const pele = "#B6836D";

  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 320, 165);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  function traco(pontos: readonly Ponto[], cor: string, largura: number) {
    if (!ctx || pontos.length === 0) return;
    ctx.beginPath();
    pontos.forEach(([x, y], indice) => {
      if (indice === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.stroke();
  }

  function oval([x, y]: Ponto, raioX: number, raioY: number, cor: string) {
    if (!ctx) return;
    ctx.beginPath();
    ctx.ellipse(x, y, raioX, raioY, 0, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
  }

  if ("detalhe" in quadro) {
    const { detalhe } = quadro;
    const arredondado = (x: number, y: number, w: number, h: number, cor: string) => {
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(12, h / 2));
      ctx.fill();
    };

    if (detalhe === "regiao-cervical" || detalhe === "regiao-joelho") {
      const cervical = detalhe === "regiao-cervical";
      if (cervical) {
        traco(
          [
            [160, 50],
            [160, 84],
          ],
          pele,
          27,
        );
        oval([160, 45], 23, 25, pele);
        oval([160, 32], 21, 13, "#493D39");
        traco(
          [
            [108, 105],
            [132, 91],
            [188, 91],
            [212, 105],
          ],
          azul,
          24,
        );
      } else {
        traco(
          [
            [158, 34],
            [160, 82],
            [159, 134],
          ],
          pele,
          38,
        );
        oval([160, 83], 20, 16, pele);
      }
      oval([160, cervical ? 76 : 83], 11, 11, "#FFFFFF");
      oval([160, cervical ? 76 : 83], 7.5, 7.5, azul);
      return;
    }

    if (detalhe === "phalen") {
      traco(
        [
          [55, 50],
          [128, 59],
          [154, 105],
        ],
        pele,
        17,
      );
      traco(
        [
          [265, 50],
          [192, 59],
          [166, 105],
        ],
        pele,
        17,
      );
      traco(
        [
          [154, 92],
          [158, 127],
        ],
        pele,
        12,
      );
      traco(
        [
          [166, 92],
          [162, 127],
        ],
        pele,
        12,
      );
      return;
    }

    if (detalhe.startsWith("tornozelo") || detalhe === "retrope" || detalhe === "maleolo") {
      const alto = detalhe === "tornozelo-elevado";
      arredondado(85, 136, 160, 12, linha);
      traco(
        [
          [112, 26],
          [118, 83],
          [122, 115],
        ],
        pele,
        26,
      );
      traco(
        [
          [122, 114],
          [152, alto ? 99 : 121],
          [184, alto ? 82 : 124],
        ],
        pele,
        23,
      );
      oval([108, 48], 14, 26, azul);
      if (detalhe === "retrope" || detalhe === "maleolo") {
        const alvo: Ponto = detalhe === "retrope" ? [120, 113] : [109, 105];
        oval(alvo, 9, 9, "#FFFFFF");
        oval(alvo, 6, 6, azul);
      }
      return;
    }

    if (detalhe.startsWith("dedos-")) {
      const flexao = detalhe === "dedos-flexionados";
      oval([126, 97], 41, 25, pele);
      oval([165, 97], 37, 33, pele);
      [66, 80, 94, 107, 119].forEach((y, i) => {
        const base: Ponto = [185 - i, y + 4];
        const ponta: Ponto = [flexao ? 205 - i * 2.5 : 225 - i * 4, y];
        traco([base, ponta], pele, i === 0 ? 16 : 11);
        oval([ponta[0] - 2, ponta[1] - 2], 4, 2.6, "#E2BAA9");
      });
      return;
    }

    if (detalhe.startsWith("punho-")) {
      const y = detalhe === "punho-estendido" ? 52 : detalhe === "punho-flexionado" ? 121 : 91;
      arredondado(45, 101, 97, 10, linha);
      traco(
        [
          [44, 84],
          [100, 85],
          [142, 88],
        ],
        pele,
        24,
      );
      traco(
        [
          [142, 88],
          [164, (88 + y) / 2],
          [188, y],
        ],
        pele,
        17,
      );
      traco(
        [
          [180, y],
          [204, y + 4],
        ],
        pele,
        8,
      );
      return;
    }

    const gancho = detalhe === "gancho";
    const fechada = detalhe === "bola-fechada";
    const bola = detalhe === "bola-aberta" || fechada;
    arredondado(45, 115, 100, 10, linha);
    traco(
      [
        [47, 85],
        [103, 88],
        [135, 90],
      ],
      pele,
      24,
    );
    if (bola) oval([191, 86], 28, 28, azul);
    oval([152, 88], 29, 25, pele);
    [64, 81, 96, 109].forEach((y, i) => {
      const ponta: Ponto =
        gancho || fechada ? [187 - i, y + 10] : [222 - Math.abs(i - 1) * 9, y - 5];
      const meio: Ponto = [gancho || fechada ? 204 - Math.abs(i - 1) * 4 : 185, y];
      if (detalhe === "medio-estendido" && i !== 1) {
        traco(
          [
            [167, y],
            [186, y + 4],
            [180, y + 9],
          ],
          pele,
          10,
        );
      } else {
        traco([[166, y], meio, ponta], pele, 11);
      }
      if (detalhe === "dorso") oval([ponta[0] - 3, ponta[1] - 1], 4, 2.7, "#E2BAA9");
    });
    const polegarEmCima = detalhe === "dorso" || detalhe === "medio-estendido";
    const yPolegar = polegarEmCima ? 49 : 129;
    traco(
      [
        [138, polegarEmCima ? 72 : 105],
        [163, yPolegar],
        [bola ? 184 : 177, yPolegar + (polegarEmCima ? 6 : -9)],
      ],
      pele,
      13,
    );
    if (detalhe === "regiao-carpal" || detalhe === "polegar") {
      const alvo: Ponto = detalhe === "regiao-carpal" ? [122, 90] : [168, yPolegar];
      oval(alvo, 9, 9, "#FFFFFF");
      oval(alvo, 6, 6, azul);
    }
    return;
  }

  const { apoio, pose } = quadro;

  traco(
    [
      [30, 155],
      [290, 155],
    ],
    linha,
    1,
  );
  if (apoio === "maca-superior") {
    ctx.beginPath();
    ctx.roundRect(37, 31, 232, 110, 10);
    ctx.fillStyle = token("--card", "#FFFFFF");
    ctx.fill();
    ctx.strokeStyle = linha;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (apoio === "cadeira" || apoio === "mesa-antebraco") {
    traco(
      [
        [106, 65],
        [106, 116],
        [151, 116],
      ],
      linha,
      4,
    );
    traco(
      [
        [108, 117],
        [105, 154],
      ],
      linha,
      3,
    );
    traco(
      [
        [147, 117],
        [151, 154],
      ],
      linha,
      3,
    );
    if (apoio === "mesa-antebraco") {
      traco(
        [
          [145, 91],
          [227, 91],
          [227, 154],
        ],
        linha,
        4,
      );
    }
  } else if (apoio === "colchonete") {
    traco(
      [
        [45, 153],
        [270, 153],
      ],
      azul,
      4,
    );
  } else if (apoio === "corrimao" || apoio === "degrau") {
    const altura = apoio === "degrau" ? 73 : 80;
    traco(
      [
        [196, altura],
        [259, altura],
      ],
      linha,
      4,
    );
    traco(
      [
        [252, altura],
        [252, 154],
      ],
      linha,
      3,
    );
    if (apoio === "degrau")
      traco(
        [
          [182, 154],
          [182, 133],
          [246, 133],
          [246, 154],
        ],
        linha,
        4,
      );
  } else if (apoio === "parede") {
    traco(
      [
        [87, 154],
        [87, 14],
        [205, 14],
        [205, 154],
      ],
      linha,
      2,
    );
  } else if (apoio === "ancora") {
    traco(
      [
        [251, 67],
        [251, 154],
      ],
      linha,
      4,
    );
    traco([pose.braco[1], [251, 80]], azul, 2);
  } else if (apoio === "mesa") {
    const altura = pose.cabeca[1] < 100 ? 116 : 153;
    const esquerda = altura === 116 ? 79 : 38;
    const direita = altura === 116 ? 141 : 248;
    traco(
      [
        [esquerda, altura],
        [direita, altura],
      ],
      linha,
      4,
    );
    traco(
      [
        [esquerda + 6, altura],
        [esquerda + 6, 154],
      ],
      linha,
      3,
    );
  }

  const { cabeca, ombro, quadril, frontal } = pose;
  const ombroDoLado = (distancia: number): Ponto => [ombro[0] + distancia, ombro[1]];
  const quadrilDoLado = (distancia: number): Ponto => [quadril[0] + distancia, quadril[1]];

  function perna(inicio: Ponto, [joelho, calcanhar, dedos]: Perna, distante: boolean) {
    ctx!.globalAlpha = distante ? 0.62 : 1;
    traco([inicio, joelho], escuro, 14);
    traco([joelho, calcanhar], escuro, 9);
    traco([calcanhar, dedos], linha, 8);
    ctx!.globalAlpha = 1;
  }

  function braco(inicio: Ponto, [cotovelo, mao]: Braco, distante: boolean) {
    ctx!.globalAlpha = distante ? 0.62 : 1;
    traco([inicio, cotovelo], pele, 8);
    traco(
      [inicio, [(inicio[0] * 2 + cotovelo[0]) / 3, (inicio[1] * 2 + cotovelo[1]) / 3]],
      azul,
      12,
    );
    traco([cotovelo, mao], pele, 7);
    oval(mao, 4.5, 4, pele);
    ctx!.globalAlpha = 1;
  }

  if (pose.outraPerna) perna(quadrilDoLado(frontal ? -7 : -5), pose.outraPerna, !frontal);
  if (pose.outroBraco) braco(ombroDoLado(frontal ? -10 : -5), pose.outroBraco, !frontal);
  perna(quadrilDoLado(frontal ? 7 : 0), pose.perna, false);
  traco([ombro, quadril], azul, frontal ? 27 : 21);
  traco([cabeca, ombro], pele, 10);
  oval(cabeca, 11, 13, pele);
  oval([cabeca[0] - (frontal ? 0 : 2), cabeca[1] - 7], 10, 7, "#493D39");
  braco(ombroDoLado(frontal ? 10 : 0), pose.braco, false);
}

function QuadroDeDemonstracao({ quadro }: { quadro: QuadroIlustrado }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) desenhar(ref.current, quadro);
  }, [quadro]);

  return (
    <figure className="overflow-hidden rounded-lg border bg-card">
      <canvas
        ref={ref}
        width={640}
        height={330}
        aria-hidden="true"
        className="block h-auto w-full bg-primary-soft/50"
      />
      <figcaption className="px-3 py-2 text-sm">
        {"somenteRegiao" in quadro && quadro.somenteRegiao && (
          <strong className="mb-1 block">Região ilustrada · sem técnica de execução</strong>
        )}
        {quadro.legenda}
      </figcaption>
    </figure>
  );
}

export function DemonstracaoClinicaRascunho({
  categoria,
  regiao,
  titulo,
}: {
  categoria: string;
  regiao: string;
  titulo: string;
}) {
  const quadros = localizarDemonstracaoClinica(categoria, regiao, titulo);

  if (!quadros) return null;
  const [inicial, movimento] = quadros;
  return (
    <section aria-label="Demonstração editorial" className="space-y-2 rounded-lg border px-3 py-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <ImageIcon className="size-4 text-primary" aria-hidden="true" /> Demonstração em revisão
      </h3>
      <p className="text-xs text-muted-foreground">
        {"etapas" in inicial
          ? "Diagrama original do Respirando Movimento para revisão profissional."
          : "Ilustração original do Respirando Movimento para revisão profissional."}
        {movimento && " Os quadros não definem amplitude, dosagem ou indicação."}
        {!movimento &&
          !("etapas" in inicial) &&
          " A técnica de execução depende de avaliação profissional."}
      </p>
      {"etapas" in inicial ? (
        <figure className="space-y-3 rounded-lg border bg-card p-3">
          <figcaption className="text-sm font-semibold">{inicial.legenda}</figcaption>
          <ol aria-label="Fluxo do relato clínico" className="grid gap-3 sm:grid-cols-3">
            {inicial.etapas.map(({ titulo, descricao }, indice) => (
              <li key={titulo} className="relative rounded-lg bg-primary-soft/50 p-3">
                <p className="text-sm font-semibold">{titulo}</p>
                <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>
                {indice < inicial.etapas.length - 1 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="absolute -right-3.5 top-1/2 hidden size-4 -translate-y-1/2 text-primary sm:block"
                  />
                )}
              </li>
            ))}
          </ol>
        </figure>
      ) : (
        <div className={movimento ? "grid gap-3 sm:grid-cols-2" : "max-w-md"}>
          <QuadroDeDemonstracao quadro={inicial} />
          {movimento && <QuadroDeDemonstracao quadro={movimento} />}
        </div>
      )}
    </section>
  );
}
