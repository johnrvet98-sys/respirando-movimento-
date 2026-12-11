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


## Conferência do inventário em 11/12/2026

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

- **JOSPT** · diretrizes de cervicalgia e estabilidade do tornozelo. [DOI 10.2519/jospt.2017.0302](https://doi.org/10.2519/jospt.2017.0302) · [DOI 10.2519/jospt.2013.0302](https://doi.org/10.2519/jospt.2013.0302)
- **BMJ** · duas referências de `British Journal of Sports Medicine`. [Volume 58](https://bjsm.bmj.com/content/58/24/1486) · [Volume 50](https://bjsm.bmj.com/content/50/14/853)
- **Frimley Health NHS** · biblioteca de informações sobre cotovelo, punho e mão. [Frimley Health NHS](https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/elbow-wrist-and-hand)
- **JAMA Network Open** · referência vinculada na matriz. [DOI 10.1001/jamanetworkopen.2023.37001](https://doi.org/10.1001/jamanetworkopen.2023.37001)

Em cada revisão profissional, registre a versão e a data da fonte, capítulo ou página consultada, população, limitações, licença e parecer. A matriz continua indicando **Pendente** para as 190 fichas.
