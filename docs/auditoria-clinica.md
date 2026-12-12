# Auditoria científica e clínica — Assistente Clínico

Data: 2026-12-10. Escopo: 190 fichas editoriais. Nenhuma ficha recebeu aprovação clínica nesta auditoria automatizada.

## Evidência consultada nesta rodada
- https://pubmed.ncbi.nlm.nih.gov/40165544/ — diretriz de tendinopatia do manguito rotador (2025); aplicabilidade restrita à população e condição estudadas.
- https://pubmed.ncbi.nlm.nih.gov/33789434/ — entorse lateral e instabilidade crônica; não extrapolar para todas as patologias do pé.
- https://www.nice.org.uk/guidance/ng211/chapter/Recommendations — reabilitação após trauma; não equivale a protocolos de cada fratura ou técnica cirúrgica.
- https://pubmed.ncbi.nlm.nih.gov/32725446/ — combinação de testes para lesões do manguito posterosuperior; nenhum teste isolado confirma diagnóstico.
- https://pubmed.ncbi.nlm.nih.gov/35949377/ — testes de LCA em lesão aguda.
- https://pubmed.ncbi.nlm.nih.gov/27693100/ — revisão de revisões sobre testes do joelho.
- https://pubmed.ncbi.nlm.nih.gov/17720798/ — revisão de testes do ombro incluindo Neer e Speed.

## Achados e critérios
- Referência existente não equivale a evidência específica. Links gerais da OMS, AO e bancos de medidas exigem complementação conforme ficha.
- Fraturas: verificar classificação, estabilidade, cirurgia, órtese, limites de carga e movimento e autorização da equipe. Não usar cronograma universal.
- Testes: conferir técnica, população, contraindicações, precisão e limites; não transformar resultado isolado em diagnóstico.
- Exercícios: conferir indicação, execução, precauções, dose individual e critérios de progressão.
- Escalas: conferir versão autorizada, licença, população, método e regra de pontuação; não equiparar versões.
- Materiais ao paciente: revisar linguagem, sinais de urgência, restrições e adequação individual.
- Antes de aprovação: ler fonte primária ou diretriz aplicável e registrar seção/página, limitações, identidade do revisor habilitado e data. Revisar novamente após alteração.
- A auditoria bibliográfica permanece parcial. A revisão integral, a avaliação da qualidade das evidências e a validação prospectiva ainda estão pendentes.
- Mantenha o conteúdo editorial em rascunho até o parecer de um profissional habilitado.


## Conferência original do inventário em 11/12/2026

As 190 fichas do código têm correspondência de categoria, região, título e referência na [matriz de revisão](matriz-revisao-clinica.md). Foram identificadas **81 URLs distintas**, contando separadamente endereços diferentes de uma mesma diretriz. O inventário confirma o vínculo entre código e matriz. A leitura clínica integral segue pendente.

