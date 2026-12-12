import { normalizarBusca } from "@/lib/assistente-clinico";

export type Ponto = readonly [x: number, y: number];
export type Braco = readonly [cotovelo: Ponto, mao: Ponto];
export type Perna = readonly [joelho: Ponto, calcanhar: Ponto, dedos: Ponto];
type Apoio =
  | "cadeira"
  | "colchonete"
  | "corrimao"
  | "parede"
  | "mesa"
  | "degrau"
  | "ancora"
  | "mesa-antebraco"
  | "maca-superior";

type Pose = {
  cabeca: Ponto;
  ombro: Ponto;
  quadril: Ponto;
  braco: Braco;
  perna: Perna;
  outroBraco?: Braco;
  outraPerna?: Perna;
  frontal?: boolean;
};

type Detalhe =
  | "tornozelo-neutro"
  | "tornozelo-elevado"
  | "dedos-estendidos"
  | "dedos-flexionados"
  | "punho-neutro"
  | "punho-estendido"
  | "punho-flexionado"
  | "palma"
  | "dorso"
  | "gancho"
  | "bola-aberta"
  | "bola-fechada"
  | "medio-estendido"
  | "regiao-carpal"
  | "polegar"
  | "phalen"
  | "retrope"
  | "maleolo"
  | "regiao-cervical"
  | "regiao-joelho";
export type QuadroIlustrado =
  | { legenda: string; apoio: Apoio; pose: Pose }
  | { legenda: string; detalhe: Detalhe; somenteRegiao?: true };
type QuadroFluxo = {
  legenda: string;
  etapas: readonly { titulo: string; descricao: string }[];
};
type Demonstracao = readonly [QuadroIlustrado, QuadroIlustrado?] | readonly [QuadroFluxo];

const sentado: Pose = {
  cabeca: [124, 42],
  ombro: [126, 64],
  quadril: [128, 107],
  braco: [
    [143, 93],
    [166, 106],
  ],
  perna: [
    [171, 109],
    [170, 148],
    [191, 150],
  ],
  outraPerna: [
    [159, 111],
    [157, 148],
    [177, 150],
  ],
};

const emPe: Pose = {
  cabeca: [146, 29],
  ombro: [147, 53],
  quadril: [145, 100],
  braco: [
    [157, 81],
    [162, 105],
  ],
  perna: [
    [150, 128],
    [144, 149],
    [169, 150],
  ],
  outraPerna: [
    [143, 128],
    [134, 149],
    [153, 150],
  ],
};

const deitado: Pose = {
  cabeca: [63, 134],
  ombro: [86, 141],
  quadril: [138, 142],
  braco: [
    [106, 148],
    [128, 148],
  ],
  perna: [
    [169, 110],
    [195, 147],
    [218, 148],
  ],
  outraPerna: [
    [160, 109],
    [184, 146],
    [207, 147],
  ],
};

const deitadoEstendido: Pose = {
  ...deitado,
  perna: [
    [183, 145],
    [230, 147],
    [235, 134],
  ],
};

const apoioFrontal: Pose = {
  ...emPe,
  frontal: true,
  braco: [
    [171, 77],
    [195, 83],
  ],
  outroBraco: [
    [125, 80],
    [119, 104],
  ],
  perna: [
    [157, 126],
    [160, 148],
    [173, 151],
  ],
  outraPerna: [
    [133, 126],
    [128, 148],
    [116, 151],
  ],
};

const quatroApoios: Pose = {
  cabeca: [222, 74],
  ombro: [197, 90],
  quadril: [145, 92],
  braco: [
    [201, 119],
    [207, 148],
  ],
  outroBraco: [
    [191, 116],
    [195, 146],
  ],
  perna: [
    [147, 148],
    [112, 148],
    [101, 145],
  ],
  outraPerna: [
    [154, 143],
    [124, 143],
    [113, 142],
  ],
};

