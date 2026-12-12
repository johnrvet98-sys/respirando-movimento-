// Conteúdo original para revisão editorial, não aprovado para atendimento.
export type ConteudoClinico = { categoria:string; regiao:string; titulo:string; referencia:string; campos:Record<string,string> };
const lombar="https://www.nice.org.uk/guidance/ng59/chapter/Recommendations";
const tornozelo="https://pubmed.ncbi.nlm.nih.gov/33789434/";
export const conteudos: ConteudoClinico[] = [
 {categoria:"Protocolos",regiao:"Coluna",titulo:"Lombalgia mecânica",referencia:lombar,campos:{
 "Patologia e indicação":"Adultos com dor lombar inespecífica, após avaliação diferencial.",
 "Objetivos":"Recuperar função e participação nas atividades habituais.",
 "Contraindicações":"Investigar suspeita de trauma relevante, infecção, neoplasia ou déficit neurológico progressivo antes de iniciar. Alterações esfincterianas recentes, anestesia em sela ou déficit motor progressivo exigem avaliação emergencial.",
 "Fase aguda":"Educação individualizada e manutenção das atividades toleradas; avaliar impacto funcional.",
 "Fase subaguda":"Planejar atividade graduada conforme capacidades e preferências.",
 "Reabilitação":"Programa ativo individualizado, com reavaliação de função e tolerância.",
 "Retorno funcional":"Simular demandas habituais de forma progressiva.",
 "Critérios de progressão e alta":"Metas funcionais acordadas, autonomia e plano de autocuidado; sem prazo fixo."}},
 {categoria:"Protocolos",regiao:"Tornozelo e pé",titulo:"Entorse de tornozelo",referencia:tornozelo,campos:{
 "Patologia e indicação":"Entorse lateral confirmada após avaliação de lesões associadas.",
 "Objetivos":"Recuperar marcha, amplitude, controle postural e confiança.",
 "Contraindicações":"Suspeita de fratura, lesão sindesmótica ou comprometimento neurovascular requer avaliação apropriada. Investigar lesão sindesmótica e suspeita de fratura antes de testes de estresse.",
 "Fase aguda":"Avaliar necessidade de suporte externo e proteção da carga.",
 "Fase subaguda":"Mobilidade ativa protegida e progressão individualizada da carga.",
 "Reabilitação":"Treinar força, equilíbrio e coordenação conforme déficits.",
 "Retorno funcional":"Progredir para as demandas específicas da atividade.",
 "Critérios de progressão e alta":"Avaliar sintomas, estabilidade percebida e desempenho funcional; não usar apenas o tempo."}},
 {categoria:"Guias rápidos",regiao:"Geral",titulo:"Triagem de sinais de alerta",referencia:lombar,campos:{
 "Contexto":"Triagem de dor lombar; não constitui lista universal de emergência.",
 "Fazer":"Investigar causas específicas quando sintomas são novos ou mudam.",
 "Evitar":"Classificar automaticamente a queixa como mecânica.",
 "Sinais de alerta":"Suspeita de síndrome da cauda equina, infecção, câncer ou fratura exige investigação. A ausência de um sinal isolado não exclui doença grave; documentar incerteza e destino.",
 "Encaminhamento":"Suspeita de emergência neurológica requer atendimento imediato."}},
 {categoria:"Conduta clínica",regiao:"Geral",titulo:"Reavaliação",referencia:"https://www.nice.org.uk/guidance/ng211/chapter/Recommendations#rehabilitation-assessment",campos:{
 "Objetivo da sessão":"Comparar medidas iniciais e atuais de função.",
 "Intervenções":"Repetir medidas pertinentes, registrar resposta e discutir metas.",
 "Dosagem":"Individualizar após avaliação; sem dose padrão.",
 "Precauções":"Investigar piora inesperada antes de progredir. Comparar medidas sob condições equivalentes e investigar deterioração antes de aumentar carga.",
 "Reavaliação":"Documentar limitações restantes e decisão profissional."}},
 {categoria:"Testes especiais",regiao:"Ombro",titulo:"Jobe",referencia:"https://pmc.ncbi.nlm.nih.gov/articles/PMC5218987/",campos:{
 "Objetivo":"Investigar achados compatíveis com comprometimento do supraespinal.",
 "Execução":"Avaliação resistida de elevação no plano escapular; técnica e posição devem ser confirmadas pelo revisor antes da publicação.",
 "Interpretação":"Registrar dor e fraqueza separadamente. O resultado isolado não estabelece diagnóstico.",
 "Limitações":"Dor, esforço e outras alterações do ombro podem afetar o resultado.",
 "Contraindicações":"Não provocar resistência em suspeita de lesão aguda grave ou restrição pós-operatória. Não insistir em resistência máxima diante de dor aguda ou fraqueza súbita."}},
 {categoria:"Testes especiais",regiao:"Ombro",titulo:"Hawkins-Kennedy",referencia:"https://pmc.ncbi.nlm.nih.gov/articles/PMC5218987/",campos:{
 "Objetivo":"Investigar reprodução de sintomas relacionados à região subacromial.",
 "Execução":"Manobra passiva de rotação interna com ombro e cotovelo flexionados; confirmar técnica padronizada antes de publicar.",
 "Interpretação":"Reprodução de dor habitual é um achado provocativo, não confirmação isolada de uma patologia.",
 "Limitações":"Especificidade limitada; correlacionar com histórico e outros achados.",
 "Contraindicações":"Respeitar restrições de movimento, trauma recente e irritabilidade elevada. Não forçar rotação interna além da amplitude liberada."}},
 {categoria:"Exercícios",regiao:"Tornozelo e pé",titulo:"Equilíbrio unipodal",referencia:tornozelo,campos:{
 "Objetivo":"Controle postural e estabilidade funcional.",
 "Nível":"Individualizado",
 "Posição inicial":"Em pé próximo de apoio estável, sob supervisão quando necessário.",
 "Execução":"Transferir peso para um membro conforme liberação de carga e manter controle postural.",
 "Séries":"Definir pelo profissional","Repetições":"Definir pelo profissional","Duração":"Definir pelo profissional",
 "Progressão":"Reduzir apoio ou aumentar desafio somente após demonstrar controle.",
 "Precauções":"Risco de queda, restrição de carga e dor crescente. Manter apoio disponível e supervisão conforme risco; interromper se houver falseio."}},
 {categoria:"Exercícios",regiao:"Tornozelo e pé",titulo:"Mobilidade de tornozelo",referencia:tornozelo,campos:{
 "Objetivo":"Recuperar movimento ativo protegido.",
 "Nível":"Individualizado","Posição inicial":"Sentado com membro apoiado.",
 "Execução":"Movimentar o tornozelo dentro da amplitude liberada e tolerada.",
 "Séries":"Individualizar","Repetições":"Individualizar","Duração":"Individualizar",
 "Progressão":"Ampliar movimento ou carga após reavaliação.",
 "Precauções":"Respeitar restrições pós-operatórias e suspeitas de lesões associadas. Não ultrapassar limites de dorsiflexão ou flexão plantar prescritos após cirurgia."}},
 {categoria:"Materiais para pacientes",regiao:"Geral",titulo:"Registro de sintomas",referencia:lombar,campos:{
 "Orientações":"Anote atividades que ficaram difíceis, mudanças nos sintomas e dúvidas para a próxima consulta.",
 "Cuidados":"Siga as orientações individualizadas da equipe.",
 "Exercícios domiciliares":"Somente os selecionados pelo profissional responsável.",
 "Quando procurar ajuda":"Procure orientação se surgirem sintomas novos ou piora inesperada. Não espere registrar todos os sintomas para procurar atendimento em uma emergência."}},
 {categoria:"Decisão clínica",regiao:"Geral",titulo:"Raciocínio diferencial",referencia:"https://www.nationalacademies.org/read/21794/chapter/4",campos:{
 "Hipóteses":"Registrar possibilidades compatíveis com história e exame.",
 "Dados de avaliação":"Combinar achados subjetivos e objetivos.",
 "Sinais de alerta":"Registrar investigação e necessidade de encaminhamento. Registrar hipóteses alternativas e dados ainda não investigados; não concluir ausência de risco com exame incompleto.",
 "Alternativas":"Explicitar incerteza e diagnósticos diferenciais.",
 "Justificativa":"Documentar por que os achados sustentam ou enfraquecem cada hipótese; não produzir diagnóstico automático."}}
];

