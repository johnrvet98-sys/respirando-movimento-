# Modelo anatômico

A figura clínica usa a malha humana hm08 do MakeHuman Community para cabeça, pescoço, olhos e mãos. A geometria do uniforme, o cabelo, os materiais, a iluminação e a articulação foram adaptados para o Respirando Movimento. As marcações anatômicas preservam os rótulos já gravados em prontuários.

O arquivo local `public/modelos/corpo-anatomico-v1.json` é carregado quando a figura abre. Caso falte o arquivo ou o navegador não consiga lê-lo, a figura procedural continua disponível. O mapa 2D e a seleção por lista também estão disponíveis em qualquer momento.

## Origem e licença

- Origem confirmada no commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`. [Malha MakeHuman hm08](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj)
- O arquivo OBJ declara lançamento em **CC0 1.0 Universal**. Os titulares indicados são Data Collection AB, Joel Palmius e Jonas Hauquier. [Licença dos ativos](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md)
- A adaptação usa geometria da malha. Os materiais e a aplicação da marca são produzidos no projeto.

## Regerar

Use Blender 4.3 ou posterior com o OBJ confirmado pelo SHA-256 `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c`.

```bash
blender -b --factory-startup -t 1 -P scripts/gerar-corpo-anatomico.py -- base.obj public/modelos/corpo-anatomico-v1.json
```

## Versão texturizada de corpo inteiro

O arquivo `public/modelos/corpo-texturizado-v1.glb` contém a figura articulada, suas texturas e os marcadores. A interface carrega esse modelo ao abrir a figura 3D em navegadores com WebGL 2. A figura anterior, o mapa 2D e a lista de pontos continuam disponíveis. As animações ilustram a localização das regiões no mapa corporal.

- Geometria base MakeHuman hm08 sob CC0 1.0, com a origem acima.
- Estrutura e pesos do esqueleto da configuração Game Engine adaptados do MPFB2. [Arquivos do esqueleto](https://github.com/makehumancommunity/mpfb2/tree/3dd4b202ab5c2f1ac47e391d89302e0258ca3803/src/mpfb/data/rigs/standard)
- Texturas Aksel, de Mindfront, do pacote Skins 02 distribuído sob CC0. [Arquivo oficial](https://files.makehumancommunity.org/asset_packs/skins02/skins02_cc0.zip)
- Camiseta e calça `male_casualsuit06`, cabelo `short01` e sapatos `shoes06` do pacote oficial de ativos CC0. O projeto adaptou as cores e aplicou a marca do Respirando Movimento. [Arquivo oficial](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip)

SHA-256 do GLB publicado: `dea5e29f66499ee85b175f81404d4636978051e8c06274ded71f91a05bdb6a2e`.