const demonstracoes: Readonly<Record<string, Demonstracao>> = {
  "sentar e levantar": [
    { legenda: "Sentado em cadeira firme, com os pés apoiados.", apoio: "cadeira", pose: sentado },
    {
      legenda: "De pé à frente da cadeira após se levantar.",
      apoio: "cadeira",
      pose: {
        cabeca: [161, 27],
        ombro: [161, 51],
        quadril: [162, 96],
        braco: [
          [172, 78],
          [181, 98],
        ],
        perna: [
          [167, 124],
          [169, 149],
          [191, 150],
        ],
        outraPerna: [
          [157, 125],
          [155, 148],
          [177, 150],
        ],
      },
    },
  ],
  "extensao de joelho": [
    {
      legenda: "Sentado, com o joelho flexionado e o pé apoiado.",
      apoio: "cadeira",
      pose: sentado,
    },
    {
      legenda: "A perna à frente se eleva com a extensão do joelho.",
      apoio: "cadeira",
      pose: {
        ...sentado,
        perna: [
          [171, 109],
          [210, 110],
          [215, 95],
        ],
      },
    },
  ],
  ponte: [
    {
      legenda: "Deitado, com joelhos flexionados e os pés apoiados.",
      apoio: "colchonete",
      pose: deitado,
    },
    {
      legenda: "A pelve se eleva com apoio dos pés e dos ombros.",
      apoio: "colchonete",
      pose: {
        ...deitado,
        quadril: [134, 119],
        perna: [
          [172, 103],
          [196, 147],
          [218, 148],
        ],
        outraPerna: [
          [163, 102],
          [184, 146],
          [207, 147],
        ],
      },
    },
  ],
  "elevacao da perna estendida": [
    {
      legenda: "Deitado, com uma perna estendida e a outra apoiada.",
      apoio: "colchonete",
      pose: deitadoEstendido,
    },
    {
      legenda: "A perna estendida se eleva sem flexionar o joelho.",
      apoio: "colchonete",
      pose: {
        ...deitado,
        perna: [
          [176, 119],
          [217, 96],
          [217, 82],
        ],
      },
    },
  ],
  "elevacao de calcanhar": [
    {
      legenda: "Em pé, com os pés apoiados perto de apoio firme.",
      apoio: "corrimao",
      pose: {
        ...emPe,
        braco: [
          [174, 79],
          [200, 79],
        ],
      },
    },
    {
      legenda: "Os calcanhares se elevam mantendo o antepé apoiado.",
      apoio: "corrimao",
      pose: {
        cabeca: [147, 20],
        ombro: [147, 44],
        quadril: [146, 91],
        braco: [
          [172, 74],
          [200, 79],
        ],
        perna: [
          [151, 119],
          [149, 135],
          [169, 150],
        ],
        outraPerna: [
          [143, 119],
          [139, 135],
          [153, 150],
        ],
      },
    },
  ],
  "equilibrio unipodal": [
    {
      legenda: "Em pé perto de um corrimão, com os dois pés apoiados.",
      apoio: "corrimao",
      pose: apoioFrontal,
    },
    {
      legenda: "O peso permanece sobre um pé e o outro deixa o chão.",
      apoio: "corrimao",
      pose: {
        ...apoioFrontal,
        cabeca: [151, 29],
        ombro: [151, 53],
        quadril: [151, 100],
        outraPerna: [
          [133, 117],
          [139, 128],
          [124, 131],
        ],
      },
    },
  ],
  "abducao de quadril": [
    {
      legenda: "Exemplo em pé com apoio lateral e os pés próximos.",
      apoio: "corrimao",
      pose: apoioFrontal,
    },
    {
      legenda: "Um membro se afasta lateralmente, com apoio disponível.",
      apoio: "corrimao",
      pose: {
        ...apoioFrontal,
        outraPerna: [
          [116, 121],
          [100, 141],
          [87, 144],
        ],
      },
    },
  ],
  "bird dog": [
    {
      legenda: "Em quatro apoios, com mãos e joelhos no colchonete.",
      apoio: "colchonete",
      pose: quatroApoios,
    },
    {
      legenda: "Braço e perna opostos se elevam, com o tronco estável.",
      apoio: "colchonete",
      pose: {
        ...quatroApoios,
        braco: [
          [220, 90],
          [250, 91],
        ],
        outraPerna: [
          [111, 93],
          [79, 97],
          [68, 110],
        ],
      },
    },
  ],
  "deslizamento na parede": [
    {
      legenda: "De frente para a parede, com os antebraços apoiados.",
      apoio: "parede",
      pose: {
        ...apoioFrontal,
        braco: [
          [174, 78],
          [176, 52],
        ],
        outroBraco: [
          [118, 78],
          [116, 52],
        ],
      },
    },
    {
      legenda: "Os antebraços deslizam pela parede dentro da amplitude orientada.",
      apoio: "parede",
      pose: {
        ...apoioFrontal,
        braco: [
          [171, 44],
          [177, 19],
        ],
        outroBraco: [
          [121, 44],
          [115, 19],
        ],
      },
    },
  ],
  agachamento: [
    {
      legenda: "Em pé, com apoio estável à frente.",
      apoio: "corrimao",
      pose: {
        ...emPe,
        braco: [
          [174, 79],
          [200, 79],
        ],
      },
    },
    {
      legenda: "Quadris e joelhos flexionados, com os pés apoiados.",
      apoio: "corrimao",
      pose: {
        cabeca: [149, 52],
        ombro: [139, 72],
        quadril: [118, 109],
        braco: [
          [172, 83],
          [200, 79],
        ],
        perna: [
          [155, 119],
          [145, 148],
          [169, 150],
        ],
        outraPerna: [
          [144, 118],
          [132, 148],
          [153, 150],
        ],
      },
    },
  ],
  "step-up": [
    {
      legenda: "Um pé está sobre o degrau com corrimão disponível.",
      apoio: "degrau",
      pose: {
        ...emPe,
        braco: [
          [174, 76],
          [202, 73],
        ],
        perna: [
          [190, 110],
          [193, 128],
          [214, 129],
        ],
        outraPerna: [
          [144, 126],
          [137, 149],
          [163, 150],
        ],
      },
    },
    {
      legenda: "De pé no degrau, com apoio ao alcance.",
      apoio: "degrau",
      pose: {
        cabeca: [214, 19],
        ombro: [212, 43],
        quadril: [212, 84],
        braco: [
          [208, 66],
          [201, 73],
        ],
        perna: [
          [215, 108],
          [211, 128],
          [232, 129],
        ],
        outraPerna: [
          [201, 106],
          [197, 128],
          [217, 129],
        ],
      },
    },
  ],
};

