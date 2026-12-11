// Índice editorial original: títulos para desenvolvimento, não protocolos validados.
export const inventario: Record<string, Record<string,string[]>> = {
 "Protocolos": {
 "Coluna":["Lombalgia mecânica","Hérnia discal lombar","Estenose lombar","Cervicalgia","Dorsalgia","Espondilolistese","Radiculopatia cervical","Síndrome facetária"],
 "Ombro":["Síndrome de dor subacromial","Capsulite adesiva","Tendinopatia do manguito rotador"],
 "Cotovelo":["Epicondilalgia lateral","Epicondilalgia medial","Luxação de cotovelo"],
 "Punho e mão":["Tenossinovite de De Quervain","Síndrome do túnel do carpo"],
 "Quadril":["Tendinopatia glútea","Osteoartrose do quadril"],
 "Joelho":["Síndrome da banda iliotibial","Dor patelofemoral","Osteoartrose do joelho","Lesão do LCA","Lesão meniscal"],
 "Tornozelo e pé":["Entorse de tornozelo","Fasciopatia plantar","Tendinopatia de Aquiles","Instabilidade crônica","Síndrome do túnel do tarso","Tendinopatia dos fibulares","Metatarsalgia"],
 "Fraturas":["Vértebra lombar","Úmero","Rádio e ulna","Patela","Cóccix","Fêmur","Tíbia e fíbula","Clavícula","Escápula","Úmero proximal","Diáfise do úmero","Úmero distal","Olécrano","Cabeça do rádio","Rádio distal","Escafoide","Metacarpos","Falanges da mão","Vértebra cervical","Vértebra torácica","Pelve","Acetábulo","Colo do fêmur","Fêmur distal","Platô tibial","Tornozelo (maleolar)","Calcâneo","Tálus","Metatarsos","Falanges do pé"]},
 "Testes especiais":{
 "Coluna":["Lasègue","Slump","Spurling","Distração cervical","Valsalva"],
 "Ombro":["Jobe","Hawkins-Kennedy","Neer","Drop arm","Lift-off","Speed","Yergason"],
 "Cotovelo":["Cozen","Mill","Maudsley"],
 "Punho e mão":["Phalen","Tinel","Finkelstein"],
 "Quadril":["FADIR","FABER","Thomas","Ober","Trendelenburg"],
 "Joelho":["Lachman","Gaveta anterior","Gaveta posterior","McMurray","Thessaly","Estresse em valgo","Estresse em varo"],
 "Tornozelo e pé":["Gaveta anterior","Inclinação talar","Thompson","Tinel do tibial posterior"]},
 "Exercícios":{
 "Coluna":["Mobilidade torácica","Inclinação pélvica","Ponte","Bird dog","Dead bug"],
 "Ombro":["Mobilidade assistida","Rotação externa","Remada","Deslizamento na parede"],
 "Cotovelo":["Flexão e extensão","Pronação e supinação","Fortalecimento de extensores"],
 "Punho e mão":["Mobilidade de punho","Deslizamento tendíneo","Preensão"],
 "Quadril":["Abdução de quadril","Ponte","Sentar e levantar"],
 "Joelho":["Extensão de joelho","Elevação da perna estendida","Agachamento","Step-up"],
 "Tornozelo e pé":["Mobilidade de tornozelo","Elevação de calcanhar","Equilíbrio unipodal","Mobilidade dos dedos"]},
 "Guias rápidos":{"Geral":["Triagem de sinais de alerta","Encaminhamento","Precauções pós-operatórias","Reavaliação funcional"]},
 "Conduta clínica":{"Geral":["Avaliação inicial","Sessão de acompanhamento","Reavaliação","Planejamento de alta"]},
 "Decisão clínica":{"Geral":["Raciocínio diferencial","Triagem e encaminhamento","Seleção de medidas de desfecho"]},
 "Escalas clínicas":{"Geral":["NDI","Escala numérica de dor","Força muscular 0–5"]},
 "Materiais para pacientes":{"Geral":["Orientações domiciliares","Registro de sintomas","Preparação para consulta"]},
 "Redes sociais":{"Geral":["Reels educativo","Carrossel informativo","Stories de perguntas"]}
};
export function pontuarNDI(respostas: readonly (number|null)[]) {
 if(respostas.length!==10 || respostas.some(x=>x===null||!Number.isInteger(x)||x<0||x>5))return null;
 const total=respostas.reduce<number>((s,x)=>s+(x??0),0);
 return {total,percentual:total*2};
}
export function normalizarBusca(s:string){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
