import { readFile } from "node:fs/promises";
import { conteudos } from "../src/lib/assistente-conteudos.ts";

const matriz = await readFile(new URL("../docs/matriz-revisao-clinica.md", import.meta.url), "utf8");
const fichas = (matriz.match(/^\| .+ \|$/gm) ?? [])
  .slice(1)
  .map((linha) => linha.slice(2, -2).split(" | "));
const chave = ({ categoria, regiao, titulo }) => JSON.stringify([categoria, regiao, titulo]);
const porFicha = new Map(
  fichas.map(([categoria, regiao, titulo, referencia]) => [chave({ categoria, regiao, titulo }), referencia]),
);
const referencias = new Map();
const catalogo = new Set();
let erros = fichas.length - porFicha.size;

if (erros) console.error(`A matriz contém ${erros} linhas duplicadas.`);

for (const ficha of conteudos) {
  const id = chave(ficha);
  if (catalogo.has(id)) {
    erros++;
    console.error(`Ficha duplicada no catálogo: ${id}`);
  }
  catalogo.add(id);
  if (porFicha.get(id) !== ficha.referencia) {
    erros++;
    console.error(`Ficha ausente ou referência divergente na matriz: ${id}`);
  }

  try {
    const url = new URL(ficha.referencia);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    const vinculadas = referencias.get(ficha.referencia) ?? [];
    vinculadas.push(`${ficha.categoria} · ${ficha.regiao} · ${ficha.titulo}`);
    referencias.set(ficha.referencia, vinculadas);
  } catch {
    erros++;
    console.error(`Referência HTTPS inválida: ${id}`);
  }
}

for (const id of porFicha.keys()) {
  if (catalogo.has(id)) continue;
  erros++;
  console.error(`Ficha ausente no catálogo: ${id}`);
}

console.log(`${conteudos.length} fichas no catálogo, ${fichas.length} na matriz e ${referencias.size} URLs distintas.`);
for (const [url, vinculadas] of [...referencias].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${vinculadas.length}\t${url}`);
}

if (!erros && process.argv.includes("--verificar-links")) {
  console.log("\nDisponibilidade HTTP observada (não avalia pertinência científica):");
  const urls = [...referencias.keys()];
  for (let inicio = 0; inicio < urls.length; inicio += 4) {
    const lote = await Promise.all(urls.slice(inicio, inicio + 4).map(async (url) => {
      try {
        const resposta = await fetch(url, {
          signal: AbortSignal.timeout(8000),
          headers: { Range: "bytes=0-0" },
        });
        await resposta.body?.cancel();
        const destino = resposta.url !== url ? ` → ${resposta.url}` : "";
        const status = resposta.ok ? "respondeu" : "conferência manual";
        return `${resposta.status} · ${status}\t${url}${destino}`;
      } catch {
        return `Sem resposta neste ambiente\t${url}`;
      }
    }));
    for (const resultado of lote) console.log(resultado);
  }
}

if (erros) process.exitCode = 1;