const posicionamentosDeTeste: Readonly<Record<string, Demonstracao>> = {
  "coluna:slump": [
    {
      legenda: "Posição de partida sentada. A imagem não representa a aplicação da manobra.",
      apoio: "mesa",
      pose: {
        ...sentado,
        braco: [
          [119, 86],
          [113, 108],
        ],
      },
    },
  ],
  "coluna:lasegue": [
    {
      legenda:
        "Posição de partida em decúbito dorsal. A imagem não representa a mobilização passiva.",
      apoio: "mesa",
      pose: {
        ...deitado,
        perna: [
          [184, 144],
          [229, 145],
          [235, 132],
        ],
        outraPerna: [
          [181, 142],
          [225, 142],
          [229, 129],
        ],
      },
    },
  ],
  "ombro:hawkins-kennedy": [
    {
      legenda:
        "Vista de perfil do posicionamento inicial com ombro e cotovelo flexionados. A força e a rotação da manobra não estão ilustradas.",
      apoio: "cadeira",
      pose: {
        ...sentado,
        braco: [
          [158, 65],
          [157, 102],
        ],
      },
    },
  ],
};

function corpo(legenda: string, apoio: Apoio, pose: Pose): QuadroIlustrado {
  return { legenda, apoio, pose };
}

function detalhe(legenda: string, imagem: Detalhe): QuadroIlustrado {
  return { legenda, detalhe: imagem };
}

