// Conteúdo original para revisão editorial, não aprovado para atendimento.
export type ConteudoClinico = { categoria:string; regiao:string; titulo:string; referencia:string; campos:Record<string,string> };
const lombar="https://www.nice.org.uk/guidance/ng59/chapter/Recommendations";
const tornozelo="https://pubmed.ncbi.nlm.nih.gov/33789434/";
const ombro="https://pubmed.ncbi.nlm.nih.gov/32725446/";
export const conteudos: ConteudoClinico[] = [
 {categoria:"Protocolos",regiao:"Coluna",titulo:"Lombalgia mecânica",referencia:lombar,campos:{
 "Patologia e indicação":"Adultos com dor lombar inespecífica, após avaliação diferencial.",
 "Objetivos":"Recuperar função e participação nas atividades habituais.",
 "Contraindicações":"Investigar suspeita de trauma relevante, infecção, neoplasia ou déficit neurológico progressivo antes de iniciar.",
 "Fase aguda":"Educação individualizada e manutenção das atividades toleradas; avaliar impacto funcional.",
 "Fase subaguda":"Planejar atividade graduada conforme capacidades e preferências.",
 "Reabilitação":"Programa ativo individualizado, com reavaliação de função e tolerância.",
 "Retorno funcional":"Simular demandas habituais de forma progressiva.",
 "Critérios de progressão e alta":"Metas funcionais acordadas, autonomia e plano de autocuidado; sem prazo fixo."}},
 {categoria:"Protocolos",regiao:"Tornozelo e pé",titulo:"Entorse de tornozelo",referencia:tornozelo,campos:{
 "Patologia e indicação":"Entorse lateral confirmada após avaliação de lesões associadas.",
 "Objetivos":"Recuperar marcha, amplitude, controle postural e confiança.",
 "Contraindicações":"Suspeita de fratura, lesão sindesmótica ou comprometimento neurovascular requer avaliação apropriada.",
 "Fase aguda":"Avaliar necessidade de suporte externo e proteção da carga.",
 "Fase subaguda":"Mobilidade ativa protegida e progressão individualizada da carga.",
 "Reabilitação":"Treinar força, equilíbrio e coordenação conforme déficits.",
 "Retorno funcional":"Progredir para as demandas específicas da atividade.",
 "Critérios de progressão e alta":"Avaliar sintomas, estabilidade percebida e desempenho funcional; não usar apenas o tempo."}},
 {categoria:"Guias rápidos",regiao:"Geral",titulo:"Triagem de sinais de alerta",referencia:lombar,campos:{
 "Contexto":"Triagem de dor lombar; não constitui lista universal de emergência.",
 "Fazer":"Investigar causas específicas quando sintomas são novos ou mudam.",
 "Evitar":"Classificar automaticamente a queixa como mecânica.",
 "Sinais de alerta":"Suspeita de síndrome da cauda equina, infecção, câncer ou fratura exige investigação.",
 "Encaminhamento":"Suspeita de emergência neurológica requer atendimento imediato."}},
 {categoria:"Conduta clínica",regiao:"Geral",titulo:"Reavaliação",referencia:tornozelo,campos:{
 "Objetivo da sessão":"Comparar medidas iniciais e atuais de função.",
 "Intervenções":"Repetir medidas pertinentes, registrar resposta e discutir metas.",
 "Dosagem":"Individualizar após avaliação; sem dose padrão.",
 "Precauções":"Investigar piora inesperada antes de progredir.",
 "Reavaliação":"Documentar limitações restantes e decisão profissional."}},
 {categoria:"Testes especiais",regiao:"Ombro",titulo:"Jobe",referencia:ombro,campos:{
 "Objetivo":"Investigar achados compatíveis com comprometimento do supraespinal.",
 "Execução":"Avaliação resistida de elevação no plano escapular; técnica e posição devem ser confirmadas pelo revisor antes da publicação.",
 "Interpretação":"Registrar dor e fraqueza separadamente. O resultado isolado não estabelece diagnóstico.",
 "Limitações":"Dor, esforço e outras alterações do ombro podem afetar o resultado.",
 "Contraindicações":"Não provocar resistência em suspeita de lesão aguda grave ou restrição pós-operatória."}},
 {categoria:"Testes especiais",regiao:"Ombro",titulo:"Hawkins-Kennedy",referencia:ombro,campos:{
 "Objetivo":"Investigar reprodução de sintomas relacionados à região subacromial.",
 "Execução":"Manobra passiva de rotação interna com ombro e cotovelo flexionados; confirmar técnica padronizada antes de publicar.",
 "Interpretação":"Reprodução de dor habitual é um achado provocativo, não confirmação isolada de uma patologia.",
 "Limitações":"Especificidade limitada; correlacionar com histórico e outros achados.",
 "Contraindicações":"Respeitar restrições de movimento, trauma recente e irritabilidade elevada."}},
 {categoria:"Exercícios",regiao:"Tornozelo e pé",titulo:"Equilíbrio unipodal",referencia:tornozelo,campos:{
 "Objetivo":"Controle postural e estabilidade funcional.",
 "Nível":"Individualizado",
 "Posição inicial":"Em pé próximo de apoio estável, sob supervisão quando necessário.",
 "Execução":"Transferir peso para um membro conforme liberação de carga e manter controle postural.",
 "Séries":"Definir pelo profissional","Repetições":"Definir pelo profissional","Duração":"Definir pelo profissional",
 "Progressão":"Reduzir apoio ou aumentar desafio somente após demonstrar controle.",
 "Precauções":"Risco de queda, restrição de carga e dor crescente."}},
 {categoria:"Exercícios",regiao:"Tornozelo e pé",titulo:"Mobilidade de tornozelo",referencia:tornozelo,campos:{
 "Objetivo":"Recuperar movimento ativo protegido.",
 "Nível":"Individualizado","Posição inicial":"Sentado com membro apoiado.",
 "Execução":"Movimentar o tornozelo dentro da amplitude liberada e tolerada.",
 "Séries":"Individualizar","Repetições":"Individualizar","Duração":"Individualizar",
 "Progressão":"Ampliar movimento ou carga após reavaliação.",
 "Precauções":"Respeitar restrições pós-operatórias e suspeitas de lesões associadas."}},
 {categoria:"Materiais para pacientes",regiao:"Geral",titulo:"Registro de sintomas",referencia:lombar,campos:{
 "Orientações":"Anote atividades que ficaram difíceis, mudanças nos sintomas e dúvidas para a próxima consulta.",
 "Cuidados":"Siga as orientações individualizadas da equipe.",
 "Exercícios domiciliares":"Somente os selecionados pelo profissional responsável.",
 "Quando procurar ajuda":"Procure orientação se surgirem sintomas novos ou piora inesperada."}},
 {categoria:"Decisão clínica",regiao:"Geral",titulo:"Raciocínio diferencial",referencia:ombro,campos:{
 "Hipóteses":"Registrar possibilidades compatíveis com história e exame.",
 "Dados de avaliação":"Combinar achados subjetivos e objetivos.",
 "Sinais de alerta":"Registrar investigação e necessidade de encaminhamento.",
 "Alternativas":"Explicitar incerteza e diagnósticos diferenciais.",
 "Justificativa":"Documentar por que os achados sustentam ou enfraquecem cada hipótese; não produzir diagnóstico automático."}}
];