| Fichas a priorizar | Escopo da fonte | Conferência necessária |
|---|---|---|
| Fraturas maleolar, calcâneo, tálus e metatarsos | As quatro apontam para o currículo geral de reconstrução do pé e tornozelo. | Localizar o capítulo do subtipo e da intervenção, com as restrições aplicáveis à condição e ao tratamento. [AO Surgery Reference](https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/curriculum/foot-and-ankle-trauma-reconstruction) |
| Reavaliação geral e mobilidade dos dedos | A referência é uma diretriz de entorse lateral e instabilidade do tornozelo. | Complementar com fonte específica para as afirmações sobre reavaliação geral e mobilidade digital. [PubMed](https://pubmed.ncbi.nlm.nih.gov/33789434/) |
| Raciocínio diferencial geral, Jobe e Hawkins-Kennedy | A referência trata de combinação de testes para lesões do manguito posterosuperior. | Conferir a cobertura de cada teste, a população e o limite do uso da fonte em um roteiro geral. [PubMed](https://pubmed.ncbi.nlm.nih.gov/32725446/) |
| Dor e parestesias da mão | As fichas apontam para diretriz específica de síndrome do túnel do carpo. | Conferir escopo do diagnóstico diferencial e indicar uma fonte complementar onde necessário. [AAOS](https://www.aaos.org/quality/quality-programs/carpal-tunnel-syndrome/) |
| Seleção de medidas de desfecho | A fonte fundamenta o método de seleção, sobretudo de instrumentos autorreferidos. | Conferir propriedades, população, adaptação brasileira e licença na fonte de cada instrumento. [COSMIN](https://www.cosmin.nl/finding-right-tool/select-best-measurement-instrument/) |

Fontes direcionadas a uma condição também exigem leitura cuidadosa. A diretriz de tendinopatia do manguito rotador e a revisão de testes de LCA em lesão aguda oferecem recortes mais específicos. Confira se cada afirmação da ficha está coberta pela fonte e se a indicação corresponde à população avaliada. [Manguito rotador](https://pubmed.ncbi.nlm.nih.gov/40165544/) · [LCA](https://pubmed.ncbi.nlm.nih.gov/35949377/)

### Repetir a conferência

Com Node 22.18 ou posterior, na raiz do repositório:

```sh
node scripts/auditar-referencias-clinicas.mjs
node scripts/auditar-referencias-clinicas.mjs --verificar-links
```

O primeiro comando compara o código com a matriz e lista as fontes com a quantidade de fichas vinculadas. O segundo também tenta acessar as URLs. Respostas HTTP, erros de acesso e redirecionamentos orientam a conferência manual. Em 11/12/2026, a checagem via HTTPS com redirecionamentos seguidos recebeu **75 respostas 2xx** (20 com HTTP 200, 22 com 203 e 33 com 206). As seis fontes abaixo responderam com **HTTP 403** neste ambiente. Nenhuma das 81 consultas retornou 404 ou 410. Um código 403 exige conferência manual de acesso e pode depender do portal, da rede ou de assinatura.

- **JOSPT** · diretrizes de cervicalgia e capsulite adesiva. [DOI 10.2519/jospt.2017.0302](https://doi.org/10.2519/jospt.2017.0302) · [DOI 10.2519/jospt.2013.0302](https://doi.org/10.2519/jospt.2013.0302)
- **BMJ** · duas referências de `British Journal of Sports Medicine`. [Volume 58](https://bjsm.bmj.com/content/58/24/1486) · [Volume 50](https://bjsm.bmj.com/content/50/14/853)
- **Frimley Health NHS** · biblioteca de informações sobre cotovelo, punho e mão. [Frimley Health NHS](https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand)
- **JAMA Network Open** · referência vinculada na matriz. [DOI 10.1001/jamanetworkopen.2023.37001](https://doi.org/10.1001/jamanetworkopen.2023.37001)

Em cada revisão profissional, registre a versão e a data da fonte, capítulo ou página consultada, população, limitações, licença e parecer. A matriz continua indicando **Pendente** para as 190 fichas.


## Revisão bibliográfica por escopo em 12/12/2026

O catálogo e a matriz continuam com **190 fichas**, agora vinculadas a **88 URLs distintas** após a atualização bibliográfica. Foram corrigidas referências em 12 rascunhos e registrada a licença informada pela UKRI para a escala MRC. As mudanças preservam o estado **Pendente** da revisão profissional.

A auditoria repetiu a consulta às 81 URLs do inventário anterior. Houve 53 respostas HTTP 200, 22 respostas HTTP 203 e seis respostas HTTP 403. As 22 respostas 203 encaminhavam para uma página intermediária no PubMed. As identidades bibliográficas desses 22 artigos foram conferidas por PMID no Europe PMC. O Crossref confirmou os títulos de cinco artigos com 403 no portal editorial. O acesso à biblioteca Frimley Health NHS segue pendente neste ambiente. Foram consultados os resumos ou seções relevantes das referências abaixo. [Europe PMC](https://europepmc.org/) · [Crossref](https://search.crossref.org/)

### Pauta de revisão das 190 fichas

A [pauta de leitura por ficha](pauta-revisao-clinica.csv) vincula cada entrada à fonte atual e à próxima conferência. Das 190 linhas, 42 apontam para uma seção ou um resumo consultado, 52 para resumos de artigos indexados, 78 para identificação na página da fonte, 13 para metadados Crossref após restrição de acesso e cinco para a biblioteca Frimley Health NHS, cujo conteúdo ainda precisa ser conferido. Esses números são por ficha, pois uma fonte pode aparecer várias vezes. A coluna **Abrir ficha no aplicativo** leva ao tópico exato depois que o profissional entra no sistema.

O filtro de prioridade organiza a revisão editorial. Na etapa clínica, abra a ficha, confronte cada orientação com a fonte integral, registre a seção e a versão que sustentam o conteúdo, e salve o parecer e a identificação do revisor na biblioteca clínica. Todas as linhas da pauta permanecem pendentes.

### Correções nas fichas e limites de aplicação

- **Quatro protocolos de fraturas.** O catálogo agora aponta para os índices AO de cada local anatômico. A página dos maléolos distingue padrões e relação sindesmótica, e as páginas de calcâneo, tálus e metatarsos remetem às respectivas classificações e opções de tratamento. Antes de aprovar cada ficha, selecione o subtipo, a técnica e a seção de cuidados, conferindo limites de mobilidade e carga com a equipe assistente. [Maléolos](https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/malleoli) · [Calcâneo](https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/calcaneous) · [Tálus](https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/talus) · [Metatarsos](https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/metatarsals)
- **Jobe e Hawkins-Kennedy.** A coorte ROW apresenta dados de ambos os testes em pessoas avaliadas por suspeita de lesão do manguito rotador. O parecer deve conferir a técnica, a população atendida e os limites de interpretação do resultado isolado. [Jain et al., 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5218987/)
- **Raciocínio diferencial.** O relatório das National Academies descreve coleta de dados, hipóteses e revisão iterativa do diagnóstico. Serve como referência metodológica para a documentação do raciocínio. Critérios de triagem e encaminhamento exigem fontes próprias por condição. [The Diagnostic Process, 2015](https://www.nationalacademies.org/read/21794/chapter/4)
- **Reavaliação.** A recomendação 1.2.12 da NICE orienta reavaliar periodicamente necessidades e progresso após trauma, com medidas adequadas. Outras populações exigem conferência de aplicabilidade. [NICE NG211, 2022](https://www.nice.org.uk/guidance/ng211/chapter/Recommendations#rehabilitation-assessment)
- **Mobilidade dos dedos.** A AAOS apresenta tarefas ativas dos dedos no contexto de condicionamento de pé e tornozelo. O rascunho permanece sujeito à revisão da técnica de flexão e extensão, das contraindicações e do contexto de liberação. [AAOS OrthoInfo](https://www.orthoinfo.org/bodypart/foot-ankle/foot-and-ankle-conditioning-program/)
- **Dor e parestesias da mão.** O guia, a conduta e o material educativo agora citam uma revisão de neuropatias periféricas do membro superior. A revisão cobre territórios, fraqueza e causas compressivas diversas. Os sinais vasculares, centrais e de urgência dos rascunhos ainda exigem fontes específicas. [AAFP, 2021](https://www.aafp.org/afp/2021/0301/p275)
- **Rigidez do ombro.** Os metadados do DOI cadastrado identificam a diretriz de capsulite adesiva de 2013. Confira atualizações e causas diferentes de rigidez antes de aplicar o material geral. [Crossref](https://api.crossref.org/works/10.2519/jospt.2013.0302)

### Conferência de testes com maior risco de extrapolação

| Teste | Resultado da conferência |
|---|---|
| Lasègue e slump | O estudo avalia as duas manobras em pessoas com sintomas radiculares lombares. Inclua no parecer a condição-alvo e os critérios de interpretação do estudo. [PMID 29253501](https://europepmc.org/article/MED/29253501) |
| Spurling, distração cervical e Valsalva | A revisão inclui as três manobras e descreve dados limitados e heterogêneos. Confira técnica e contraindicações antes da aplicação. [Rubinstein et al., 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC2200707/) |
| Cozen, Mill e Maudsley | O resumo apresenta dados de Cozen e aponta limitações na base de acurácia. Complete os rascunhos de Mill e Maudsley com evidência específica antes da aprovação. [PMID 33814224](https://europepmc.org/article/MED/33814224) |
| Phalen e Tinel | A revisão discute acurácia na suspeita de síndrome do túnel do carpo e sinaliza heterogeneidade. Registre a hipótese clínica e outros achados relevantes junto ao resultado. [Revisão de 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10294560/) |
| FADIR e FABER | A revisão aponta ampla variação de acurácia conforme a condição intra-articular avaliada. Identifique população, condição-alvo, execução e limite de interpretação. [Revisão de 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12276548/) |
| Thomas e Ober | A fonte de Thomas estudou a variante modificada com controle da inclinação pélvica. A de Ober é um estudo anatômico em cadáveres. A extrapolação para outras variantes e inferências em atendimento requer evidência própria. [Thomas modificado](https://pmc.ncbi.nlm.nih.gov/articles/PMC4991856/) · [Ober](https://europepmc.org/article/MED/26755689) |

### Licença, versão e método de escalas

- **NDI e ODI.** A base Rehabilitation Measures informa acesso livre em alguns usos e possibilidade de taxas para organizações de saúde ou uso comercial e tecnológico. Confirme com a entidade detentora a versão brasileira, licença de uso clínico e permissão para eventual reprodução digital. Foram localizados os estudos de adaptação brasileira de Cook et al. para NDI e de Vigatto et al. para ODI. [NDI](https://www.sralab.org/rehabilitation-measures/neck-disability-index) · [ODI](https://www.sralab.org/rehabilitation-measures/oswestry-disability-index) · [Adaptação brasileira do NDI](https://europepmc.org/article/MED/16778699) · [Adaptação brasileira do ODI](https://europepmc.org/article/MED/17304141)
- **PSFS.** A base marca o instrumento como gratuito para acesso. O estudo brasileiro localizado avaliou pessoas com dor lombar crônica inespecífica. Confirme termos de distribuição, população e número de atividades da versão usada antes da comparação. [PSFS](https://www.sralab.org/rehabilitation-measures/patient-specific-functional-scale) · [Estudo da PSFS-B de 2024](https://europepmc.org/article/MED/39326335)
- **Força muscular 0–5.** A UKRI informa disponibilização da escala MRC sob a Open Government Licence. Para reutilização, atribua ao Medical Research Council e identifique mudanças. O registro de força depende da técnica, do músculo e da posição. [UKRI](https://www.ukri.org/councils/mrc/facilities-and-resources/find-an-mrc-facility-or-resource/mrc-muscle-scale/)
- **ADM.** A revisão cadastrada avalia confiabilidade de métodos de medida em membros inferiores de pessoas jovens e saudáveis. Confira a aplicabilidade à articulação, método e população da ficha. [PMID 40325757](https://europepmc.org/article/MED/40325757)
- **Caminhada de seis minutos e sentar e levantar cinco vezes.** O padrão ERS/ATS é voltado a doenças respiratórias crônicas, e a diretriz cadastrada para sentar e levantar é de reabilitação neurológica. Confira protocolo, contraindicações, supervisão e população antes de comparar resultados. [ERS/ATS de 2014](https://europepmc.org/article/MED/25359355) · [Diretriz de reabilitação neurológica](https://pmc.ncbi.nlm.nih.gov/articles/PMC6023606/)