const troncoSentado: Pose = {
  ...sentado,
  frontal: true,
  outroBraco: [
    [104, 85],
    [131, 75],
  ],
  braco: [
    [146, 85],
    [119, 75],
  ],
  perna: [
    [141, 116],
    [142, 148],
    [151, 150],
  ],
  outraPerna: [
    [114, 116],
    [113, 148],
    [104, 150],
  ],
};

const comCotovelosJuntoAoTronco: Pose = {
  ...apoioFrontal,
  braco: [
    [174, 80],
    [138, 77],
  ],
  outroBraco: [
    [117, 82],
    [115, 108],
  ],
};

const sentadoApoiado: Pose = {
  ...sentado,
  braco: [
    [145, 85],
    [171, 86],
  ],
};

const mobilidadeExercicios: Readonly<Record<string, Demonstracao>> = {
  "mobilidade de tornozelo": [
    detalhe("Vista aproximada do pé apoiado e do tornozelo.", "tornozelo-neutro"),
    detalhe("Exemplo de aproximação do dorso do pé em direção à perna.", "tornozelo-elevado"),
  ],
  "rotacao externa": [
    corpo(
      "Braço junto ao tronco com o cotovelo flexionado.",
      "corrimao",
      comCotovelosJuntoAoTronco,
    ),
    corpo("O antebraço se afasta do tronco enquanto o cotovelo permanece próximo.", "corrimao", {
      ...comCotovelosJuntoAoTronco,
      braco: [
        [174, 80],
        [210, 77],
      ],
    }),
  ],
  "fortalecimento de extensores": [
    detalhe("Antebraço apoiado e mão livre além da borda.", "punho-neutro"),
    detalhe(
      "A mão se eleva na extensão do punho. A resistência depende da prescrição.",
      "punho-estendido",
    ),
  ],
  "mobilidade toracica": [
    corpo("Um exemplo de início sentado com os pés apoiados.", "cadeira", troncoSentado),
    corpo("Exemplo de rotação torácica sentada, mantendo a pelve apoiada.", "cadeira", {
      ...troncoSentado,
      cabeca: [136, 42],
      ombro: [132, 64],
      braco: [
        [151, 82],
        [129, 74],
      ],
      outroBraco: [
        [116, 85],
        [143, 74],
      ],
    }),
  ],
  "inclinacao pelvica": [
    corpo("Deitado com os pés apoiados e joelhos flexionados.", "colchonete", deitado),
    corpo("A pelve muda de inclinação sem se elevar como na ponte.", "colchonete", {
      ...deitado,
      quadril: [138, 146],
      perna: [
        [165, 111],
        [195, 147],
        [218, 148],
      ],
    }),
  ],
  "dead bug": [
    corpo("Deitado, com joelhos flexionados e um braço elevado.", "colchonete", {
      ...deitado,
      braco: [
        [88, 113],
        [89, 87],
      ],
    }),
    corpo("Exemplo de alcance alternado mantendo o tronco apoiado.", "colchonete", {
      ...deitado,
      braco: [
        [66, 118],
        [42, 107],
      ],
      outraPerna: [
        [181, 137],
        [216, 135],
        [223, 125],
      ],
    }),
  ],
  "mobilidade assistida": [
    corpo("Deitado, com a mão oposta próxima do membro a exercitar.", "colchonete", {
      ...deitado,
      braco: [
        [104, 130],
        [130, 124],
      ],
      outroBraco: [
        [105, 138],
        [119, 126],
      ],
    }),
    corpo(
      "A outra mão acompanha o movimento do braço dentro da amplitude liberada.",
      "colchonete",
      {
        ...deitado,
        braco: [
          [105, 119],
          [114, 91],
        ],
        outroBraco: [
          [102, 123],
          [110, 104],
        ],
      },
    ),
  ],
  remada: [
    corpo("Exemplo em pé, com resistência ancorada e braços à frente.", "ancora", {
      ...emPe,
      braco: [
        [178, 67],
        [204, 79],
      ],
    }),
    corpo("O cotovelo se desloca para trás enquanto o tronco permanece estável.", "ancora", {
      ...emPe,
      braco: [
        [129, 85],
        [155, 82],
      ],
    }),
  ],
  "flexao e extensao": [
    corpo("Sentado com o braço confortavelmente apoiado.", "mesa-antebraco", sentadoApoiado),
    corpo("O antebraço se aproxima do braço, flexionando o cotovelo.", "mesa-antebraco", {
      ...sentadoApoiado,
      braco: [
        [145, 85],
        [139, 60],
      ],
    }),
  ],
  "pronacao e supinacao": [
    detalhe("Vista aproximada do antebraço apoiado com o dorso voltado para cima.", "dorso"),
    detalhe("O antebraço gira deixando a palma voltada para cima.", "palma"),
  ],
  "mobilidade de punho": [
    detalhe("O antebraço fica apoiado e a mão pode mover-se além da borda.", "punho-neutro"),
    detalhe(
      "Exemplo de flexão no punho. A direção deve seguir a orientação individual.",
      "punho-flexionado",
    ),
  ],
  "deslizamento tendineo": [
    detalhe("Exemplo de partida com os dedos estendidos.", "palma"),
    detalhe("Exemplo de flexão seletiva dos dedos, mantendo a base dos dedos estendida.", "gancho"),
  ],
  preensao: [
    detalhe("Mão aberta ao redor de um objeto apropriado.", "bola-aberta"),
    detalhe("Os dedos se curvam ao redor do objeto de forma controlada.", "bola-fechada"),
  ],
  "mobilidade dos dedos": [
    detalhe("Vista aproximada do pé, com os dedos estendidos.", "dedos-estendidos"),
    detalhe(
      "Os dedos mudam de posição enquanto o restante do pé permanece apoiado.",
      "dedos-flexionados",
    ),
  ],
};

