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