// Segunda série editorial; revisão profissional obrigatória.
conteudos.push(...[
  {
    "categoria": "Protocolos",
    "regiao": "Quadril",
    "titulo": "Osteoartrose do quadril",
    "referencia": "https://www.nice.org.uk/guidance/ng226/chapter/Recommendations",
    "campos": {
      "Patologia e indicação": "Dor e limitação funcional relacionadas à osteoartrose após avaliação.",
      "Objetivos": "Melhorar mobilidade, autonomia e capacidade de caminhar.",
      "Contraindicações": "Investigar dor súbita intensa, trauma ou quadro sistêmico. Dor aguda intensa com incapacidade de apoio ou febre requer avaliação antes do exercício.",
      "Fase aguda": "Identificar atividades limitadas e orientar manejo de carga.",
      "Fase subaguda": "Introduzir exercício terapêutico adaptado e educação.",
      "Reabilitação": "Desenvolver força e capacidade aeróbica conforme tolerância.",
      "Retorno funcional": "Treinar tarefas relevantes, como caminhar e levantar de cadeira.",
      "Critérios de progressão e alta": "Reavaliar função, metas e autonomia; considerar encaminhamento se limitação persistir."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Joelho",
    "titulo": "Osteoartrose do joelho",
    "referencia": "https://www.nice.org.uk/guidance/ng226/chapter/Recommendations",
    "campos": {
      "Patologia e indicação": "Osteoartrose sintomática do joelho após avaliação.",
      "Objetivos": "Melhorar capacidade de caminhar, subir degraus e realizar tarefas.",
      "Contraindicações": "Articulação quente e muito inchada ou trauma exige avaliação diferencial. Articulação agudamente quente e edemaciada requer avaliação de causas alternativas.",
      "Fase aguda": "Avaliar marcha, sintomas e necessidades de suporte.",
      "Fase subaguda": "Organizar exercício de força e atividade aeróbica adaptados.",
      "Reabilitação": "Aumentar demanda funcional progressivamente.",
      "Retorno funcional": "Praticar tarefas cotidianas de acordo com metas.",
      "Critérios de progressão e alta": "Comparar função, dor e participação; estabelecer continuidade do exercício."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Joelho",
    "titulo": "Dor patelofemoral",
    "referencia": "https://bjsm.bmj.com/content/58/24/1486",
    "campos": {
      "Patologia e indicação": "Dor anterior do joelho associada à carga, após exclusão de outras causas.",
      "Objetivos": "Recuperar tolerância a escadas, agachamento e atividade física.",
      "Contraindicações": "Investigar trauma, bloqueio articular ou derrame importante. Investigar derrame importante ou instabilidade antes de aumentar demanda do joelho.",
      "Fase aguda": "Mapear atividades provocativas e ajustar demanda temporariamente.",
      "Fase subaguda": "Introduzir exercícios de joelho e, quando indicado, quadril.",
      "Reabilitação": "Progredir carga muscular com educação e monitoramento da resposta.",
      "Retorno funcional": "Retomar demandas específicas do trabalho ou esporte.",
      "Critérios de progressão e alta": "Reavaliar tarefas provocativas e metas relatadas pelo paciente."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Ombro",
    "titulo": "Tendinopatia do manguito rotador",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Patologia e indicação": "Adultos com suspeita clínica de tendinopatia após avaliação diferencial.",
      "Objetivos": "Recuperar capacidade de alcançar, elevar e transportar objetos.",
      "Contraindicações": "Trauma com perda súbita de força ou suspeita de lesão grave exige investigação. Adaptar resistência à irritabilidade e excluir ruptura aguda quando indicada.",
      "Fase aguda": "Identificar limitações, demanda ocupacional e irritabilidade.",
      "Fase subaguda": "Planejar movimento ativo e exercício conforme avaliação.",
      "Reabilitação": "Progredir força e capacidade de carga com plano individualizado.",
      "Retorno funcional": "Preparar retorno a tarefas acima da cabeça quando pertinente.",
      "Critérios de progressão e alta": "Comparar medidas de função e tolerância às demandas específicas."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Cotovelo",
    "titulo": "Epicondilalgia lateral",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36453071/",
    "campos": {
      "Patologia e indicação": "Dor lateral do cotovelo relacionada a tarefas de preensão e carga.",
      "Objetivos": "Melhorar função da mão e tolerância ocupacional.",
      "Contraindicações": "Investigar trauma, sintomas neurológicos e dor referida. Investigar sintomas de comprometimento neural antes de progredir resistência.",
      "Fase aguda": "Avaliar preensão, atividades provocativas e demanda repetitiva.",
      "Fase subaguda": "Planejar exercício resistido adaptado à irritabilidade.",
      "Reabilitação": "Progredir capacidade dos extensores e demandas de preensão.",
      "Retorno funcional": "Treinar tarefas de trabalho ou esporte.",
      "Critérios de progressão e alta": "Reavaliar função, sintomas e força de preensão conforme instrumentos adequados."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Lachman",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/35949377/",
    "campos": {
      "Objetivo": "Investigar integridade funcional do ligamento cruzado anterior.",
      "Execução": "Com joelho em flexão leve, estabilizar fêmur e avaliar translação anterior da tíbia; confirmar técnica padronizada com revisor.",
      "Interpretação": "Comparar translação e qualidade do ponto final com lado contralateral.",
      "Limitações": "Dor, defesa muscular e lesões associadas podem modificar o achado.",
      "Contraindicações": "Não realizar manobras provocativas em suspeita de fratura ou restrição cirúrgica. Interromper diante de dor intensa ou suspeita de lesão multiligamentar instável."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "McMurray",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/27693100/",
    "campos": {
      "Objetivo": "Investigar sinais compatíveis com lesão meniscal.",
      "Execução": "Avaliação passiva com flexão e rotação tibial durante movimento do joelho; técnica específica deve ser revisada.",
      "Interpretação": "Registrar dor habitual, localização e ressalto; não confirmar lesão isoladamente.",
      "Limitações": "Resultado negativo não exclui lesão meniscal.",
      "Contraindicações": "Evitar em trauma grave, bloqueio doloroso ou restrição pós-operatória. Evitar rotação forçada em joelho bloqueado ou após reparo meniscal sem liberação."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Quadril",
    "titulo": "Sentar e levantar",
    "referencia": "https://www.nice.org.uk/guidance/ng226/chapter/Recommendations",
    "campos": {
      "Objetivo": "Força funcional e transferência.",
      "Nível": "Individualizado",
      "Posição inicial": "Sentado em cadeira firme.",
      "Execução": "Levantar e sentar com controle, usando apoio quando necessário.",
      "Séries": "Definir após avaliação",
      "Repetições": "Definir após avaliação",
      "Duração": "Definir após avaliação",
      "Progressão": "Adaptar altura da cadeira e assistência conforme desempenho.",
      "Precauções": "Risco de queda, restrições de carga e sintomas inesperados. Usar cadeira estável e adaptar altura; não exceder carga liberada."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Joelho",
    "titulo": "Extensão de joelho",
    "referencia": "https://bjsm.bmj.com/content/58/24/1486",
    "campos": {
      "Objetivo": "Capacidade do quadríceps.",
      "Nível": "Individualizado",
      "Posição inicial": "Sentado com apoio estável.",
      "Execução": "Estender o joelho na amplitude definida pelo fisioterapeuta e retornar com controle.",
      "Séries": "Definir após avaliação",
      "Repetições": "Definir após avaliação",
      "Duração": "Definir após avaliação",
      "Progressão": "Ajustar resistência e amplitude conforme resposta.",
      "Precauções": "Respeitar restrições pós-operatórias e irritabilidade. Confirmar restrições do mecanismo extensor e do procedimento realizado."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Quadril",
    "titulo": "Abdução de quadril",
    "referencia": "https://bjsm.bmj.com/content/58/24/1486",
    "campos": {
      "Objetivo": "Capacidade dos abdutores de quadril.",
      "Nível": "Individualizado",
      "Posição inicial": "Posição estável escolhida pelo profissional.",
      "Execução": "Afastar o membro lateralmente mantendo controle do tronco.",
      "Séries": "Definir após avaliação",
      "Repetições": "Definir após avaliação",
      "Duração": "Definir após avaliação",
      "Progressão": "Ajustar resistência e posição segundo avaliação.",
      "Precauções": "Evitar compensações e respeitar restrições de carga. Respeitar restrições após reparo dos abdutores ou artroplastia."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Ombro",
    "titulo": "Rotação externa",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Objetivo": "Capacidade dos rotadores externos.",
      "Nível": "Individualizado",
      "Posição inicial": "Sentado ou em pé com braço apoiado junto ao tronco.",
      "Execução": "Realizar rotação externa na amplitude liberada.",
      "Séries": "Definir após avaliação",
      "Repetições": "Definir após avaliação",
      "Duração": "Definir após avaliação",
      "Progressão": "Progredir resistência conforme tolerância e controle.",
      "Precauções": "Respeitar restrições pós-operatórias e sinais de lesão aguda. Confirmar limites de rotação após reparo do subescapular."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Cotovelo",
    "titulo": "Fortalecimento de extensores",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36453071/",
    "campos": {
      "Objetivo": "Capacidade dos extensores do punho.",
      "Nível": "Individualizado",
      "Posição inicial": "Antebraço apoiado em posição confortável.",
      "Execução": "Executar extensão de punho contra resistência selecionada pelo profissional.",
      "Séries": "Definir após avaliação",
      "Repetições": "Definir após avaliação",
      "Duração": "Definir após avaliação",
      "Progressão": "Ajustar carga e volume pela resposta funcional.",
      "Precauções": "Evitar progressão diante de piora persistente ou sintomas neurológicos. Reduzir resistência diante de agravamento persistente ou perda de força inesperada."
    }
  }
]);

conteudos.push(...[
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Orientações domiciliares",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Orientações": "Reserve um momento para revisar o plano combinado com seu fisioterapeuta. Anote dúvidas e dificuldades.",
      "Cuidados": "Não altere a carga ou frequência por conta própria. Confirme as restrições individuais.",
      "Exercícios domiciliares": "Inserir somente os exercícios, parâmetros e precauções definidos no atendimento.",
      "Quando procurar ajuda": "Entre em contato com a equipe se houver piora inesperada ou dificuldade para executar o plano; em emergência, procure atendimento imediato. Interrompa o exercício se surgir fraqueza nova, desmaio ou falta de ar súbita e procure atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Preparação para consulta",
    "referencia": "https://www.nice.org.uk/guidance/ng197/chapter/Recommendations",
    "campos": {
      "Orientações": "Leve exames pertinentes, lista de medicamentos e informações sobre tratamentos anteriores. Preparar perguntas e preferências para decisão compartilhada.",
      "Cuidados": "Informe cirurgias, restrições, alergias e mudanças recentes de saúde.",
      "Exercícios domiciliares": "Leve o plano anterior, se houver, para revisão.",
      "Quando procurar ajuda": "Não aguarde a consulta marcada se houver uma emergência. Leve a lista de medicamentos e restrições, mas não espere a consulta em caso de emergência."
    }
  }
]);

// Ampliação editorial: referências gerais e fichas condicionadas à revisão específica.
conteudos.push(...[
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Vértebra lombar",
    "referencia": "https://www.nice.org.uk/guidance/ng37",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar estabilidade vertebral, exame neurológico e restrições de mobilização. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar transferências e marcha com proteção definida pela equipe.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Confirmar estabilidade vertebral, restrições de flexão, rotação e carga; novo déficit motor, alteração esfincteriana ou anestesia perineal exige atendimento emergencial.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar transferências e marcha com proteção definida pela equipe conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Úmero",
    "referencia": "https://www.nice.org.uk/guidance/ng38",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar segmento fraturado, estabilidade e restrições de movimento do ombro ou cotovelo. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar alcance e atividades de membro superior após liberação.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Conferir integridade neurovascular e estabilidade da fratura; não aplicar resistência ou apoio no braço sem autorização.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar alcance e atividades de membro superior após liberação conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Rádio e ulna",
    "referencia": "https://www.nice.org.uk/guidance/ng38",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar nível da fratura, estabilidade e restrições de rotação e carga. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar preensão e tarefas manuais após liberação.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Confirmar estabilidade da articulação radioulnar e restrições de rotação do antebraço; dor crescente sob imobilização requer avaliação urgente.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar preensão e tarefas manuais após liberação conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Patela",
    "referencia": "https://www.nice.org.uk/guidance/ng38",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar integridade do mecanismo extensor e limites de flexão e apoio. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar marcha, transferências e escadas após liberação.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Confirmar integridade do mecanismo extensor e limites de flexão e extensão resistida.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar marcha, transferências e escadas após liberação conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Cóccix",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11836747/",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar diagnóstico diferencial, tolerância ao sentar e orientações médicas. A referência é ponto de partida para revisão, não validação de protocolo específico. Revisão de coccigodinia, não protocolo específico de consolidação de fratura.",
      "Objetivos": "Preservar função permitida e recuperar transferências e tolerância às posições habituais.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Evitar pressão direta dolorosa; sintomas neurológicos ou esfincterianos novos exigem investigação urgente.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar transferências e tolerância às posições habituais conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Fêmur",
    "referencia": "https://www.nice.org.uk/guidance/cg124",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar localização da fratura, procedimento e autorização de apoio; diretriz citada é específica de quadril. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar marcha com dispositivo apropriado e transferências.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Confirmar localização, fixação e carga permitida; não extrapolar recomendações de fratura proximal para diáfise ou segmento distal.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar marcha com dispositivo apropriado e transferências conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Tíbia e fíbula",
    "referencia": "https://www.nice.org.uk/guidance/ng37",
    "campos": {
      "Patologia e indicação": "Roteiro editorial para reabilitação de fratura confirmada; documentar estabilidade, condição de partes moles e autorização de carga. A referência é ponto de partida para revisão, não validação de protocolo específico.",
      "Objetivos": "Preservar função permitida e recuperar marcha e retorno progressivo às demandas de apoio.",
      "Contraindicações": "Não iniciar mobilização ou carga sem conhecer restrições aplicáveis. Suspeita de complicação neurovascular, infecção ou deterioração exige avaliação apropriada. Vigiar sinais de síndrome compartimental; dor intensa crescente, alterações sensitivas ou motoras exigem atendimento urgente.",
      "Fase aguda": "Registrar tratamento ortopédico, restrições e necessidades de assistência; não presumir estabilidade.",
      "Fase subaguda": "Reavaliar restrições e função, selecionar atividades expressamente permitidas pela equipe.",
      "Reabilitação": "Progressão individualizada após confirmação de liberação clínica; documentar resposta.",
      "Retorno funcional": "Treinar marcha e retorno progressivo às demandas de apoio conforme metas e autorização.",
      "Critérios de progressão e alta": "Confirmação de restrições atualizadas, metas funcionais e autonomia segura; sem calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Hérnia discal lombar",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Patologia e indicação": "Confirmar diagnóstico e registrar sintomas radiculares e impacto funcional. Referência geral para revisão de aplicabilidade.",
      "Objetivos": "Melhorar mobilidade e participação toleradas.",
      "Contraindicações": "Investigar sinais de alerta, trauma relevante e restrições individuais antes de intervir. Não progredir exercícios diante de déficit neurológico progressivo; suspeita de cauda equina exige emergência.",
      "Fase aguda": "Mapear limitações e ajustar atividades conforme avaliação.",
      "Fase subaguda": "Selecionar estratégias ativas individualizadas compatíveis com os achados.",
      "Reabilitação": "Reavaliar função e progredir demandas toleradas.",
      "Retorno funcional": "Praticar tarefas relevantes para o paciente.",
      "Critérios de progressão e alta": "Comparar metas funcionais, segurança e autonomia; documentar necessidade de encaminhamento."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Estenose lombar",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Patologia e indicação": "Confirmar diagnóstico e registrar tolerância à marcha e sintomas neurológicos. Referência geral para revisão de aplicabilidade.",
      "Objetivos": "Melhorar capacidade de caminhar e realizar tarefas.",
      "Contraindicações": "Investigar sinais de alerta, trauma relevante e restrições individuais antes de intervir. Diferenciar limitação vascular de sintomas neurogênicos; investigar perda de força progressiva.",
      "Fase aguda": "Mapear limitações e ajustar atividades conforme avaliação.",
      "Fase subaguda": "Selecionar estratégias ativas individualizadas compatíveis com os achados.",
      "Reabilitação": "Reavaliar função e progredir demandas toleradas.",
      "Retorno funcional": "Praticar tarefas relevantes para o paciente.",
      "Critérios de progressão e alta": "Comparar metas funcionais, segurança e autonomia; documentar necessidade de encaminhamento."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Espondilolistese",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Patologia e indicação": "Confirmar diagnóstico e registrar estabilidade e sintomas neurológicos. Referência geral para revisão de aplicabilidade.",
      "Objetivos": "Melhorar função e controle de carga.",
      "Contraindicações": "Investigar sinais de alerta, trauma relevante e restrições individuais antes de intervir. Confirmar estabilidade e restrições antes de carga ou movimentos provocativos.",
      "Fase aguda": "Mapear limitações e ajustar atividades conforme avaliação.",
      "Fase subaguda": "Selecionar estratégias ativas individualizadas compatíveis com os achados.",
      "Reabilitação": "Reavaliar função e progredir demandas toleradas.",
      "Retorno funcional": "Praticar tarefas relevantes para o paciente.",
      "Critérios de progressão e alta": "Comparar metas funcionais, segurança e autonomia; documentar necessidade de encaminhamento."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Instabilidade crônica",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33789434/",
    "campos": {
      "Patologia e indicação": "Confirmar diagnóstico e registrar episódios de falseio e controle postural. Referência geral para revisão de aplicabilidade.",
      "Objetivos": "Melhorar equilíbrio e estabilidade funcional.",
      "Contraindicações": "Investigar sinais de alerta, trauma relevante e restrições individuais antes de intervir. Avaliar risco de queda e excluir lesão aguda associada antes de treino instável.",
      "Fase aguda": "Mapear limitações e ajustar atividades conforme avaliação.",
      "Fase subaguda": "Selecionar estratégias ativas individualizadas compatíveis com os achados.",
      "Reabilitação": "Reavaliar função e progredir demandas toleradas.",
      "Retorno funcional": "Praticar tarefas relevantes para o paciente.",
      "Critérios de progressão e alta": "Comparar metas funcionais, segurança e autonomia; documentar necessidade de encaminhamento."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Coluna",
    "titulo": "Mobilidade torácica",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo": "mobilidade do tronco",
      "Nível": "Individualizado",
      "Posição inicial": "sentado com apoio",
      "Execução": "movimentar o tronco na amplitude definida pelo profissional",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Não forçar rotação ou extensão em suspeita de fratura vertebral."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Coluna",
    "titulo": "Inclinação pélvica",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo": "controle de movimento",
      "Nível": "Individualizado",
      "Posição inicial": "deitado com apoio",
      "Execução": "realizar movimento pélvico suave na amplitude orientada",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Evitar amplitude que agrave sintomas irradiados ou contrarie restrições vertebrais."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Coluna",
    "titulo": "Ponte",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo": "controle lombo-pélvico",
      "Nível": "Individualizado",
      "Posição inicial": "deitado com joelhos flexionados",
      "Execução": "elevar a pelve conforme orientação e retornar com controle",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Adaptar amplitude e interromper se houver agravamento neurológico ou lombar inesperado."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Quadril",
    "titulo": "Ponte",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo": "capacidade muscular e controle",
      "Nível": "Individualizado",
      "Posição inicial": "deitado com joelhos flexionados",
      "Execução": "elevar a pelve conforme orientação e retornar com controle",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Confirmar limites de extensão e carga após cirurgia de quadril."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Joelho",
    "titulo": "Agachamento",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo": "função de membros inferiores",
      "Nível": "Individualizado",
      "Posição inicial": "em pé com apoio disponível",
      "Execução": "flexionar quadris e joelhos dentro da amplitude liberada",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Adaptar profundidade, suporte e carga; não insistir diante de falseio ou bloqueio."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Joelho",
    "titulo": "Step-up",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo": "capacidade de subir degraus",
      "Nível": "Individualizado",
      "Posição inicial": "junto a degrau estável com apoio",
      "Execução": "subir e descer conforme técnica orientada",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Usar degrau estável e apoio; não progredir altura sem controle adequado."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Tornozelo e pé",
    "titulo": "Elevação de calcanhar",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33789434/",
    "campos": {
      "Objetivo": "capacidade dos flexores plantares",
      "Nível": "Individualizado",
      "Posição inicial": "em posição estável com apoio",
      "Execução": "elevar e baixar calcanhares conforme liberação de carga",
      "Séries": "Definir pelo profissional",
      "Repetições": "Definir pelo profissional",
      "Duração": "Definir pelo profissional",
      "Progressão": "Ajustar amplitude, assistência e resistência após reavaliação.",
      "Precauções": "Respeitar restrições de movimento e carga, risco de queda e resposta aos sintomas. Referência geral; confirmar adequação específica. Excluir suspeita de ruptura do Aquiles e respeitar restrições de carga."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Geral",
    "titulo": "Avaliação inicial",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Objetivo da sessão": "Documentar história, função, objetivos e medidas iniciais.",
      "Intervenções": "Selecionar e registrar intervenções pelo profissional.",
      "Dosagem": "Individualizar e documentar parâmetros.",
      "Precauções": "Verificar restrições, alterações clínicas e consentimento. Documentar consentimento, restrições, risco de queda e triagem antes de testes provocativos.",
      "Reavaliação": "Registrar resposta e próximos passos."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Geral",
    "titulo": "Sessão de acompanhamento",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Objetivo da sessão": "Registrar resposta anterior e revisar objetivos da sessão.",
      "Intervenções": "Selecionar e registrar intervenções pelo profissional.",
      "Dosagem": "Individualizar e documentar parâmetros.",
      "Precauções": "Verificar restrições, alterações clínicas e consentimento. Confirmar alterações de medicação, cirurgia e restrições desde a sessão anterior.",
      "Reavaliação": "Registrar resposta e próximos passos."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Geral",
    "titulo": "Planejamento de alta",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Objetivo da sessão": "Comparar metas, autonomia e necessidades de continuidade.",
      "Intervenções": "Selecionar e registrar intervenções pelo profissional.",
      "Dosagem": "Individualizar e documentar parâmetros.",
      "Precauções": "Verificar restrições, alterações clínicas e consentimento. Registrar limitações restantes, orientações de retorno e necessidades de seguimento.",
      "Reavaliação": "Registrar resposta e próximos passos."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Geral",
    "titulo": "Encaminhamento",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Contexto": "Registrar motivo, urgência avaliada pelo profissional e destino.",
      "Fazer": "Documentar achados, restrições e decisão profissional.",
      "Evitar": "Usar regras genéricas como substituição da avaliação individual.",
      "Sinais de alerta": "Investigar alterações inesperadas e possíveis complicações. Definir urgência, serviço de destino e orientação de retorno; não adiar atendimento emergencial.",
      "Encaminhamento": "Definir necessidade e urgência segundo avaliação clínica."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Geral",
    "titulo": "Precauções pós-operatórias",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Contexto": "Conferir instruções cirúrgicas e restrições de carga e movimento.",
      "Fazer": "Documentar achados, restrições e decisão profissional.",
      "Evitar": "Usar regras genéricas como substituição da avaliação individual.",
      "Sinais de alerta": "Investigar alterações inesperadas e possíveis complicações. Dispneia súbita, dor torácica ou perda neurovascular nova exigem atendimento imediato.",
      "Encaminhamento": "Definir necessidade e urgência segundo avaliação clínica."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Geral",
    "titulo": "Reavaliação funcional",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Contexto": "Comparar medidas e tarefas relevantes com avaliação inicial.",
      "Fazer": "Documentar achados, restrições e decisão profissional.",
      "Evitar": "Usar regras genéricas como substituição da avaliação individual.",
      "Sinais de alerta": "Investigar alterações inesperadas e possíveis complicações. Interromper teste se surgirem sintomas novos preocupantes; investigar antes de repetir.",
      "Encaminhamento": "Definir necessidade e urgência segundo avaliação clínica."
    }
  }
]);

// Terceira série: fichas originais para revisão; fontes gerais explicitadas onde necessário.
conteudos.push(...[
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Cervicalgia",
    "referencia": "https://doi.org/10.2519/jospt.2017.0302",
    "campos": {
      "Patologia e indicação": "Dor cervical após triagem de causas específicas; caracterizar mobilidade e sintomas irradiados.",
      "Objetivos": "Recuperar movimento confortável e função cotidiana.",
      "Contraindicações": "Trauma relevante, suspeita vascular, mielopatia ou déficit progressivo exigem avaliação apropriada. Não realizar manipulação diante de suspeita de lesão vascular ou instabilidade; sintomas neurológicos súbitos exigem urgência.",
      "Fase aguda": "Registrar amplitude, irritabilidade e tarefas limitadas; orientar atividade tolerada.",
      "Fase subaguda": "Selecionar mobilidade ativa e exercícios de controle conforme classificação clínica.",
      "Reabilitação": "Desenvolver resistência cervical e escapular de forma individualizada.",
      "Retorno funcional": "Treinar demandas ocupacionais e atividades sustentadas.",
      "Critérios de progressão e alta": "Comparar função, amplitude e metas; orientar continuidade e reavaliação."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Dorsalgia",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/39488357/",
    "campos": {
      "Patologia e indicação": "Dor torácica; referência geral de reabilitação, não diretriz específica. Investigar origem musculoesquelética e outras causas.",
      "Objetivos": "Recuperar tolerância a movimentos e tarefas de tronco.",
      "Contraindicações": "Dor torácica associada a falta de ar, sintomas sistêmicos, trauma ou déficit neurológico requer investigação imediata conforme quadro. Diretriz ACR de investigação por imagem, não de tratamento fisioterapêutico: considerar causas infecciosas, neoplásicas e inflamatórias e sinais de mielopatia. Dor torácica com dispneia ou mal-estar súbito exige avaliação emergencial.",
      "Fase aguda": "Caracterizar localização, relação com movimento e respiração; não presumir origem mecânica.",
      "Fase subaguda": "Após avaliação, selecionar mobilidade confortável e ajustar demanda funcional.",
      "Reabilitação": "Progredir capacidade de tronco e cintura escapular conforme achados.",
      "Retorno funcional": "Retomar tarefas de alcance, rotação e permanência em posições.",
      "Critérios de progressão e alta": "Documentar resposta funcional e ausência de deterioração; encaminhar se evolução atípica."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Radiculopatia cervical",
    "referencia": "https://doi.org/10.2519/jospt.2017.0302",
    "campos": {
      "Patologia e indicação": "Sintomas cervicobraquiais compatíveis com comprometimento radicular após avaliação diferencial.",
      "Objetivos": "Melhorar função do membro superior e acompanhar sintomas neurológicos.",
      "Contraindicações": "Déficit motor progressivo, sinais de mielopatia ou suspeita vascular exigem avaliação apropriada. Alterações de marcha, destreza manual ou força progressiva requerem investigação de mielopatia.",
      "Fase aguda": "Registrar distribuição de sintomas, força, sensibilidade e reflexos; identificar posições provocativas.",
      "Fase subaguda": "Selecionar movimento e exercício tolerados, monitorando sintomas distais.",
      "Reabilitação": "Progredir capacidade cervical e escapular sem agravar déficit neurológico.",
      "Retorno funcional": "Retomar atividades de braço e pescoço conforme função.",
      "Critérios de progressão e alta": "Reavaliar exame neurológico e função; encaminhar se houver progressão de déficit."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Coluna",
    "titulo": "Síndrome facetária",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Patologia e indicação": "Hipótese de dor relacionada a articulações facetárias; exame isolado não confirma gerador de dor. Fonte geral para lombalgia.",
      "Objetivos": "Melhorar função e tolerância às demandas de coluna.",
      "Contraindicações": "Investigar trauma, sinais neurológicos e causas sistêmicas. Não presumir origem facetária por um teste provocativo isolado.",
      "Fase aguda": "Caracterizar movimentos provocativos e limitações sem rotular anatomia como causa definitiva.",
      "Fase subaguda": "Planejar atividade e mobilidade graduadas conforme resposta.",
      "Reabilitação": "Desenvolver capacidade de tronco e estratégias de autocuidado.",
      "Retorno funcional": "Retomar tarefas de extensão, rotação e carga conforme tolerância.",
      "Critérios de progressão e alta": "Metas funcionais e autonomia; rever hipótese se resposta inadequada."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Ombro",
    "titulo": "Síndrome de dor subacromial",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Patologia e indicação": "Dor do ombro relacionada à elevação e carga; investigar diagnósticos alternativos.",
      "Objetivos": "Recuperar alcance e capacidade de trabalho.",
      "Contraindicações": "Trauma com perda abrupta de função, suspeita de luxação ou lesão grave exige investigação. Investigar perda súbita de força após trauma antes de resistência.",
      "Fase aguda": "Identificar demanda provocativa, amplitude e capacidade muscular.",
      "Fase subaguda": "Selecionar exercício ativo e resistência ajustada à irritabilidade.",
      "Reabilitação": "Progredir capacidade do manguito e tarefas de alcance.",
      "Retorno funcional": "Treinar demandas acima da cabeça quando pertinentes.",
      "Critérios de progressão e alta": "Comparar função e capacidade de carga; não depender de teste provocativo isolado."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Ombro",
    "titulo": "Capsulite adesiva",
    "referencia": "https://doi.org/10.2519/jospt.2013.0302",
    "campos": {
      "Patologia e indicação": "Limitação de amplitude ativa e passiva compatível com quadro capsular após avaliação.",
      "Objetivos": "Melhorar função e amplitude respeitando irritabilidade.",
      "Contraindicações": "Investigar trauma, infecção, restrições cirúrgicas e diagnóstico diferencial. Não forçar amplitude em quadro altamente irritável; excluir restrições estruturais e pós-operatórias.",
      "Fase aguda": "Registrar amplitude e dor; evitar mobilização agressiva em irritabilidade elevada.",
      "Fase subaguda": "Selecionar mobilidade graduada conforme resposta e fase clínica.",
      "Reabilitação": "Progredir movimento e capacidade muscular individualmente.",
      "Retorno funcional": "Treinar vestir-se, higiene e alcance conforme metas.",
      "Critérios de progressão e alta": "Comparar amplitude, função e autonomia sem exigir prazo fixo."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Cotovelo",
    "titulo": "Epicondilalgia medial",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8190485/",
    "campos": {
      "Patologia e indicação": "Dor medial associada à carga dos flexores/pronadores; fonte geral, evidência específica a revisar. Revisão clínica de tendinopatias do cotovelo; diferenciar comprometimento ulnar e ligamentar antes de aplicar carga.",
      "Objetivos": "Recuperar preensão e tolerância à carga.",
      "Contraindicações": "Investigar neuropatia ulnar, lesão ligamentar e trauma. Considerar instabilidade ligamentar e sintomas no território ulnar.",
      "Fase aguda": "Mapear demanda repetitiva e sintomas associados.",
      "Fase subaguda": "Introduzir resistência individualizada conforme tolerância.",
      "Reabilitação": "Progredir capacidade de flexores/pronadores e preensão.",
      "Retorno funcional": "Simular tarefas ocupacionais e esportivas autorizadas.",
      "Critérios de progressão e alta": "Reavaliar força, função e sintomas; encaminhar se alterações neurológicas."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Cotovelo",
    "titulo": "Luxação de cotovelo",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40314037/",
    "campos": {
      "Patologia e indicação": "Luxação já reduzida e avaliada pela equipe ortopédica; distinguir simples de complexa.",
      "Objetivos": "Recuperar amplitude e função preservando estabilidade.",
      "Contraindicações": "Não manipular luxação não reduzida; respeitar restrições de estabilidade, fratura e cirurgia. Alteração neurovascular após luxação exige avaliação urgente; respeitar arco de movimento liberado.",
      "Fase aguda": "Confirmar estabilidade e instruções de proteção.",
      "Fase subaguda": "Iniciar movimento autorizado conforme classificação e liberação.",
      "Reabilitação": "Progredir amplitude e força sem comprometer estabilidade.",
      "Retorno funcional": "Retomar apoio, alcance e carga somente após liberação.",
      "Critérios de progressão e alta": "Reavaliar estabilidade, função e restrições; não usar calendário universal."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Punho e mão",
    "titulo": "Tenossinovite de De Quervain",
    "referencia": "https://doi.org/10.1001/jamanetworkopen.2023.37001",
    "campos": {
      "Patologia e indicação": "Dor radial do punho associada aos tendões do primeiro compartimento; confirmar diferencial.",
      "Objetivos": "Melhorar uso do polegar e tarefas de preensão.",
      "Contraindicações": "Investigar trauma, dor óssea, infecção e alterações sensitivas. Não forçar desvio do punho diante de trauma ou suspeita de fratura.",
      "Fase aguda": "Registrar atividades provocativas; discutir proteção e opções com equipe.",
      "Fase subaguda": "Selecionar movimento e carga conforme tolerância e tratamento estabelecido.",
      "Reabilitação": "Progredir capacidade de preensão e uso do polegar.",
      "Retorno funcional": "Retomar tarefas repetitivas com adaptação individual.",
      "Critérios de progressão e alta": "Comparar dor e função; encaminhar se resposta insuficiente."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Punho e mão",
    "titulo": "Síndrome do túnel do carpo",
    "referencia": "https://www.aaos.org/quality/quality-programs/carpal-tunnel-syndrome/",
    "campos": {
      "Patologia e indicação": "Sintomas compatíveis com compressão do mediano após avaliação diferencial.",
      "Objetivos": "Melhorar função manual e monitorar alterações sensitivas e motoras.",
      "Contraindicações": "Fraqueza progressiva ou atrofia requer avaliação médica; não retardar investigação. Não adiar encaminhamento diante de perda motora progressiva.",
      "Fase aguda": "Registrar distribuição dos sintomas, função e demanda; discutir manejo indicado.",
      "Fase subaguda": "Reavaliar resposta às medidas estabelecidas; não prometer benefício duradouro de exercícios.",
      "Reabilitação": "Selecionar recuperação funcional conforme tratamento e restrições; terapia pós-operatória não é obrigatória para todos.",
      "Retorno funcional": "Retomar tarefas manuais conforme função e liberação.",
      "Critérios de progressão e alta": "Reavaliar sensibilidade, força e função; encaminhar se persistência ou progressão."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Quadril",
    "titulo": "Tendinopatia glútea",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40223303/",
    "campos": {
      "Patologia e indicação": "Dor lateral do quadril compatível com tendinopatia glútea após avaliação.",
      "Objetivos": "Melhorar tolerância à marcha e apoio unipodal.",
      "Contraindicações": "Investigar trauma, incapacidade súbita de apoio e causas alternativas. Adaptar posições compressivas e investigar incapacidade de apoio após trauma.",
      "Fase aguda": "Identificar cargas e posições provocativas; orientar ajustes individualizados.",
      "Fase subaguda": "Introduzir exercício de abdutores com carga tolerada.",
      "Reabilitação": "Progredir capacidade muscular e controle funcional.",
      "Retorno funcional": "Treinar caminhada, escadas e apoio conforme metas.",
      "Critérios de progressão e alta": "Comparar função, sintomas e tolerância à carga."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Joelho",
    "titulo": "Síndrome da banda iliotibial",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11377285/",
    "campos": {
      "Patologia e indicação": "Dor lateral relacionada à atividade repetitiva; referência geral, revisão específica obrigatória. Revisão sistemática em corredores; extrapolação para outras populações requer cautela.",
      "Objetivos": "Recuperar tolerância à atividade desencadeante.",
      "Contraindicações": "Investigar trauma, derrame, bloqueio e outras causas de dor lateral. Diferenciar dor lateral de lesão articular ou óssea; não progredir corrida diante de piora persistente.",
      "Fase aguda": "Registrar volume de atividade, sintomas e fatores associados.",
      "Fase subaguda": "Ajustar carga e selecionar exercícios conforme avaliação de quadril e joelho.",
      "Reabilitação": "Progredir capacidade muscular e demanda repetitiva.",
      "Retorno funcional": "Retomar corrida ou ciclismo gradualmente quando pertinente.",
      "Critérios de progressão e alta": "Comparar tolerância à atividade e função, sem prazo fixo."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Joelho",
    "titulo": "Lesão do LCA",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36731908/",
    "campos": {
      "Patologia e indicação": "Lesão confirmada; distinguir tratamento conservador e reconstrução. Fonte específica para pós-reconstrução.",
      "Objetivos": "Recuperar extensão, força, controle e função conforme tratamento.",
      "Contraindicações": "Respeitar restrições cirúrgicas e lesões associadas; investigar complicações. Confirmar restrições de lesões meniscais associadas e evitar retorno por tempo isolado.",
      "Fase aguda": "Registrar derrame, extensão, ativação muscular e autorização de carga.",
      "Fase subaguda": "Progredir marcha, amplitude e força conforme critérios da equipe.",
      "Reabilitação": "Treinar força, controle e tarefas funcionais com medidas objetivas.",
      "Retorno funcional": "Retorno à corrida e esporte depende de critérios físicos, clínicos e psicológicos.",
      "Critérios de progressão e alta": "Decisão compartilhada com equipe; não liberar esporte somente por tempo."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Joelho",
    "titulo": "Lesão meniscal",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC12163282/",
    "campos": {
      "Patologia e indicação": "Lesão meniscal confirmada ou hipótese clínica; distinguir degenerativa, traumática e pós-operatória. Fonte geral a complementar. Consenso internacional de reabilitação; distinguir lesão degenerativa, traumática e reparo cirúrgico; recomendações têm níveis variáveis de evidência.",
      "Objetivos": "Recuperar função, amplitude e tolerância à carga.",
      "Contraindicações": "Bloqueio verdadeiro, trauma grave ou restrição após sutura exige avaliação específica. Distinguir meniscectomia de reparo; não aplicar limites universais de flexão ou carga.",
      "Fase aguda": "Registrar derrame, bloqueio, amplitude e orientação ortopédica.",
      "Fase subaguda": "Progredir movimento e carga dentro das restrições do tratamento.",
      "Reabilitação": "Treinar força e controle conforme tolerância e tipo de lesão.",
      "Retorno funcional": "Retomar agachamento, rotação e esporte quando autorizado.",
      "Critérios de progressão e alta": "Reavaliar sintomas mecânicos, função e critérios definidos pela equipe."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Fasciopatia plantar",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/38037331/",
    "campos": {
      "Patologia e indicação": "Dor plantar do calcâneo compatível com fasciopatia após diferencial.",
      "Objetivos": "Melhorar tolerância à marcha e atividades em pé.",
      "Contraindicações": "Investigar fratura por estresse, sintomas neurológicos e causas sistêmicas. Investigar dor óssea focal, sintomas neurológicos ou ferida antes de carga.",
      "Fase aguda": "Caracterizar dor aos primeiros passos e carga diária.",
      "Fase subaguda": "Selecionar alongamento e exercício de pé/tornozelo conforme avaliação.",
      "Reabilitação": "Progredir força e tolerância ao apoio; avaliar recursos complementares.",
      "Retorno funcional": "Retomar caminhada e demandas específicas gradualmente.",
      "Critérios de progressão e alta": "Comparar função e tolerância às atividades; reavaliar diagnóstico se necessário."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Tendinopatia de Aquiles",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/39611662/",
    "campos": {
      "Patologia e indicação": "Tendinopatia de Aquiles; distinguir porção média e insercional, pois fonte é específica da porção média.",
      "Objetivos": "Melhorar capacidade dos flexores plantares e tolerância à carga.",
      "Contraindicações": "Suspeita de ruptura exige avaliação imediata; adaptar carga a localização e condição clínica. Perda súbita de impulso ou suspeita de ruptura requer avaliação antes de resistência.",
      "Fase aguda": "Registrar dor, capacidade de elevação do calcanhar e carga habitual.",
      "Fase subaguda": "Selecionar exercício de carga tendínea individualizado.",
      "Reabilitação": "Progredir resistência e demandas elásticas conforme avaliação.",
      "Retorno funcional": "Retomar caminhada rápida, corrida ou saltos conforme critérios.",
      "Critérios de progressão e alta": "Comparar capacidade de carga e função; não exigir ausência absoluta de dor como único critério."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Síndrome do túnel do tarso",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8693231/",
    "campos": {
      "Patologia e indicação": "Sintomas plantares compatíveis com compressão do nervo tibial; evidência específica a revisar. Revisão narrativa; diagnóstico depende da combinação de achados e identificação da causa compressiva.",
      "Objetivos": "Melhorar tolerância ao apoio e monitorar função neural.",
      "Contraindicações": "Déficit progressivo, trauma ou suspeita de massa requer avaliação. Investigar perda sensitiva ou motora progressiva e causas compressivas.",
      "Fase aguda": "Registrar distribuição de sintomas, carga e exame neurológico.",
      "Fase subaguda": "Ajustar atividades conforme avaliação e tratamento indicado.",
      "Reabilitação": "Progredir função e movimento sem agravar sintomas neurais.",
      "Retorno funcional": "Retomar tarefas de apoio conforme resposta.",
      "Critérios de progressão e alta": "Reavaliar sensibilidade e função; encaminhar se persistência ou progressão."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Tendinopatia dos fibulares",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6154028/",
    "campos": {
      "Patologia e indicação": "Dor lateral do tornozelo compatível com envolvimento dos fibulares; fonte geral a complementar. Consenso de especialistas apoiado em revisão; distinguir tendinopatia, ruptura e instabilidade; restrições pós-operatórias variam com o procedimento.",
      "Objetivos": "Melhorar estabilidade e capacidade de carga lateral.",
      "Contraindicações": "Suspeita de luxação tendínea, ruptura ou fratura exige investigação. Investigar ressalto traumático ou suspeita de ruptura antes de resistência.",
      "Fase aguda": "Registrar sintomas com apoio e movimento, estabilidade e carga habitual.",
      "Fase subaguda": "Selecionar resistência e mobilidade conforme integridade e liberação.",
      "Reabilitação": "Progredir capacidade dos eversores e equilíbrio.",
      "Retorno funcional": "Retomar demandas laterais e esportivas quando apropriado.",
      "Critérios de progressão e alta": "Comparar função, estabilidade e resposta à carga."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Tornozelo e pé",
    "titulo": "Metatarsalgia",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/29362036/",
    "campos": {
      "Patologia e indicação": "Dor no antepé; termo sindrômico que exige diferenciação de causas. Fonte geral a complementar. A causa da dor anterior do pé deve orientar a escolha da intervenção.",
      "Objetivos": "Melhorar tolerância à marcha e distribuição de carga.",
      "Contraindicações": "Investigar fratura por estresse, lesões cutâneas, neuropatia e comprometimento vascular. Excluir lesão por estresse e comprometimento cutâneo ou vascular antes de aumentar apoio.",
      "Fase aguda": "Localizar dor, examinar calçado e demanda de apoio.",
      "Fase subaguda": "Ajustar carga e selecionar intervenções conforme causa identificada.",
      "Reabilitação": "Progredir função do pé e tolerância à marcha.",
      "Retorno funcional": "Retomar demandas de apoio com adaptações necessárias.",
      "Critérios de progressão e alta": "Comparar tolerância à marcha e função; rever hipótese se persistente."
    }
  }
]);

// Fraturas adicionais: roteiros editoriais para adultos, dependentes de revisão específica.
conteudos.push(...[
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Clavícula",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/clavicle-fractures/basic-technique/postoperative-treatment",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar segmento e estabilidade da cintura escapular; uso de tipoia. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar elevação, transporte de objetos e trabalho com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar limites de elevação, suporte do membro e carga; alteração respiratória ou neurovascular nova exige avaliação urgente.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar movimento autorizado de mão, punho e cotovelo.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar alcance do ombro e carga no membro superior somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de alcance do ombro e carga no membro superior com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar elevação, transporte de objetos e trabalho após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Escápula",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/scapula/basic-technique/postoperative-treatment",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar envolvimento da glenoide, colo ou corpo e lesões torácicas associadas. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência de cuidados pós-operatórios; não extrapolar para tratamento conservador.",
      "Objetivos": "Recuperar alcance e tarefas acima da cabeça com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Considerar lesões torácicas associadas e restrições do ombro; dispneia nova exige avaliação urgente.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar mobilidade distal e posicionamento protegido.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar controle escapular e amplitude glenoumeral liberada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de controle escapular e amplitude glenoumeral liberada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar alcance e tarefas acima da cabeça após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Úmero proximal",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/proximal-humerus/isolated-anatomical-neck-slight-displacement/nonoperative",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar tuberosidades, estabilidade e restrições após fixação ou artroplastia. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência restrita a fratura pouco desviada do colo anatômico tratada conservadoramente.",
      "Objetivos": "Recuperar vestir-se, higiene e alcance com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Respeitar estabilidade e restrições de rotação, elevação e resistência conforme tratamento.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteção do ombro e mobilidade distal autorizada.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar amplitude ativa e capacidade muscular conforme liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de amplitude ativa e capacidade muscular conforme liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar vestir-se, higiene e alcance após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Diáfise do úmero",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/humeral-shaft/simple-fracture-oblique-30/nonoperative-treatment",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade da diáfise, órtese e função do nervo radial. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência para tratamento conservador de padrão oblíquo simples; confirmar adequação da órtese e estabilidade.",
      "Objetivos": "Recuperar preensão, alcance e transporte com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Monitorar função do nervo radial; nova perda de extensão do punho ou dedos exige avaliação.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar mobilidade distal permitida e avaliação da função radial.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar movimento do ombro e cotovelo e carga autorizada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de movimento do ombro e cotovelo e carga autorizada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar preensão, alcance e transporte após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Úmero distal",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/distal-humerus/complete-articular-simple-articular-simple-metaphyseal/orif-plate-fixation",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar superfície articular, estabilidade da fixação e função ulnar. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência para fixação com placa de padrão articular e metafisário simples; não extrapolar para outras técnicas.",
      "Objetivos": "Recuperar alimentação, higiene e alcance com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Evitar apoio e extensão resistida sem liberação, especialmente se houve abordagem do tríceps ou osteotomia do olécrano.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar controle de edema e mobilidade de mão permitida.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar amplitude do cotovelo sem comprometer fixação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de amplitude do cotovelo sem comprometer fixação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar alimentação, higiene e alcance após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Olécrano",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/proximal-forearm/ulna-articular-olecranon/cerclage-compression-wiring",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar mecanismo extensor do cotovelo e fixação. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Fonte específica para fixação com cerclagem compressiva; confirmar estabilidade e restrições de extensão resistida com cirurgião.",
      "Objetivos": "Recuperar empurrar e apoiar o membro quando liberado com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar integridade do mecanismo extensor; não avançar extensão resistida ou apoio sem autorização.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteção da extensão ativa ou resistida quando restrita.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar flexão e extensão liberadas, progressão de tríceps autorizada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de flexão e extensão liberadas, progressão de tríceps autorizada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar empurrar e apoiar o membro quando liberado após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Cabeça do rádio",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/proximal-forearm/radius-complete-articular",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade do cotovelo e lesões ligamentares associadas. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. A fonte diferencia tratamento segundo estabilidade e lesões associadas; não presumir liberação de rotação ou carga.",
      "Objetivos": "Recuperar girar maçanetas e tarefas manuais com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Considerar instabilidade do cotovelo e lesões associadas no antebraço; respeitar limites de rotação e apoio.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar mobilidade de mão e punho permitida.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar flexoextensão e rotação do antebraço conforme estabilidade somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de flexoextensão e rotação do antebraço conforme estabilidade com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar girar maçanetas e tarefas manuais após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Rádio distal",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/distal-forearm/extraarticular-fracture-of-the-radius-with-dorsal-displacement-or-tilt/nonoperative-treatment-cast",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade do punho, imobilização e sintomas do mediano. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência para padrão extra-articular com desvio dorsal tratado com gesso.",
      "Objetivos": "Recuperar tarefas finas, autocuidado e carga com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Conferir restrições de pronação, supinação e carga; parestesias progressivas ou dor intensa sob gesso exigem avaliação.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar movimento autorizado dos dedos e controle de edema.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade do punho, rotação e preensão após liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade do punho, rotação e preensão após liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar tarefas finas, autocuidado e carga após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Escafoide",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/carpal-bones/scaphoid-tubercle/nonoperative-treatment",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar localização, estabilidade e risco de não consolidação. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência específica para tubérculo do escafoide; não extrapolar para cintura ou polo proximal.",
      "Objetivos": "Recuperar apoio de mão e carga após confirmação de consolidação com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Não presumir consolidação pela redução da dor; confirmar estabilidade e liberação antes de apoio ou resistência do punho.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteger punho e polegar conforme imobilização.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar movimento e preensão somente após liberação específica somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de movimento e preensão somente após liberação específica com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar apoio de mão e carga após confirmação de consolidação após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Metacarpos",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/metacarpals/further-reading/postoperative-treatment-phases",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar alinhamento rotacional, estabilidade e órtese. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência pós-operatória; confirmar tipo de lesão, estabilidade e restrições individuais.",
      "Objetivos": "Recuperar escrita, pinça e manipulação com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Observar desalinhamento rotacional e restrições de preensão; respeitar estabilidade e lesões tendíneas associadas.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar movimento dos dedos permitido sem comprometer alinhamento.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade digital e força de preensão autorizada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade digital e força de preensão autorizada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar escrita, pinça e manipulação após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Falanges da mão",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/hand-proximal-phalanges/proximal-extraarticular-transverse/nonoperative-treatment",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar segmento, alinhamento, tendões e estabilidade articular. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Fonte para padrão estável extra-articular transversal; outras fraturas ou lesões tendíneas exigem protocolo próprio.",
      "Objetivos": "Recuperar pinça, destreza e preensão com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar estabilidade, alinhamento e integridade tendínea; não forçar mobilização ou preensão contra restrições.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteger a fratura e manter movimento digital permitido.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar deslizamento tendíneo e amplitude liberada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de deslizamento tendíneo e amplitude liberada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar pinça, destreza e preensão após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Vértebra cervical",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade cervical, órtese e exame neurológico. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar autocuidado e atividades de coluna liberadas com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Não realizar manipulação ou mobilização cervical sem confirmação de estabilidade e autorização especializada; novo déficit neurológico exige urgência.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar posicionamento e transferências autorizados.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade e controle cervical somente com liberação específica somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade e controle cervical somente com liberação específica com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar autocuidado e atividades de coluna liberadas após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Vértebra torácica",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade vertebral, função neurológica e restrições de tronco. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar tarefas domésticas e mobilidade comunitária com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar estabilidade e restrições de movimento; deterioração neurológica ou respiratória exige avaliação urgente.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar transferências protegidas e função respiratória conforme avaliação.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar marcha e capacidade de tronco dentro das restrições somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de marcha e capacidade de tronco dentro das restrições com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar tarefas domésticas e mobilidade comunitária após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Pelve",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade do anel pélvico, lesões associadas e apoio permitido. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar locomoção e independência nas transferências com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar estabilidade do anel pélvico e carga autorizada; novos sinais de instabilidade hemodinâmica ou déficit neurológico exigem urgência.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar transferências e exercícios permitidos sem contrariar apoio.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar marcha assistida e força conforme liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de marcha assistida e força conforme liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar locomoção e independência nas transferências após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Acetábulo",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/acetabulum/both-columns/orif-through-modified-stoppa-approach",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar congruência articular, abordagem cirúrgica e carga permitida. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Fonte específica de fixação das duas colunas; carga e movimento dependem da autorização cirúrgica.",
      "Objetivos": "Recuperar marcha, escadas e atividades de quadril com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Respeitar carga e restrições de quadril específicas da fixação e abordagem; não liberar apoio por tempo isolado.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar transferências com proteção do quadril.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar amplitude e marcha assistida conforme autorização somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de amplitude e marcha assistida conforme autorização com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar marcha, escadas e atividades de quadril após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Colo do fêmur",
    "referencia": "https://www.nice.org.uk/guidance/CG124/chapter/recommendations",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar tratamento, função prévia, risco de queda e instruções de apoio. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar independência domiciliar e comunitária com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Distinguir osteossíntese de artroplastia; seguir carga e precauções individualizadas, sem impor restrições universais.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar mobilização e transferências assistidas quando autorizadas.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar marcha e força funcional conforme condição clínica somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de marcha e força funcional conforme condição clínica com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar independência domiciliar e comunitária após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Fêmur distal",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/distal-femur/extraarticular-fracture-multifragmentary/orif-bridge-plate",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar superfície articular, fixação e restrições do joelho. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Fonte específica de fixação em ponte de fratura extra-articular multifragmentária; não extrapolar limites de carga para outros padrões.",
      "Objetivos": "Recuperar escadas e tarefas com apoio com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar estabilidade da fixação, carga permitida e limites de movimento do joelho.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar atividades permitidas e transferências protegidas.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar amplitude do joelho, marcha e força conforme liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de amplitude do joelho, marcha e força conforme liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar escadas e tarefas com apoio após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Platô tibial",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/proximal-tibia/medial-plateau-split-depression-fracture/orif-conventional-plating",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar depressão articular, estabilidade e lesões ligamentares ou meniscais. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Referência específica de fixação do platô medial com cisalhamento e depressão; vigiar sinais de síndrome compartimental.",
      "Objetivos": "Recuperar marcha, degraus e agachamento liberado com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Respeitar restrições de carga e mobilidade; suspeita de síndrome compartimental exige avaliação emergencial.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteger apoio e movimento conforme instruções cirúrgicas.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar amplitude de joelho e progressão de carga autorizada somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de amplitude de joelho e progressão de carga autorizada com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar marcha, degraus e agachamento liberado após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Tornozelo (maleolar)",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/malleoli",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar estabilidade da mortise, sindesmose e restrições de apoio. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar equilíbrio e caminhada em terreno irregular com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar estabilidade sindesmótica, condição da ferida e limites de carga; não avançar apoio sem liberação.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteção da articulação e controle de edema.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade e marcha conforme liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade e marcha conforme liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar equilíbrio e caminhada em terreno irregular após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Calcâneo",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/calcaneous",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar envolvimento subtalar, condição de partes moles e apoio. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar tolerância a apoio prolongado e terreno irregular com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Respeitar restrições de apoio e condição das partes moles; deterioração da pele ou ferida exige avaliação.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteger retropé e monitorar pele.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade autorizada de tornozelo e retropé, progressão de marcha somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade autorizada de tornozelo e retropé, progressão de marcha com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar tolerância a apoio prolongado e terreno irregular após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Tálus",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/talus",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar localização, vascularização, estabilidade e risco de complicações. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar marcha e atividades de apoio autorizadas com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Confirmar consolidação e seguimento ortopédico pelo risco de osteonecrose; não liberar carga por melhora da dor isoladamente.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteger apoio e amplitude conforme orientação.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar movimento e carga somente após reavaliação ortopédica somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de movimento e carga somente após reavaliação ortopédica com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar marcha e atividades de apoio autorizadas após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Metatarsos",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/metatarsals",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar raio afetado, localização e estabilidade; distinguir quinto metatarso proximal. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão.",
      "Objetivos": "Recuperar calçados habituais e caminhada com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Distinguir localização e padrão, incluindo base do quinto metatarso e lesões tarsometatarsais associadas; carga depende da estabilidade.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteção do antepé e apoio permitido.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar mobilidade e marcha conforme consolidação e liberação somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de mobilidade e marcha conforme consolidação e liberação com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar calçados habituais e caminhada após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  },
  {
    "categoria": "Protocolos",
    "regiao": "Fraturas",
    "titulo": "Falanges do pé",
    "referencia": "https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/foot-phalanges/lesser-toe-fractures",
    "campos": {
      "Patologia e indicação": "Fratura confirmada em adulto; documentar dedo afetado, alinhamento, feridas e estabilidade. Referência de apoio geral ou por região; selecionar o subtipo e tratamento antes da revisão. Fonte para dedos menores; não extrapolar para hálux ou lesões abertas.",
      "Objetivos": "Recuperar calçado, caminhada e propulsão com segurança, respeitando estabilidade e objetivos individuais.",
      "Contraindicações": "Não mobilizar ou carregar segmento sem conhecer restrições. Dor desproporcional, alteração neurovascular, ferida ou deterioração exigem avaliação apropriada. Distinguir hálux de dedos menores e verificar alinhamento, lesão aberta e restrições de apoio.",
      "Fase aguda": "Conferir diagnóstico, tratamento conservador ou cirúrgico, órtese, restrições e autorização da equipe; considerar proteção e calçado conforme orientação.",
      "Fase subaguda": "Reavaliar sintomas, edema, função e restrições; selecionar movimento permitido e adaptação de marcha somente na amplitude e carga autorizadas.",
      "Reabilitação": "Progressão individualizada de movimento permitido e adaptação de marcha com medidas objetivas e revisão de restrições; não prescrever prazos universais.",
      "Retorno funcional": "Treinar calçado, caminhada e propulsão após liberação pertinente, adaptando assistência e demanda.",
      "Critérios de progressão e alta": "Registrar metas atingidas, função, capacidade de autocuidado, restrições atualizadas e plano de seguimento; confirmar autorização para carga ou impacto quando exigida."
    }
  }
]);

// Testes especiais: descrições editoriais para revisão profissional, não instruções de autoexame.
conteudos.push(...[
  {
    "categoria": "Testes especiais",
    "regiao": "Coluna",
    "titulo": "Lasègue",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/29253501/",
    "campos": {
      "Objetivo": "Investigar mecanossensibilidade neural lombossacra.",
      "Execução": "Em decúbito dorsal, elevar passivamente o membro com joelho estendido, registrando distribuição e comportamento dos sintomas.",
      "Interpretação": "Reprodução de sintomas habituais irradiados, diferenciando tensão muscular.",
      "Limitações": "Restrição de quadril e encurtamento muscular podem interferir. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Evitar provocação em trauma ou suspeita de comprometimento neurológico grave. Interromper diante de agravamento neurológico; não usar como alongamento forçado."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Coluna",
    "titulo": "Slump",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/29253501/",
    "campos": {
      "Objetivo": "Examinar resposta a carga neurodinâmica.",
      "Execução": "Em posição sentada, combinar movimentos graduados de tronco, pescoço e membro inferior conforme técnica revisada, com diferenciação estrutural.",
      "Interpretação": "Registrar alteração dos sintomas habituais com mudança de posição.",
      "Limitações": "Resposta sensorial também ocorre em pessoas assintomáticas. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Evitar tensão sustentada ou intensa em quadro altamente irritável. Não manter tensão se houver piora distal persistente ou déficit novo."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Coluna",
    "titulo": "Spurling",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/17013656/",
    "campos": {
      "Objetivo": "Investigar sintomas radiculares cervicais.",
      "Execução": "Profissional treinado posiciona cervical e aplica compressão axial controlada conforme variante padronizada.",
      "Interpretação": "Reprodução de sintomas radiculares habituais no braço, não apenas dor cervical.",
      "Limitações": "Variantes e populações alteram desempenho diagnóstico. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Não realizar em suspeita de instabilidade, fratura, mielopatia ou contraindicação vascular. Não aplicar compressão adicional diante de sintomas neurológicos novos ou suspeita de mielopatia."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Coluna",
    "titulo": "Distração cervical",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/17013656/",
    "campos": {
      "Objetivo": "Investigar modificação de sintomas radiculares com descarga cervical.",
      "Execução": "Aplicar tração manual suave em posição apoiada conforme técnica autorizada.",
      "Interpretação": "Alívio de sintomas irradiados pode contribuir ao raciocínio.",
      "Limitações": "Alívio inespecífico não confirma compressão radicular. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar em instabilidade, trauma relevante ou contraindicação à tração. Não insistir se surgirem tontura, sintomas neurológicos ou piora importante."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Coluna",
    "titulo": "Valsalva",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/17013656/",
    "campos": {
      "Objetivo": "Investigar associação entre esforço pressórico e sintomas.",
      "Execução": "Registrar relato de sintomas durante esforço; provocação formal somente se indicada e segura.",
      "Interpretação": "Reprodução de sintomas irradiados é achado inespecífico.",
      "Limitações": "Evidência limitada; não localiza lesão. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar esforço pressórico em contraindicação cardiovascular, ocular ou pós-operatória. Não solicitar esforço máximo; conferir risco cardiovascular e restrições médicas."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Ombro",
    "titulo": "Neer",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/17720798/",
    "campos": {
      "Objetivo": "Investigar dor provocada na elevação do ombro.",
      "Execução": "Elevação passiva controlada do braço com estabilização escapular, conforme variante revisada.",
      "Interpretação": "Registrar localização e reprodução de dor habitual.",
      "Limitações": "Não diferencia isoladamente estruturas subacromiais. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Respeitar trauma, restrição pós-operatória e irritabilidade. Não forçar elevação passiva em suspeita de instabilidade ou fratura."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Ombro",
    "titulo": "Drop arm",
    "referencia": "https://www.aafp.org/afp/2000/0515/p3079",
    "campos": {
      "Objetivo": "Investigar dificuldade de controle ativo do braço elevado.",
      "Execução": "Com elevação assistida dentro da amplitude autorizada, solicitar descida controlada.",
      "Interpretação": "Incapacidade de controlar descida ou queda abrupta é achado relevante.",
      "Limitações": "Dor e déficit neurológico podem produzir fraqueza semelhante. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Não elevar membro com suspeita de fratura ou luxação. Apoiar o membro para impedir queda descontrolada durante avaliação."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Ombro",
    "titulo": "Lift-off",
    "referencia": "https://www.aafp.org/afp/2000/0515/p3079",
    "campos": {
      "Objetivo": "Investigar função do subescapular.",
      "Execução": "Com dorso da mão atrás da região lombar, solicitar afastamento da mão quando amplitude permitir.",
      "Interpretação": "Registrar incapacidade, fraqueza ou compensação.",
      "Limitações": "Limitação de rotação interna pode impedir o teste. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar posição restrita após cirurgia ou trauma. Não impor rotação interna além das restrições de reparo do subescapular."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Ombro",
    "titulo": "Speed",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/17720798/",
    "campos": {
      "Objetivo": "Investigar sintomas relacionados ao complexo do bíceps.",
      "Execução": "Solicitar flexão resistida do ombro com antebraço supinado na posição padronizada.",
      "Interpretação": "Dor anterior habitual é achado provocativo.",
      "Limitações": "Baixa capacidade de distinguir lesões isoladamente. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar resistência em suspeita de ruptura aguda. Evitar esforço resistido se houver suspeita de ruptura recente do bíceps."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Ombro",
    "titulo": "Yergason",
    "referencia": "https://www.aafp.org/afp/2000/0515/p3079",
    "campos": {
      "Objetivo": "Investigar sintomas na região do tendão da cabeça longa do bíceps.",
      "Execução": "Com cotovelo flexionado junto ao tronco, avaliar supinação resistida conforme técnica revisada.",
      "Interpretação": "Registrar dor no sulco bicipital ou ressalto.",
      "Limitações": "Dor de outras estruturas pode interferir. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar em trauma recente ou restrição de carga. Não provocar ressalto repetidamente se houver suspeita de instabilidade tendínea."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Cotovelo",
    "titulo": "Cozen",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33814224/",
    "campos": {
      "Objetivo": "Investigar dor lateral relacionada aos extensores do punho.",
      "Execução": "Com antebraço estabilizado, solicitar extensão resistida do punho na posição padronizada.",
      "Interpretação": "Reprodução da dor lateral habitual.",
      "Limitações": "Não diferencia todas as causas de dor lateral. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Evitar resistência em lesão aguda ou restrição cirúrgica. Interromper se houver dor intensa ou sintomas neurais novos."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Cotovelo",
    "titulo": "Mill",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33814224/",
    "campos": {
      "Objetivo": "Investigar provocação de sintomas laterais por alongamento dos extensores.",
      "Execução": "Combinar pronação, flexão do punho e extensão do cotovelo de modo gradual.",
      "Interpretação": "Registrar dor lateral habitual.",
      "Limitações": "Tensão neural e outras estruturas podem interferir. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A revisão aborda testes de provocação lateral, mas a evidência específica desta manobra é limitada.",
      "Contraindicações": "Não forçar amplitude em trauma ou irritabilidade elevada. Evitar combinação forçada de extensão do cotovelo e flexão do punho em quadro irritável."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Cotovelo",
    "titulo": "Maudsley",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33814224/",
    "campos": {
      "Objetivo": "Investigar dor lateral durante resistência à extensão do dedo médio.",
      "Execução": "Solicitar extensão resistida do dedo médio com antebraço apoiado.",
      "Interpretação": "Registrar localização da dor e resposta à resistência.",
      "Limitações": "Não distingue de forma confiável epicondilalgia de outras condições. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A revisão aborda testes de provocação lateral, mas a evidência específica desta manobra é limitada.",
      "Contraindicações": "Evitar carga em suspeita de lesão tendínea aguda. Não interpretar dor provocada como confirmação isolada de lesão tendínea."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Punho e mão",
    "titulo": "Phalen",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/37366626/",
    "campos": {
      "Objetivo": "Investigar sintomas compatíveis com compressão do mediano.",
      "Execução": "Manter flexão de punhos confortável por intervalo padronizado pelo profissional.",
      "Interpretação": "Registrar parestesias no território mediano e tempo de aparecimento.",
      "Limitações": "Resultado negativo não exclui síndrome do túnel do carpo. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Respeitar restrições do punho e interromper se sintomas intensos. Interromper ao provocar sintomas intensos; não prolongar a posição para obter resultado."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Punho e mão",
    "titulo": "Tinel",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/37366626/",
    "campos": {
      "Objetivo": "Investigar irritabilidade do nervo mediano no carpo.",
      "Execução": "Percutir suavemente sobre o trajeto do nervo no túnel do carpo.",
      "Interpretação": "Registrar parestesia irradiada no território correspondente.",
      "Limitações": "Sensibilidade variável; dor local isolada é inespecífica. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Evitar percussão sobre ferida ou área operada sem liberação. Utilizar percussão suave e não insistir sobre nervo altamente irritável."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Punho e mão",
    "titulo": "Finkelstein",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6103758/",
    "campos": {
      "Objetivo": "Investigar dor no primeiro compartimento extensor.",
      "Execução": "Profissional mobiliza polegar e punho suavemente conforme técnica de Finkelstein, distinguindo-a da manobra de Eichhoff.",
      "Interpretação": "Registrar dor radial habitual.",
      "Limitações": "Outras causas de dor radial podem reproduzir sintomas. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. Distinguir a técnica de Finkelstein da variante de Eichhoff; o estudo comparativo em indivíduos assintomáticos não estabelece sensibilidade clínica.",
      "Contraindicações": "Evitar manobra forçada em suspeita de fratura. Distinguir técnica de Eichhoff e evitar desvio forçado do punho."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Quadril",
    "titulo": "FADIR",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40692936/",
    "campos": {
      "Objetivo": "Investigar sintomas relacionados ao quadril em flexão e rotação.",
      "Execução": "Combinar flexão, adução e rotação interna passivas dentro da amplitude permitida.",
      "Interpretação": "Registrar reprodução de dor habitual e localização.",
      "Limitações": "Não confirma impacto femoroacetabular ou lesão labral isoladamente. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Respeitar precauções de artroplastia, trauma e restrições. Evitar compressão no fim da amplitude quando houver restrição de quadril ou irritabilidade elevada."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Quadril",
    "titulo": "FABER",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40692936/",
    "campos": {
      "Objetivo": "Investigar dor e mobilidade do quadril em posição combinada.",
      "Execução": "Posicionar quadril em flexão, abdução e rotação externa com apoio e estabilização apropriados.",
      "Interpretação": "Registrar dor anterior ou posterior e assimetria de amplitude.",
      "Limitações": "Diversas estruturas podem provocar dor. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. A fonte avalia desempenho diagnóstico em populações específicas; não extrapolar resultados nem usar a manobra isoladamente.",
      "Contraindicações": "Evitar amplitude contraindicada após cirurgia. Não pressionar o joelho para vencer resistência em quadril operado ou doloroso."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Quadril",
    "titulo": "Thomas",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/27602291/",
    "campos": {
      "Objetivo": "Examinar mobilidade de extensão do quadril.",
      "Execução": "Em decúbito dorsal, controlar posição pélvica enquanto avalia extensão do quadril contralateral à flexão.",
      "Interpretação": "Registrar limitação e compensação lombopélvica.",
      "Limitações": "Posição da pelve altera a medida. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. Estudo do Thomas modificado: controlar inclinação pélvica; sem esse controle a validade é baixa.",
      "Contraindicações": "Respeitar restrições de quadril e coluna. Controlar posição lombopélvica sem forçar extensão do quadril."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Quadril",
    "titulo": "Ober",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/26755689/",
    "campos": {
      "Objetivo": "Examinar adução passiva do quadril em posição lateral.",
      "Execução": "Em decúbito lateral, estabilizar pelve e avaliar adução do membro superior conforme variante.",
      "Interpretação": "Registrar amplitude de adução e sintomas; não inferir encurtamento isolado da banda iliotibial.",
      "Limitações": "Não mede isoladamente comprimento da banda iliotibial. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. Estudo anatômico questiona validade como medida de tensão da banda iliotibial; não interpretar como encurtamento isolado.",
      "Contraindicações": "Evitar posição restrita ou dor intensa. Não impor adução além da amplitude tolerada nem inferir tensão isolada da banda iliotibial."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Quadril",
    "titulo": "Trendelenburg",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7570029/",
    "campos": {
      "Objetivo": "Examinar controle pélvico em apoio unipodal.",
      "Execução": "Solicitar apoio em um membro com suporte disponível para segurança.",
      "Interpretação": "Registrar queda pélvica contralateral e compensação do tronco.",
      "Limitações": "Dor, equilíbrio e fatores neurológicos interferem. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. Estudo em população sem alterações intra-articulares; não quantifica força isoladamente.",
      "Contraindicações": "Não realizar sem suporte se houver risco de queda ou restrição de apoio. Disponibilizar apoio e supervisão; não exigir apoio unipodal contraindicado."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Gaveta anterior",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/35949377/",
    "campos": {
      "Objetivo": "Investigar translação anterior tibial.",
      "Execução": "Com joelho flexionado e pé estabilizado, avaliar deslocamento anterior da tíbia.",
      "Interpretação": "Comparar translação e ponto final entre lados.",
      "Limitações": "Defesa muscular e posição inicial influenciam resultado. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar trauma grave ou restrição pós-operatória. Verificar posição inicial da tíbia e evitar tração forçada em trauma recente."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Gaveta posterior",
    "referencia": "https://www.aafp.org/afp/2018/1101/p576",
    "campos": {
      "Objetivo": "Investigar integridade funcional do LCP.",
      "Execução": "Com joelho flexionado, observar posição inicial da tíbia e avaliar deslocamento posterior.",
      "Interpretação": "Registrar translação posterior e ponto final.",
      "Limitações": "Lesões combinadas e posição inicial podem confundir. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Não aplicar força em suspeita de fratura ou instabilidade grave. Não realizar estresse diante de suspeita de luxação ou comprometimento vascular."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Thessaly",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/27693100/",
    "campos": {
      "Objetivo": "Investigar sintomas meniscais sob carga.",
      "Execução": "Com apoio seguro, realizar rotação controlada em apoio unipodal com leve flexão, somente se tolerado.",
      "Interpretação": "Registrar dor de interlinha ou sintomas mecânicos.",
      "Limitações": "Dor e incapacidade de apoio limitam utilidade. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Não realizar em restrição de carga, instabilidade ou risco de queda. Interromper se houver falseio, bloqueio ou dor intensa durante rotação em apoio."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Estresse em valgo",
    "referencia": "https://www.aafp.org/afp/2018/1101/p576",
    "campos": {
      "Objetivo": "Investigar estabilidade medial do joelho.",
      "Execução": "Aplicar estresse em valgo controlado com estabilização e ângulo documentado.",
      "Interpretação": "Registrar abertura medial, dor e ponto final.",
      "Limitações": "Ângulo e lesões associadas modificam interpretação. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar manobra em trauma grave ou restrição cirúrgica. Não repetir abertura articular em suspeita de instabilidade grave."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Joelho",
    "titulo": "Estresse em varo",
    "referencia": "https://www.aafp.org/afp/2018/1101/p576",
    "campos": {
      "Objetivo": "Investigar estabilidade lateral do joelho.",
      "Execução": "Aplicar estresse em varo controlado com estabilização e ângulo documentado.",
      "Interpretação": "Registrar abertura lateral, dor e ponto final.",
      "Limitações": "Não diferencia sozinho todas as lesões posterolaterais. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar em suspeita de fratura ou instabilidade grave. Investigar lesão associada e integridade neurovascular antes de estresse."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Tornozelo e pé",
    "titulo": "Gaveta anterior",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7853358/",
    "campos": {
      "Objetivo": "Investigar estabilidade ligamentar anterior do tornozelo.",
      "Execução": "Estabilizar perna e avaliar translação anterior do retropé conforme posição padronizada.",
      "Interpretação": "Comparar laxidade e ponto final.",
      "Limitações": "Edema, dor e técnica alteram achado. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Excluir suspeita de fratura antes de estresse. Evitar translação forçada em lesão aguda não esclarecida."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Tornozelo e pé",
    "titulo": "Inclinação talar",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7853358/",
    "campos": {
      "Objetivo": "Investigar estabilidade ligamentar lateral.",
      "Execução": "Estabilizar perna e aplicar inclinação em inversão controlada conforme técnica.",
      "Interpretação": "Registrar laxidade, dor e comparação contralateral.",
      "Limitações": "Mobilidade subtalar pode interferir. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Evitar estresse em lesão aguda grave ou restrição. Não aplicar torque adicional para superar defesa muscular."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Tornozelo e pé",
    "titulo": "Thompson",
    "referencia": "https://www.merckmanuals.com/professional/musculoskeletal-and-connective-tissue-disorders/approach-to-the-patient-with-joint-symptoms/evaluation-of-the-ankle",
    "campos": {
      "Objetivo": "Investigar continuidade funcional do tendão de Aquiles.",
      "Execução": "Com paciente apoiado e pé livre, comprimir suavemente panturrilha e observar resposta plantar.",
      "Interpretação": "Ausência ou redução importante da flexão plantar exige investigação de ruptura.",
      "Limitações": "Rupturas parciais e técnica podem alterar resposta. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável.",
      "Contraindicações": "Suspeita de ruptura requer avaliação apropriada; não testar carga repetidamente. Não usar resultado isolado para descartar ruptura parcial; encaminhar suspeita de ruptura."
    }
  },
  {
    "categoria": "Testes especiais",
    "regiao": "Tornozelo e pé",
    "titulo": "Tinel do tibial posterior",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8693231/",
    "campos": {
      "Objetivo": "Investigar irritabilidade do nervo tibial no túnel do tarso.",
      "Execução": "Percutir suavemente trajeto neural atrás do maléolo medial.",
      "Interpretação": "Registrar parestesias irradiadas para região plantar.",
      "Limitações": "Resultado isolado não confirma compressão. Interpretar em conjunto com história e exame; referência geral exige complementação específica quando aplicável. Revisão narrativa sobre túnel do tarso: sinal provocativo não confirma nem exclui compressão isoladamente.",
      "Contraindicações": "Evitar sobre ferida, trauma ou região cirúrgica sem liberação. Não insistir em percussão dolorosa nem retardar avaliação de déficit progressivo."
    }
  }
]);

// Completação do catálogo de exercícios: conteúdo editorial para revisão.
conteudos.push(...[
  {
    "categoria": "Exercícios",
    "regiao": "Coluna",
    "titulo": "Bird dog",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo": "Controle lombo-pélvico e coordenação contralateral",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Quatro apoios, mãos sob ombros e joelhos sob quadris.",
      "Execução": "Elevar braço e perna opostos na amplitude autorizada, mantendo tronco estável; retornar lentamente.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Iniciar com um membro, depois combinar membros contralaterais.",
      "Precauções": "Adaptar apoio em punhos e joelhos; interromper se sintomas irradiados novos ou progressivos. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Adaptar apoio e amplitude sem forçar extensão lombar; interromper se houver sintomas distais novos."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Coluna",
    "titulo": "Dead bug",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo": "Controle do tronco durante movimento dos membros",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Decúbito dorsal com joelhos flexionados e braços apoiados ou elevados.",
      "Execução": "Mover alternadamente braço ou perna sem perder controle do tronco e sem prender a respiração.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Progredir de deslizamento do calcanhar para movimentos contralaterais com alavanca maior.",
      "Precauções": "Adaptar amplitude e posição em caso de sintomas lombares ou restrição pós-operatória. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Ajustar alavancas e amplitude quando houver perda de controle lombopélvico."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Ombro",
    "titulo": "Mobilidade assistida",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Objetivo": "Recuperar amplitude ativa assistida",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado ou deitado, membro apoiado e assistência contralateral.",
      "Execução": "Conduzir o braço na direção e amplitude liberadas, sem forçar o limite.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Reduzir assistência conforme controle ativo.",
      "Precauções": "Respeitar restrições cirúrgicas, instabilidade e irritabilidade. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Não permitir que assistência ultrapasse amplitude pós-operatória autorizada."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Ombro",
    "titulo": "Remada",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Objetivo": "Capacidade dos músculos escapulares e extensores do ombro",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado ou em pé, resistência ancorada com segurança.",
      "Execução": "Trazer cotovelos para trás de maneira controlada e retornar sem elevação compensatória dos ombros.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Aumentar resistência ou amplitude após avaliação.",
      "Precauções": "Evitar tensão cervical excessiva e carga não liberada. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Respeitar restrições de tração e carga após reparos do ombro ou cotovelo."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Ombro",
    "titulo": "Deslizamento na parede",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Objetivo": "Mobilidade e controle do alcance",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Em pé frente à parede, mãos ou antebraços apoiados.",
      "Execução": "Deslizar os braços para cima até o limite autorizado e retornar lentamente.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Aumentar alcance ou reduzir apoio conforme controle.",
      "Precauções": "Respeitar restrições de elevação e interromper se instabilidade ou piora inesperada. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Não forçar elevação acima da amplitude liberada."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Cotovelo",
    "titulo": "Flexão e extensão",
    "referencia": "https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand",
    "campos": {
      "Objetivo": "Mobilidade do cotovelo",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado, braço apoiado.",
      "Execução": "Flexionar e estender cotovelo dentro dos limites prescritos.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Aumentar amplitude antes de introduzir resistência, quando liberado.",
      "Precauções": "Respeitar restrições após luxação, fratura e reparo tendíneo. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Fonte educativa de serviço de fisioterapia; não estabelece eficácia ou dose universal. Confirmar arco seguro após luxação ou fixação de cotovelo."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Cotovelo",
    "titulo": "Pronação e supinação",
    "referencia": "https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand",
    "campos": {
      "Objetivo": "Mobilidade rotacional do antebraço",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado, cotovelo junto ao tronco e antebraço apoiado.",
      "Execução": "Girar palma para cima e para baixo sem compensar com ombro.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Ampliar movimento e depois resistência conforme liberação.",
      "Precauções": "Respeitar estabilidade radioulnar e restrições de fratura. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Fonte educativa de serviço de fisioterapia; não estabelece eficácia ou dose universal. Confirmar estabilidade radioulnar e limites de rotação."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Punho e mão",
    "titulo": "Mobilidade de punho",
    "referencia": "https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand",
    "campos": {
      "Objetivo": "Recuperar amplitude ativa do punho",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Antebraço apoiado com mão livre.",
      "Execução": "Realizar flexão, extensão ou desvios selecionados dentro dos limites autorizados.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Aumentar amplitude e capacidade funcional conforme reavaliação.",
      "Precauções": "Não forçar articulação imobilizada ou recém-operada. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Fonte educativa de serviço de fisioterapia; não estabelece eficácia ou dose universal. Não retirar imobilização ou mobilizar fratura sem autorização."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Punho e mão",
    "titulo": "Deslizamento tendíneo",
    "referencia": "https://www.nth.nhs.uk/resources/hand-therapy-tendon-gliding-exercises/",
    "campos": {
      "Objetivo": "Mobilidade digital e excursão tendínea",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Antebraço apoiado, punho em posição definida pelo profissional.",
      "Execução": "Alternar posições digitais autorizadas, incluindo extensão e flexão seletiva, conforme técnica individual.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Aumentar excursão apenas conforme integridade tendínea e liberação.",
      "Precauções": "Reparo tendíneo exige protocolo específico; não usar sequência genérica. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Material de terapia da mão; respeitar protocolo de reparo tendíneo quando aplicável. Não substituir protocolo individual de reparo de tendões flexores ou extensores."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Punho e mão",
    "titulo": "Preensão",
    "referencia": "https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand",
    "campos": {
      "Objetivo": "Capacidade de preensão funcional",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado, antebraço apoiado, objeto de resistência adequada.",
      "Execução": "Comprimir objeto de maneira controlada e liberar gradualmente.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Ajustar resistência, tipo de preensão e demanda funcional.",
      "Precauções": "Respeitar restrição de carga, dor persistente e reparos tendíneos. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Fonte educativa de serviço de fisioterapia; não estabelece eficácia ou dose universal. Confirmar liberação de resistência após fratura ou reparo tendíneo."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Joelho",
    "titulo": "Elevação da perna estendida",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo": "Controle ativo do quadríceps e membro inferior",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Decúbito dorsal, membro a exercitar estendido e outro apoiado.",
      "Execução": "Ativar quadríceps e elevar membro na amplitude liberada sem perder extensão do joelho.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Progredir somente após demonstrar controle sem déficit extensor relevante.",
      "Precauções": "Não realizar contra restrição do mecanismo extensor ou orientação cirúrgica. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Não progredir resistência se houver incapacidade de manter extensão ativa ou restrição cirúrgica."
    }
  },
  {
    "categoria": "Exercícios",
    "regiao": "Tornozelo e pé",
    "titulo": "Mobilidade dos dedos",
    "referencia": "https://www.orthoinfo.org/bodypart/foot-ankle/foot-and-ankle-conditioning-program/",
    "campos": {
      "Objetivo": "Mobilidade digital e função do antepé",
      "Nível": "Individualizado conforme capacidade e avaliação",
      "Posição inicial": "Sentado com pé apoiado ou descarregado conforme liberação.",
      "Execução": "Flexionar e estender dedos na amplitude permitida sem forçar articulações.",
      "Séries": "Definir pelo fisioterapeuta",
      "Repetições": "Definir pelo fisioterapeuta",
      "Duração": "Definir pelo fisioterapeuta",
      "Progressão": "Introduzir tarefas de coordenação e resistência quando autorizadas.",
      "Precauções": "Respeitar fratura, feridas, restrições de carga e cirurgia recente. A referência é contextual; técnica e indicação específicas exigem revisão profissional. Respeitar alinhamento, imobilização, feridas e restrições após reparos."
    }
  }
]);

// Guias e condutas originais: revisão clínica obrigatória.
conteudos.push(...[
  {
    "categoria": "Guias rápidos",
    "regiao": "Coluna",
    "titulo": "Dor lombar e sintomas irradiados",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Contexto": "Distribuição dos sintomas, função e exame neurológico pertinente.",
      "Fazer": "Investigar sinais neurológicos, mudanças de sintomas e limitações; documentar tarefas toleradas.",
      "Evitar": "Repouso prolongado indiscriminado e atribuir causa anatômica sem evidência.",
      "Sinais de alerta": "Alteração esfincteriana recente, anestesia em sela ou fraqueza progressiva. Lista não exaustiva. Suspeita de cauda equina exige avaliação emergencial, não sessão de exercício.",
      "Encaminhamento": "Encaminhar imediatamente se suspeita de cauda equina; investigar outras causas específicas."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Coluna",
    "titulo": "Conduta — Dor lombar e sintomas irradiados",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Objetivo da sessão": "Recuperar marcha, transferências e participação.",
      "Intervenções": "Educação e atividade graduada selecionadas após avaliação; registrar resposta.",
      "Dosagem": "Tempo de atividade, amplitude e carga definidos individualmente. Sem dosagem automática.",
      "Precauções": "Monitorar sintomas distais e mudanças neurológicas. Interromper diante de déficit progressivo ou suspeita de cauda equina e encaminhar imediatamente.",
      "Reavaliação": "Repetir medidas de função e exame pertinente."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Coluna",
    "titulo": "Dor cervical e sintomas no braço",
    "referencia": "https://doi.org/10.2519/jospt.2017.0302",
    "campos": {
      "Contexto": "Mobilidade cervical, função do braço e sintomas neurológicos.",
      "Fazer": "Registrar história, trauma, exame neurológico e restrições.",
      "Evitar": "Manobras provocativas sem triagem ou forçar amplitude.",
      "Sinais de alerta": "Déficit progressivo, alterações de marcha ou suspeita vascular. Lista não exaustiva. Sintomas neurológicos súbitos ou suspeita vascular exigem atendimento emergencial.",
      "Encaminhamento": "Avaliação urgente quando houver suspeita de comprometimento grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Coluna",
    "titulo": "Conduta — Dor cervical e sintomas no braço",
    "referencia": "https://doi.org/10.2519/jospt.2017.0302",
    "campos": {
      "Objetivo da sessão": "Melhorar tolerância às atividades cervicais e do braço.",
      "Intervenções": "Movimento ativo e controle cervical/escapular individualizados após triagem.",
      "Dosagem": "Registrar amplitude, resistência e resposta. Sem dosagem automática.",
      "Precauções": "Respeitar restrições e investigar sintomas neurológicos novos. Não realizar manipulação em suspeita de instabilidade, mielopatia ou comprometimento vascular.",
      "Reavaliação": "Reavaliar função, amplitude e sintomas irradiados."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Ombro",
    "titulo": "Dor e limitação do ombro",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Contexto": "Dor com alcance, carga e limitação de movimento.",
      "Fazer": "Comparar amplitude ativa/passiva, força e demandas de trabalho.",
      "Evitar": "Interpretar teste provocativo isolado como diagnóstico.",
      "Sinais de alerta": "Trauma com perda abrupta de função, deformidade ou suspeita de infecção. Lista não exaustiva. Não realizar manobras provocativas quando houver suspeita de fratura ou luxação.",
      "Encaminhamento": "Encaminhar conforme suspeita de lesão grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Ombro",
    "titulo": "Conduta — Dor e limitação do ombro",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Objetivo da sessão": "Recuperar alcance e capacidade de carga.",
      "Intervenções": "Selecionar exercícios de mobilidade e resistência conforme avaliação.",
      "Dosagem": "Registrar amplitude, resistência, repetições e tolerância. Sem dosagem automática.",
      "Precauções": "Respeitar estabilidade e restrições após cirurgia. Conferir limites de amplitude e resistência após reparo tendíneo.",
      "Reavaliação": "Comparar alcance, função e força."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Cotovelo",
    "titulo": "Dor lateral e medial do cotovelo",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36453071/",
    "campos": {
      "Contexto": "Dor relacionada a preensão ou movimento do punho; fonte específica para dor lateral.",
      "Fazer": "Investigar carga, força de preensão e sintomas neurais.",
      "Evitar": "Aplicar mesma conduta à dor medial sem diferencial.",
      "Sinais de alerta": "Trauma, deformidade ou déficit neurológico progressivo. Lista não exaustiva. Avaliar circulação e sensibilidade após trauma antes de estresse articular.",
      "Encaminhamento": "Encaminhar se suspeita de lesão estrutural relevante."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Cotovelo",
    "titulo": "Conduta — Dor lateral e medial do cotovelo",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36453071/",
    "campos": {
      "Objetivo da sessão": "Melhorar capacidade de preensão e tarefas manuais.",
      "Intervenções": "Selecionar carga dos músculos pertinentes conforme avaliação; revisar evidência específica para dor medial.",
      "Dosagem": "Registrar resistência e volume tolerado. Sem dosagem automática.",
      "Precauções": "Evitar carga não autorizada em trauma ou reparo. Investigar sintomas neurais novos antes de progredir resistência.",
      "Reavaliação": "Comparar tarefas e força de preensão."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Punho e mão",
    "titulo": "Dor e parestesias da mão",
    "referencia": "https://www.aafp.org/afp/2021/0301/p275",
    "campos": {
      "Contexto": "Sintomas sensitivos, motores e limitações manuais. A fonte aborda neuropatias periféricas do membro superior; outras causas exigem avaliação e referências próprias.",
      "Fazer": "Mapear território sensitivo, força e demanda manual.",
      "Evitar": "Atribuir toda parestesia ao nervo mediano.",
      "Sinais de alerta": "Fraqueza progressiva, alteração vascular ou trauma importante. Lista não exaustiva. Mão subitamente fria, pálida ou com perda motora exige avaliação imediata.",
      "Encaminhamento": "Solicitar avaliação apropriada quando houver deterioração."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Punho e mão",
    "titulo": "Conduta — Dor e parestesias da mão",
    "referencia": "https://www.aafp.org/afp/2021/0301/p275",
    "campos": {
      "Objetivo da sessão": "Preservar função e autonomia manual.",
      "Intervenções": "Adaptar tarefas e selecionar movimento autorizado conforme diagnóstico e tratamento.",
      "Dosagem": "Registrar amplitude, carga e frequência individualizadas. Sem dosagem automática.",
      "Precauções": "Reparos tendíneos e fraturas exigem restrições específicas. Não retardar investigação de perda motora progressiva.",
      "Reavaliação": "Reavaliar sensibilidade, força e função."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Quadril",
    "titulo": "Dor no quadril e marcha",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Contexto": "Limitação de marcha e apoio; referência específica para osteoartrose.",
      "Fazer": "Avaliar capacidade de apoio, marcha e tarefas funcionais.",
      "Evitar": "Presumir osteoartrose em toda dor no quadril.",
      "Sinais de alerta": "Incapacidade súbita de apoio após trauma ou quadro sistêmico. Lista não exaustiva. Não testar marcha forçada quando houver suspeita de fratura.",
      "Encaminhamento": "Encaminhar se suspeita de fratura ou outra condição grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Quadril",
    "titulo": "Conduta — Dor no quadril e marcha",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo da sessão": "Melhorar transferências e locomoção.",
      "Intervenções": "Selecionar força, mobilidade e exercício funcional conforme causa e restrições.",
      "Dosagem": "Registrar assistência, carga e distância tolerada. Sem dosagem automática.",
      "Precauções": "Considerar risco de queda e restrições de artroplastia. Confirmar carga permitida e necessidade de dispositivo auxiliar.",
      "Reavaliação": "Comparar marcha, transferências e metas."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Joelho",
    "titulo": "Dor, derrame e função do joelho",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Contexto": "Dor e limitação do joelho; referência específica para osteoartrose.",
      "Fazer": "Registrar derrame, amplitude, força e capacidade de apoio.",
      "Evitar": "Forçar articulação bloqueada ou progredir carga sem avaliação.",
      "Sinais de alerta": "Articulação quente com febre, trauma importante ou bloqueio verdadeiro. Lista não exaustiva. Suspeita de infecção articular requer avaliação urgente antes de intervenção.",
      "Encaminhamento": "Avaliar urgentemente suspeita de infecção ou lesão grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Joelho",
    "titulo": "Conduta — Dor, derrame e função do joelho",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Objetivo da sessão": "Melhorar marcha, transferências e escadas.",
      "Intervenções": "Selecionar exercícios de quadríceps, quadril e tarefas funcionais quando apropriados.",
      "Dosagem": "Registrar amplitude, resistência e assistência. Sem dosagem automática.",
      "Precauções": "Respeitar lesões associadas e restrições cirúrgicas. Distinguir restrições após reparo meniscal ou ligamentar; não aplicar progressão universal.",
      "Reavaliação": "Comparar função, derrame e amplitude."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Tornozelo e pé",
    "titulo": "Dor, entorse e instabilidade",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33789434/",
    "campos": {
      "Contexto": "Limitação de marcha após lesão; referência específica para entorse lateral.",
      "Fazer": "Investigar necessidade de avaliação de fratura e documentar apoio e estabilidade.",
      "Evitar": "Presumir entorse simples ou forçar apoio não liberado.",
      "Sinais de alerta": "Deformidade, alteração neurovascular ou suspeita de ruptura tendínea. Lista não exaustiva. Não realizar testes de estresse diante de suspeita de fratura ou lesão instável.",
      "Encaminhamento": "Encaminhar conforme suspeita de fratura ou comprometimento grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Tornozelo e pé",
    "titulo": "Conduta — Dor, entorse e instabilidade",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33789434/",
    "campos": {
      "Objetivo da sessão": "Recuperar marcha e controle postural.",
      "Intervenções": "Mobilidade protegida, força e equilíbrio conforme avaliação e liberação.",
      "Dosagem": "Registrar carga, assistência e desafio postural. Sem dosagem automática.",
      "Precauções": "Prevenir quedas e respeitar estabilidade. Não avançar treino instável antes de controlar risco de queda.",
      "Reavaliação": "Comparar marcha, equilíbrio e tolerância."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Fraturas",
    "titulo": "Reabilitação após fratura",
    "referencia": "https://www.nice.org.uk/guidance/ng211",
    "campos": {
      "Contexto": "Fratura confirmada com tratamento ortopédico definido.",
      "Fazer": "Conferir estabilidade, órtese, restrições e autorização de carga.",
      "Evitar": "Usar prazo universal ou mobilizar segmento sem autorização.",
      "Sinais de alerta": "Dor desproporcional, alteração neurovascular, ferida infectada ou deterioração. Lista não exaustiva. Suspeita de síndrome compartimental exige atendimento emergencial.",
      "Encaminhamento": "Avaliação imediata se suspeita de complicação grave."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Fraturas",
    "titulo": "Conduta — Reabilitação após fratura",
    "referencia": "https://www.nice.org.uk/guidance/ng211",
    "campos": {
      "Objetivo da sessão": "Preservar função permitida e recuperar autonomia.",
      "Intervenções": "Treinar transferências, mobilidade e força autorizadas conforme localização.",
      "Dosagem": "Registrar carga permitida, assistência e limites de movimento. Sem dosagem automática.",
      "Precauções": "Conferir instruções ortopédicas antes de cada progressão. Não liberar carga com base apenas na redução da dor.",
      "Reavaliação": "Documentar função e novas liberações."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Geral",
    "titulo": "Retorno ao trabalho e esporte",
    "referencia": "https://bjsm.bmj.com/content/50/14/853",
    "campos": {
      "Contexto": "Planejamento baseado em demandas reais e avaliação individual. Consenso sobre esporte; critérios ocupacionais exigem avaliação própria.",
      "Fazer": "Identificar tarefas, riscos, capacidade e metas compartilhadas.",
      "Evitar": "Usar apenas tempo decorrido como critério de retorno.",
      "Sinais de alerta": "Deterioração inesperada ou nova lesão durante progressão. Lista não exaustiva. Reavaliar nova lesão ou perda de controle funcional antes de liberar atividade.",
      "Encaminhamento": "Reavaliar e encaminhar conforme necessidade."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Geral",
    "titulo": "Conduta — Retorno ao trabalho e esporte",
    "referencia": "https://bjsm.bmj.com/content/50/14/853",
    "campos": {
      "Objetivo da sessão": "Recuperar capacidade de executar demandas específicas.",
      "Intervenções": "Treinar tarefas graduadas e documentar desempenho e confiança.",
      "Dosagem": "Registrar carga, volume, pausas e exposição às demandas. Sem dosagem automática.",
      "Precauções": "Respeitar restrições e critérios específicos da condição. Consenso esportivo não define aptidão ocupacional. Documentar demandas específicas e critérios funcionais; não declarar aptidão ocupacional automaticamente.",
      "Reavaliação": "Comparar desempenho com metas e decidir conjuntamente."
    }
  },
  {
    "categoria": "Guias rápidos",
    "regiao": "Geral",
    "titulo": "Dor persistente e autocuidado",
    "referencia": "https://www.nice.org.uk/guidance/ng193",
    "campos": {
      "Contexto": "Dor persistente; distinguir dor primária e secundária.",
      "Fazer": "Investigar impacto funcional, sono, objetivos e contexto individual.",
      "Evitar": "Invalidar relato ou presumir dano estrutural como única causa.",
      "Sinais de alerta": "Mudança abrupta de sintomas, sinais sistêmicos ou neurológicos novos. Lista não exaustiva. Não atribuir automaticamente sintomas novos ao quadro de dor persistente.",
      "Encaminhamento": "Encaminhar conforme avaliação e necessidade interdisciplinar."
    }
  },
  {
    "categoria": "Conduta clínica",
    "regiao": "Geral",
    "titulo": "Conduta — Dor persistente e autocuidado",
    "referencia": "https://www.nice.org.uk/guidance/ng193",
    "campos": {
      "Objetivo da sessão": "Melhorar participação e autonomia.",
      "Intervenções": "Educação, atividade escolhida em conjunto e acompanhamento conforme diagnóstico.",
      "Dosagem": "Registrar tolerância, frequência e metas de participação. Sem dosagem automática.",
      "Precauções": "Adaptar plano à resposta e investigar piora nova. Investigar mudanças importantes do quadro sem presumir que toda piora seja habitual.",
      "Reavaliação": "Reavaliar função e objetivos valorizados pelo paciente."
    }
  }
]);

// Materiais educativos originais; personalizar e revisar antes de entregar ao paciente.
conteudos.push(...[
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Coluna",
    "titulo": "Convivendo com dor lombar",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Orientações": "Mantenha as atividades que foram liberadas e organize pequenas pausas durante tarefas prolongadas. Converse com a equipe sobre atividades que deseja recuperar.",
      "Cuidados": "Evite permanecer em repouso por longos períodos sem indicação. Não force movimentos que não foram avaliados.",
      "Exercícios domiciliares": "Siga o plano individual de movimento e fortalecimento.",
      "Quando procurar ajuda": "Procure urgência se surgir perda de controle da urina ou fezes, dormência na região genital ou fraqueza progressiva nas pernas. Dificuldade nova para urinar também merece atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Coluna",
    "titulo": "Cuidados com dor cervical",
    "referencia": "https://doi.org/10.2519/jospt.2017.0302",
    "campos": {
      "Orientações": "Alterne posições durante o dia e ajuste tarefas que exigem muito tempo na mesma postura.",
      "Cuidados": "Evite manipular o pescoço por conta própria ou forçar movimentos dolorosos.",
      "Exercícios domiciliares": "Realize apenas os movimentos cervicais e escapulares orientados.",
      "Quando procurar ajuda": "Procure avaliação urgente se houver fraqueza progressiva, dificuldade nova para andar ou sintomas neurológicos súbitos. Alterações súbitas da fala, visão ou força exigem atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Coluna",
    "titulo": "Dor irradiada para a perna",
    "referencia": "https://www.nice.org.uk/guidance/ng59",
    "campos": {
      "Orientações": "Observe onde os sintomas começam e até onde chegam. Registre alterações na força, sensibilidade e capacidade de caminhar.",
      "Cuidados": "Não tente alongar intensamente o nervo nem ignore sintomas novos.",
      "Exercícios domiciliares": "Execute somente as atividades liberadas pela equipe.",
      "Quando procurar ajuda": "Alteração recente de urina ou fezes, dormência em sela ou fraqueza progressiva exige atendimento imediato. Não aguarde a próxima sessão se surgirem esses sinais."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Ombro",
    "titulo": "Cuidados com o ombro doloroso",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40165544/",
    "campos": {
      "Orientações": "Organize objetos de uso frequente em altura confortável e ajuste o peso das tarefas de acordo com a orientação recebida.",
      "Cuidados": "Não force alcance ou resistência quando houver restrição médica.",
      "Exercícios domiciliares": "Pratique os exercícios de mobilidade e força indicados.",
      "Quando procurar ajuda": "Procure avaliação se houver trauma com perda súbita de força, deformidade ou piora inesperada. Após trauma, não tente recolocar articulação deformada por conta própria."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Ombro",
    "titulo": "Rigidez do ombro",
    "referencia": "https://doi.org/10.2519/jospt.2013.0302",
    "campos": {
      "Orientações": "Observe o que consegue fazer ao vestir-se, tomar banho ou alcançar objetos. Compartilhe essas dificuldades na consulta.",
      "Cuidados": "Evite tentar vencer a rigidez com força excessiva.",
      "Exercícios domiciliares": "Faça apenas os movimentos assistidos ou ativos selecionados pelo profissional.",
      "Quando procurar ajuda": "Procure orientação se a dor aumentar de forma persistente ou surgir perda súbita de função. Febre com articulação quente e muito dolorosa requer avaliação urgente."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Cotovelo",
    "titulo": "Dor no cotovelo e tarefas repetitivas",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/36453071/",
    "campos": {
      "Orientações": "Identifique tarefas que exigem apertar, torcer ou carregar objetos e combine adaptações com o fisioterapeuta.",
      "Cuidados": "Evite aumentar repentinamente o esforço ou repetir tarefas que provocam piora persistente.",
      "Exercícios domiciliares": "Realize exercícios de força e mobilidade prescritos; a fonte trata principalmente de dor lateral.",
      "Quando procurar ajuda": "Procure avaliação se houver trauma, deformidade, dormência ou fraqueza progressiva. Mão fria ou pálida após trauma exige atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Punho e mão",
    "titulo": "Cuidados com punho e mão",
    "referencia": "https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand",
    "campos": {
      "Orientações": "Distribua tarefas manuais ao longo do dia e use adaptações recomendadas pela equipe.",
      "Cuidados": "Não retire órteses ou imobilizações sem autorização. Material educativo; seguir restrições individualizadas.",
      "Exercícios domiciliares": "Execute movimentos de mão e punho somente dentro dos limites definidos.",
      "Quando procurar ajuda": "Procure avaliação se dedos ficarem frios, pálidos, muito inchados ou perderem sensibilidade de forma súbita. Não tente ajustar gesso ou órtese apertada por conta própria; procure atendimento urgente diante desses sinais."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Punho e mão",
    "titulo": "Dormência e formigamento nas mãos",
    "referencia": "https://www.aafp.org/afp/2021/0301/p275",
    "campos": {
      "Orientações": "Anote quais dedos apresentam sintomas e em que horário ou tarefa eles surgem.",
      "Cuidados": "Não presuma que todo formigamento seja síndrome do túnel do carpo.",
      "Exercícios domiciliares": "Use apenas orientações e dispositivos indicados para seu caso.",
      "Quando procurar ajuda": "Procure avaliação se notar perda progressiva de força, sensibilidade ou habilidade manual. Fraqueza súbita acompanhada de alteração da fala exige atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Quadril",
    "titulo": "Atividades diárias com dor no quadril",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Orientações": "Escolha tarefas e percursos compatíveis com sua capacidade atual. Use apoio quando indicado.",
      "Cuidados": "Evite aumentar distância ou resistência de uma vez e respeite restrições após cirurgia.",
      "Exercícios domiciliares": "Realize os exercícios de mobilidade e força combinados.",
      "Quando procurar ajuda": "Após uma queda, incapacidade de apoiar a perna ou dor intensa exige avaliação urgente. Não force caminhada após queda com suspeita de fratura."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Joelho",
    "titulo": "Cuidados com dor no joelho",
    "referencia": "https://www.nice.org.uk/guidance/ng226",
    "campos": {
      "Orientações": "Planeje caminhadas, escadas e tarefas conforme a tolerância e orientação profissional.",
      "Cuidados": "Não force um joelho bloqueado nem ultrapasse restrições de apoio.",
      "Exercícios domiciliares": "Faça os exercícios de quadril e joelho prescritos.",
      "Quando procurar ajuda": "Procure urgência se o joelho estiver muito quente e inchado com febre, ou houver trauma grave. Não tente destravar o joelho à força."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Joelho",
    "titulo": "Recuperação após cirurgia do joelho",
    "referencia": "https://www.nice.org.uk/guidance/ng211",
    "campos": {
      "Orientações": "Tenha por escrito as orientações sobre apoio, curativo, uso de órtese e movimento. Leve-as a cada consulta.",
      "Cuidados": "Não altere limites de flexão ou apoio por conta própria.",
      "Exercícios domiciliares": "Siga exclusivamente o programa aprovado pela equipe cirúrgica e fisioterapêutica.",
      "Quando procurar ajuda": "Falta de ar súbita, dor no peito, pé frio ou alteração importante de sensibilidade exige urgência; febre ou secreção na ferida requer avaliação. Inchaço novo e doloroso na panturrilha requer avaliação urgente."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Tornozelo e pé",
    "titulo": "Recuperação após entorse",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/33789434/",
    "campos": {
      "Orientações": "Use os recursos de proteção e apoio indicados. Observe a marcha e o inchaço durante as atividades autorizadas.",
      "Cuidados": "Não force apoio se ainda houver restrição ou suspeita de fratura.",
      "Exercícios domiciliares": "Realize os exercícios liberados de mobilidade, força e equilíbrio.",
      "Quando procurar ajuda": "Procure avaliação se houver deformidade, incapacidade de apoio, piora importante ou alteração da circulação. Pé subitamente frio ou pálido exige atendimento imediato."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Tornozelo e pé",
    "titulo": "Dor no calcanhar",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/38037331/",
    "campos": {
      "Orientações": "Observe a dor nos primeiros passos e durante o tempo em pé. Converse sobre ajustes de calçado e atividade.",
      "Cuidados": "Evite mudanças bruscas na quantidade de caminhada ou corrida.",
      "Exercícios domiciliares": "Siga os exercícios específicos de pé e tornozelo selecionados.",
      "Quando procurar ajuda": "Procure avaliação se houver trauma, ferida, dor intensa nova ou perda de sensibilidade. Se houver ferida e diabetes ou alteração de sensibilidade, procure avaliação sem atrasar."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Tornozelo e pé",
    "titulo": "Cuidados com o tendão de Aquiles",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/39611662/",
    "campos": {
      "Orientações": "Registre a resposta do tendão às atividades diárias; o local da dor ajuda a equipe a selecionar o plano.",
      "Cuidados": "Não aumente corrida, saltos ou resistência sem progressão orientada.",
      "Exercícios domiciliares": "Faça apenas exercícios de carga tendínea definidos para sua condição.",
      "Quando procurar ajuda": "Estalo súbito com perda de capacidade de impulsionar o pé exige avaliação rápida por suspeita de ruptura. Não teste repetidamente a força de impulso quando houver suspeita de ruptura."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Fraturas",
    "titulo": "Cuidados durante recuperação de fratura",
    "referencia": "https://www.nice.org.uk/guidance/ng211",
    "campos": {
      "Orientações": "Conheça os limites de apoio, movimento e uso de imobilização indicados pela ortopedia. Organize a casa para facilitar deslocamentos.",
      "Cuidados": "Não teste a consolidação com carga, impacto ou retirada antecipada da imobilização.",
      "Exercícios domiciliares": "Movimente apenas os segmentos e amplitudes autorizados.",
      "Quando procurar ajuda": "Dor desproporcional, dedos frios ou pálidos, perda de sensibilidade ou falta de ar súbita exige atendimento imediato. Não espere a próxima consulta se a dor intensa aumentar sob o gesso."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Fraturas",
    "titulo": "Uso seguro de muletas e andador",
    "referencia": "https://www.nice.org.uk/guidance/ng211",
    "campos": {
      "Orientações": "Solicite ajuste da altura e treinamento prático com o profissional. Mantenha passagens livres e superfícies estáveis.",
      "Cuidados": "Não improvise a sequência de apoio em escadas ou altere a carga permitida.",
      "Exercícios domiciliares": "Pratique transferências e marcha com supervisão conforme necessidade.",
      "Quando procurar ajuda": "Procure ajuda se houver quedas, insegurança persistente ou piora da dor durante o apoio. Após queda com lesão ou incapacidade de apoiar, procure avaliação antes de retomar treino."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Prevenção de quedas em casa",
    "referencia": "https://www.nice.org.uk/guidance/ng249",
    "campos": {
      "Orientações": "Melhore iluminação, retire obstáculos dos caminhos e mantenha objetos de uso frequente ao alcance.",
      "Cuidados": "Evite tapetes soltos, subir em móveis ou caminhar sem o dispositivo recomendado.",
      "Exercícios domiciliares": "Pratique exercícios de equilíbrio somente com a segurança indicada.",
      "Quando procurar ajuda": "Procure avaliação após queda com trauma, perda de consciência ou incapacidade de caminhar. Trauma de cabeça com perda de consciência exige atendimento urgente."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Retorno gradual às atividades",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Orientações": "Combine metas realistas para trabalho, lazer e esporte. Registre quais tarefas conseguiu retomar.",
      "Cuidados": "Não use apenas o tempo de recuperação para decidir o retorno.",
      "Exercícios domiciliares": "Siga a progressão de tarefas e resistência acordada.",
      "Quando procurar ajuda": "Procure orientação se surgir nova lesão, perda de função ou piora persistente. Não continue a atividade se houver nova instabilidade ou perda súbita de função."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Organização do plano domiciliar",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Orientações": "Escolha um local seguro e um horário que facilite seguir seu plano. Marque as sessões realizadas e leve dúvidas à consulta.",
      "Cuidados": "Não compense exercícios esquecidos duplicando a dose sem orientação.",
      "Exercícios domiciliares": "Confira a lista individual de exercícios, frequência, duração e resistência.",
      "Quando procurar ajuda": "Avise a equipe se não conseguir realizar o plano ou se surgirem sintomas inesperados. Não duplique exercícios esquecidos; peça orientação para ajustar o plano."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Cuidados após alta fisioterapêutica",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Orientações": "Revise as metas alcançadas e o plano de continuidade. Saiba como entrar em contato com a clínica se precisar de reavaliação.",
      "Cuidados": "Não interprete a alta como autorização automática para qualquer atividade de alto impacto.",
      "Exercícios domiciliares": "Mantenha somente o plano de continuidade acordado com o profissional.",
      "Quando procurar ajuda": "Procure reavaliação se retornar uma limitação importante ou surgir novo sintoma. Mantenha o contato da equipe e procure urgência diante de sintomas graves novos."
    }
  },
  {
    "categoria": "Materiais para pacientes",
    "regiao": "Geral",
    "titulo": "Vivendo com dor persistente",
    "referencia": "https://www.nice.org.uk/guidance/ng193",
    "campos": {
      "Orientações": "Registre como a dor interfere no sono, nas atividades e no bem-estar. Combine metas que sejam importantes para você.",
      "Cuidados": "Não se obrigue a aumentar atividades rapidamente nem abandone tratamentos prescritos sem orientação.",
      "Exercícios domiciliares": "Escolha com a equipe atividades graduadas e compatíveis com sua condição.",
      "Quando procurar ajuda": "Procure avaliação se houver mudança súbita do quadro ou sintomas novos preocupantes. Não atribua automaticamente sintomas novos à dor habitual."
    }
  }
]);

// Decisão clínica e instrumentos de avaliação — revisão profissional antes do uso.
conteudos.push(...[
  {
    "categoria": "Decisão clínica",
    "regiao": "Geral",
    "titulo": "Triagem e encaminhamento",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Hipóteses": "Considerar causas específicas e complicações; não concluir diagnóstico pela triagem.",
      "Dados de avaliação": "Documentar história, exame pertinente, restrições e incertezas.",
      "Sinais de alerta": "Registrar sinais presentes, ausentes na avaliação ou não investigados; suspeita de emergência exige atendimento imediato. Não classificar triagem inconclusiva como negativa; documentar destino e urgência.",
      "Alternativas": "Avaliação adicional, encaminhamento ou atendimento urgente conforme julgamento profissional.",
      "Justificativa": "Registrar motivo, destino, urgência e orientações comunicadas."
    }
  },
  {
    "categoria": "Decisão clínica",
    "regiao": "Geral",
    "titulo": "Seleção de medidas de desfecho",
    "referencia": "https://www.cosmin.nl/finding-right-tool/select-best-measurement-instrument/",
    "campos": {
      "Hipóteses": "Escolher instrumento conforme função e objetivo do paciente.",
      "Dados de avaliação": "Registrar população, versão, método, medida inicial e condição de aplicação.",
      "Sinais de alerta": "Não executar teste funcional quando houver contraindicação ou risco não controlado. Registrar motivo de teste interrompido ou não realizado, sem substituir por zero.",
      "Alternativas": "Medidas autorreferidas, amplitude, força, marcha ou tarefa funcional.",
      "Justificativa": "Comparar somente medidas equivalentes e contextualizar variação."
    }
  },
  {
    "categoria": "Decisão clínica",
    "regiao": "Geral",
    "titulo": "Revisão de hipóteses clínicas",
    "referencia": "https://www.nice.org.uk/guidance/ng197/chapter/Recommendations",
    "campos": {
      "Hipóteses": "Reconsiderar hipótese diante de evolução atípica ou resposta insuficiente.",
      "Dados de avaliação": "Comparar achados atuais, anteriores, adesão e mudanças clínicas.",
      "Sinais de alerta": "Investigar deterioração, sintomas novos e complicações. Reconsiderar diagnóstico diante de evolução incompatível e registrar necessidade de investigação adicional.",
      "Alternativas": "Reavaliar, modificar plano ou encaminhar.",
      "Justificativa": "Documentar evidências favoráveis e contrárias e próximos passos."
    }
  },
  {
    "categoria": "Decisão clínica",
    "regiao": "Geral",
    "titulo": "Seleção de protocolo revisado",
    "referencia": "https://www.nice.org.uk/guidance/ng197/chapter/Recommendations",
    "campos": {
      "Hipóteses": "Relacionar achados ao protocolo compatível com a condição e restrições.",
      "Dados de avaliação": "Conferir diagnóstico, subtipo, fase, tratamento e objetivos.",
      "Sinais de alerta": "Não usar protocolo para substituir investigação de sinais de alerta. Confirmar versão, indicação e restrições; aprovação da ficha não equivale a autorização para todo paciente.",
      "Alternativas": "Plano individual, avaliação adicional ou encaminhamento.",
      "Justificativa": "Registrar versão selecionada e justificativa das adaptações."
    }
  },
  {
    "categoria": "Decisão clínica",
    "regiao": "Geral",
    "titulo": "Critérios de progressão e alta",
    "referencia": "https://www.nice.org.uk/guidance/ng211/chapter/Recommendations",
    "campos": {
      "Hipóteses": "Avaliar se metas e critérios específicos foram atingidos.",
      "Dados de avaliação": "Comparar desempenho, medidas, autonomia e restrições atualizadas.",
      "Sinais de alerta": "Não liberar carga ou esporte apenas pelo tempo decorrido. Registrar critérios atingidos, não atingidos e restrições ainda vigentes.",
      "Alternativas": "Manter, progredir, reavaliar ou encaminhar conforme avaliação.",
      "Justificativa": "Registrar critérios objetivos, decisão e seguimento."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "NDI",
    "referencia": "https://www.sralab.org/rehabilitation-measures/neck-disability-index",
    "campos": {
      "Instrumento": "NDI",
      "Versão": "Versão autorizada de 10 itens",
      "Instruções": "Transcrever os dez valores de 0 a 5.",
      "Pontuação": "Soma 0–50; percentual = soma × 2.",
      "Interpretação": "Maior pontuação representa maior limitação autorreferida; sem classificação automática. Não imputar respostas ausentes nesta implementação; conferir versão autorizada e contexto da mudança.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "ODI",
    "referencia": "https://www.sralab.org/rehabilitation-measures/oswestry-disability-index",
    "campos": {
      "Instrumento": "ODI",
      "Versão": "Versão autorizada de 10 itens",
      "Instruções": "Transcrever dez respostas de 0 a 5; esta implementação exige todos os itens.",
      "Pontuação": "Soma 0–50; percentual = soma × 2.",
      "Interpretação": "Maior percentual representa maior limitação; não comparar versões diferentes. Não calcular percentual com itens faltantes nesta implementação; outras regras dependem da versão autorizada.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Escala numérica de dor",
    "referencia": "https://www.sralab.org/rehabilitation-measures/numeric-pain-rating-scale",
    "campos": {
      "Instrumento": "Escala numérica de dor",
      "Versão": "Escala numérica 0–10",
      "Instruções": "Registrar intensidade e contexto da medida.",
      "Pontuação": "Inteiro de 0 a 10.",
      "Interpretação": "Maior valor representa maior intensidade autorreferida. Interpretar mudança conforme população e contexto, sem limiar universal. Registrar contexto temporal e atividade; intensidade isolada não determina gravidade estrutural.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Força muscular 0–5",
    "referencia": "https://www.ukri.org/councils/mrc/facilities-and-resources/find-an-mrc-facility-or-resource/mrc-muscle-scale/",
    "campos": {
      "Instrumento": "Força muscular 0–5",
      "Versão": "Graduação manual 0–5",
      "Instruções": "Registrar músculo, lado, posição e método.",
      "Pontuação": "Graduação inteira de 0 a 5.",
      "Interpretação": "Medida ordinal; não calcular médias como força física. Registrar dor, posição e resistência; não aplicar resistência contra restrições cirúrgicas.",
      "Licença": "A UKRI informa que a escala MRC é disponibilizada sob a Open Government Licence. Atribua ao Medical Research Council e identifique adaptações ao reproduzir a escala."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Amplitude de movimento (graus)",
    "referencia": "https://pubmed.ncbi.nlm.nih.gov/40325757/",
    "campos": {
      "Instrumento": "Amplitude de movimento (graus)",
      "Versão": "Goniometria",
      "Instruções": "Registrar articulação, lado, movimento, método e posição.",
      "Pontuação": "Valor em graus.",
      "Interpretação": "Comparar movimento e método equivalentes. Distinguir amplitude ativa de passiva e não forçar fim de amplitude contraindicado.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "PSFS",
    "referencia": "https://www.sralab.org/rehabilitation-measures/patient-specific-functional-scale",
    "campos": {
      "Instrumento": "PSFS",
      "Versão": "Versão autorizada; três atividades",
      "Instruções": "Registrar três atividades escolhidas pelo paciente e respectivas notas de 0 a 10.",
      "Pontuação": "Média aritmética das três notas.",
      "Interpretação": "Maior nota representa maior capacidade; repetir as mesmas atividades. Manter as mesmas atividades e versão na comparação; não substituir atividade sem documentar a alteração.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Timed Up and Go (TUG)",
    "referencia": "https://www.sralab.org/rehabilitation-measures/timed-and-go",
    "campos": {
      "Instrumento": "Timed Up and Go (TUG)",
      "Versão": "Protocolo padronizado",
      "Instruções": "Registrar tempo obtido por profissional, condições e dispositivo.",
      "Pontuação": "Segundos.",
      "Interpretação": "Comparar condições equivalentes; não classificar risco automaticamente. Garantir supervisão conforme risco de queda; registrar dispositivo, assistência e teste interrompido.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Teste de caminhada de 10 metros",
    "referencia": "https://www.sralab.org/rehabilitation-measures/10-meter-walk-test",
    "campos": {
      "Instrumento": "Teste de caminhada de 10 metros",
      "Versão": "Protocolo padronizado",
      "Instruções": "Registrar distância efetivamente cronometrada e tempo em segundos.",
      "Pontuação": "Velocidade = distância / tempo em m/s.",
      "Interpretação": "Comparar mesmo protocolo, ritmo e assistência. Registrar percurso efetivamente cronometrado e assistência; interromper se houver risco não controlado.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Teste de caminhada de 6 minutos",
    "referencia": "https://www.sralab.org/rehabilitation-measures/6-minute-walk-test",
    "campos": {
      "Instrumento": "Teste de caminhada de 6 minutos",
      "Versão": "Protocolo padronizado",
      "Instruções": "Registrar distância percorrida em teste concluído e condições.",
      "Pontuação": "Metros.",
      "Interpretação": "Comparar condições equivalentes; registrar interrupções separadamente. Conferir contraindicações e protocolo de segurança antes do teste; interromper diante de sintomas preocupantes e registrar motivo.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  },
  {
    "categoria": "Escalas clínicas",
    "regiao": "Geral",
    "titulo": "Sentar e levantar 5 vezes",
    "referencia": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6023606/",
    "campos": {
      "Instrumento": "Sentar e levantar 5 vezes",
      "Versão": "Protocolo padronizado",
      "Instruções": "Registrar tempo de execução completa, cadeira e assistência.",
      "Pontuação": "Segundos.",
      "Interpretação": "Comparar condições equivalentes; não atribuir zero a teste não realizado. Usar cadeira estável; registrar assistência e não insistir se houver risco de queda ou restrição de carga.",
      "Licença": "Consultar condições de uso e versão autorizada; não reproduzimos questionários protegidos."
    }
  }
]);