const joelhoFlexionadoNaMaca: Pose = {
  ...deitado,
  perna: [
    [163, 109],
    [174, 147],
    [199, 149],
  ],
  outraPerna: [
    [181, 144],
    [223, 145],
    [233, 134],
  ],
};
const peLivreNaMaca: Pose = {
  ...deitadoEstendido,
  cabeca: [66, 141],
  ombro: [92, 142],
  quadril: [143, 142],
  perna: [
    [198, 143],
    [268, 147],
    [280, 153],
  ],
  outraPerna: [
    [192, 138],
    [263, 141],
    [275, 146],
  ],
};

const maisPosicionamentos: Readonly<Record<string, Demonstracao>> = {
  "coluna:valsalva": [
    {
      legenda: "Registro do relato clínico · sem técnica de execução",
      etapas: [
        { titulo: "Esforço relatado", descricao: "Contexto do esforço descrito pelo paciente." },
        {
          titulo: "Sintomas relatados",
          descricao: "O que aconteceu durante o esforço, se houve sintomas.",
        },
        {
          titulo: "Avaliação profissional",
          descricao: "Revisão do relato em conjunto com a história e o exame clínico.",
        },
      ],
    },
  ],
  "coluna:spurling": [
    {
      legenda: "Região cervical em posição neutra. Nenhuma manobra está representada.",
      detalhe: "regiao-cervical",
      somenteRegiao: true,
    },
  ],
  "joelho:estresse em valgo": [
    {
      legenda: "Articulação do joelho em vista anterior neutra. Nenhuma força está representada.",
      detalhe: "regiao-joelho",
      somenteRegiao: true,
    },
  ],
  "joelho:estresse em varo": [
    {
      legenda: "Articulação do joelho em vista anterior neutra. Nenhuma força está representada.",
      detalhe: "regiao-joelho",
      somenteRegiao: true,
    },
  ],
  "coluna:distracao cervical": [
    corpo(
      "Cabeça e tronco apoiados. A direção e a aplicação da tração não estão representadas.",
      "mesa",
      deitadoEstendido,
    ),
  ],
  "punho e mao:phalen": [
    detalhe(
      "Esquema da flexão dos punhos com as mãos próximas. Tempo, tolerância e execução dependem do profissional.",
      "phalen",
    ),
  ],
  "quadril:fadir": [
    corpo(
      "Posição inicial de flexão de quadril. Adução, rotação e aplicação passiva não estão representadas.",
      "mesa",
      {
        ...deitadoEstendido,
        perna: [
          [143, 100],
          [177, 118],
          [191, 121],
        ],
      },
    ),
  ],
  "quadril:faber": [
    corpo(
      "Vista superior de um membro flexionado com o tornozelo sobre a coxa oposta. A estabilização não está ilustrada.",
      "maca-superior",
      {
        cabeca: [67, 86],
        ombro: [94, 86],
        quadril: [149, 86],
        braco: [
          [111, 108],
          [142, 108],
        ],
        outroBraco: [
          [111, 62],
          [142, 62],
        ],
        perna: [
          [199, 96],
          [244, 96],
          [257, 99],
        ],
        outraPerna: [
          [180, 41],
          [191, 96],
          [206, 96],
        ],
      },
    ),
  ],
  "quadril:ober": [
    corpo(
      "Exemplo de partida em decúbito lateral, com membros sobrepostos. A estabilização e a adução passiva não estão ilustradas.",
      "mesa",
      {
        ...deitadoEstendido,
        cabeca: [68, 139],
        ombro: [92, 140],
        quadril: [145, 140],
        braco: [
          [109, 134],
          [131, 134],
        ],
        outraPerna: [
          [181, 133],
          [215, 129],
          [229, 132],
        ],
      },
    ),
  ],
  "ombro:jobe": [
    corpo(
      "Esquema do braço elevado. A projeção não define o plano escapular nem representa resistência.",
      "cadeira",
      {
        ...troncoSentado,
        braco: [
          [168, 70],
          [196, 74],
        ],
        outroBraco: [
          [99, 71],
          [74, 76],
        ],
      },
    ),
  ],
  "ombro:neer": [
    corpo(
      "Vista lateral do membro elevado. Estabilização e mobilização passiva dependem da técnica revisada.",
      "cadeira",
      {
        ...sentado,
        braco: [
          [143, 45],
          [153, 19],
        ],
      },
    ),
  ],
  "ombro:drop arm": [
    corpo(
      "Posição elevada do membro antes da descida. A assistência do profissional não está ilustrada.",
      "cadeira",
      {
        ...troncoSentado,
        braco: [
          [168, 65],
          [197, 65],
        ],
        outroBraco: [
          [107, 87],
          [106, 111],
        ],
      },
    ),
  ],
  "ombro:lift-off": [
    corpo(
      "O dorso da mão é posicionado atrás da região lombar, sem representar a resistência.",
      "cadeira",
      {
        ...sentado,
        braco: [
          [96, 88],
          [114, 101],
        ],
      },
    ),
  ],
  "ombro:speed": [
    corpo(
      "O braço está à frente para a avaliação. O esquema não representa a orientação da palma ou a resistência.",
      "cadeira",
      {
        ...sentado,
        braco: [
          [154, 65],
          [181, 63],
        ],
      },
    ),
  ],
  "ombro:yergason": [
    corpo(
      "Cotovelo flexionado e próximo do tronco. A supinação resistida não está ilustrada.",
      "cadeira",
      {
        ...sentado,
        braco: [
          [129, 92],
          [158, 89],
        ],
      },
    ),
  ],
  "cotovelo:cozen": [
    detalhe(
      "Vista do antebraço apoiado e do movimento do punho. A posição padronizada e a resistência dependem do profissional.",
      "punho-estendido",
    ),
  ],
  "cotovelo:mill": [
    detalhe(
      "Vista da flexão do punho. A manobra combinada e a progressão da carga não estão representadas.",
      "punho-flexionado",
    ),
  ],
  "cotovelo:maudsley": [
    detalhe(
      "Esquema do dedo médio em extensão com o antebraço apoiado. A aplicação de resistência não está representada.",
      "medio-estendido",
    ),
  ],
  "punho e mao:tinel": [
    detalhe(
      "Localização aproximada da região palmar do punho. A imagem não representa a percussão.",
      "regiao-carpal",
    ),
  ],
  "punho e mao:finkelstein": [
    detalhe(
      "Vista do polegar e do punho. A imagem não representa posicionamento final, força ou execução.",
      "polegar",
    ),
  ],
  "quadril:thomas": [
    corpo(
      "Visão aproximada do quadril com um membro flexionado e o outro apoiado. O controle pélvico não está ilustrado.",
      "mesa",
      {
        ...deitadoEstendido,
        outraPerna: [
          [143, 103],
          [164, 143],
          [182, 143],
        ],
      },
    ),
  ],
  "quadril:trendelenburg": [
    corpo(
      "Apoio em um membro ao lado do corrimão. Não há interpretação visual de resultado.",
      "corrimao",
      {
        ...apoioFrontal,
        outraPerna: [
          [133, 117],
          [139, 128],
          [124, 131],
        ],
      },
    ),
  ],
  "joelho:lachman": [
    corpo(
      "Posição com o joelho levemente flexionado. A força aplicada e a estabilização não estão representadas.",
      "mesa",
      {
        ...deitadoEstendido,
        perna: [
          [178, 129],
          [224, 147],
          [246, 148],
        ],
      },
    ),
  ],
  "joelho:mcmurray": [
    corpo(
      "Exemplo de joelho em flexão em decúbito dorsal. A rotação e o percurso passivo não estão representados.",
      "mesa",
      {
        ...deitadoEstendido,
        perna: [
          [134, 99],
          [166, 130],
          [182, 126],
        ],
      },
    ),
  ],
  "joelho:gaveta anterior": [
    corpo(
      "Posição aproximada com joelho flexionado e pé apoiado. O vetor de deslocamento da tíbia não está ilustrado.",
      "mesa",
      joelhoFlexionadoNaMaca,
    ),
  ],
  "joelho:gaveta posterior": [
    corpo(
      "Posição aproximada com joelho flexionado e pé apoiado. A avaliação do deslocamento da tíbia não está ilustrada.",
      "mesa",
      joelhoFlexionadoNaMaca,
    ),
  ],
  "joelho:thessaly": [
    corpo(
      "Apoio em um membro com leve flexão e suporte próximo. A rotação não está ilustrada.",
      "corrimao",
      {
        ...apoioFrontal,
        quadril: [150, 104],
        perna: [
          [165, 127],
          [160, 148],
          [173, 151],
        ],
        outraPerna: [
          [135, 120],
          [132, 133],
          [119, 134],
        ],
      },
    ),
  ],
  "tornozelo e pe:gaveta anterior": [
    detalhe(
      "Localização aproximada do retropé. A imagem não representa a estabilização ou a translação.",
      "retrope",
    ),
  ],
  "tornozelo e pe:inclinacao talar": [
    detalhe(
      "Vista da região talar. Inclinação, estabilização e força não estão representadas.",
      "retrope",
    ),
  ],
  "tornozelo e pe:thompson": [
    corpo(
      "Paciente apoiado na maca com o pé livre na borda. A compressão da panturrilha não está ilustrada.",
      "mesa",
      peLivreNaMaca,
    ),
  ],
  "tornozelo e pe:tinel do tibial posterior": [
    detalhe(
      "Vista aproximada do lado medial do tornozelo. A marca indica a região atrás do maléolo, sem representar a percussão.",
      "maleolo",
    ),
  ],
};

export function localizarDemonstracaoClinica(categoria: string, regiao: string, titulo: string) {
  const chave = normalizarBusca(titulo);
  const teste = normalizarBusca(regiao) + ":" + chave;
  if (categoria === "Exercícios") {
    return Object.hasOwn(demonstracoes, chave)
      ? demonstracoes[chave]
      : Object.hasOwn(mobilidadeExercicios, chave)
        ? mobilidadeExercicios[chave]
        : undefined;
  }
  if (categoria === "Testes especiais") {
    return Object.hasOwn(posicionamentosDeTeste, teste)
      ? posicionamentosDeTeste[teste]
      : Object.hasOwn(maisPosicionamentos, teste)
        ? maisPosicionamentos[teste]
        : undefined;
  }
  return undefined;
}
