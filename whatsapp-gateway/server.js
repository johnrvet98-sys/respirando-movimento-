// Gateway de WhatsApp por QR Code da Respirando Movimento (roda na Railway, sempre ligado).
// Usa o whatsapp.js do kit do G&P Notify sem mudar a lógica de conexão.
//
// Variáveis:
//   SENHA          senha do painel e das chamadas do sistema (Authorization: Bearer <SENHA>)
//   PASTA_SESSAO   /data/whatsapp-sessao (volume da Railway montado em /data)
//   NOME_APP       nome em "Aparelhos conectados"
//   WEBHOOK_URL    para onde repassar as mensagens recebidas (o sistema na Cloudflare)
import path from "node:path";
import crypto from "node:crypto";
import express from "express";
import { WhatsApp } from "./whatsapp.js";

const PORTA = Number(process.env.PORT ?? 3000);
const SENHA = process.env.SENHA ?? "";
const PASTA_SESSAO = process.env.PASTA_SESSAO ?? path.join(import.meta.dirname, "dados/whatsapp-sessao");
const WEBHOOK_URL = process.env.WEBHOOK_URL ?? "";

const whatsapp = new WhatsApp({ pastaSessao: PASTA_SESSAO, nomeNavegador: process.env.NOME_APP ?? "Respirando Movimento" });

// ---- Repasse das mensagens recebidas para o sistema (com novas tentativas) ----
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function repassar(evento) {
  if (!WEBHOOK_URL) return;
  for (let tentativa = 1; tentativa <= 8; tentativa++) {
    try {
      const r = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SENHA}` },
        body: JSON.stringify(evento),
        signal: AbortSignal.timeout(15000),
      });
      if (r.ok) return;
      if (r.status >= 400 && r.status < 500 && r.status !== 429) {
        console.error(`Webhook recusou a mensagem (${r.status}).`);
        return;
      }
    } catch (e) {
      console.warn(`Webhook indisponível (${e.message}).`);
    }
    await esperar(Math.min(300000, 5000 * 2 ** (tentativa - 1)));
  }
  console.error("Mensagem recebida não pôde ser repassada após várias tentativas.");
}

whatsapp.on("mensagem", ({ id, telefone, nome, texto }) => {
  if (!telefone) return; // sem número identificável não dá para ligar ao paciente/lead
  console.log(`Recebida de ${telefone}`);
  void repassar({ id: id ?? crypto.randomUUID(), telefone, nome, texto, recebida_em: new Date().toISOString() });
});

whatsapp.on("enviada_celular", ({ id, telefone, texto }) => {
  if (!telefone) return;
  console.log(`Enviada pelo celular para ${telefone}`);
  void repassar({ id: id ?? crypto.randomUUID(), telefone, texto, deMim: true, enviada_em: new Date().toISOString() });
});

// ---- HTTP ----
const app = express();
app.use(express.json({ limit: "100kb" }));

// Saúde (sem senha, sem dados sensíveis) para o healthcheck da Railway.
app.get("/saude", (_req, res) => res.json({ ok: true }));

if (!SENHA) console.warn("⚠ Defina SENHA: sem ela o painel e o envio ficam abertos para qualquer pessoa.");
function senhaConfere(valor) {
  const a = crypto.createHash("sha256").update(String(valor ?? "")).digest();
  const b = crypto.createHash("sha256").update(SENHA).digest();
  return crypto.timingSafeEqual(a, b);
}
app.use((req, res, next) => {
  if (!SENHA) return next();
  const [tipo, valor] = String(req.headers.authorization ?? "").split(" ");
  if (tipo === "Bearer" && senhaConfere(valor)) return next();
  if (tipo === "Basic" && valor) {
    const senha = Buffer.from(valor, "base64").toString().split(":").slice(1).join(":");
    if (senhaConfere(senha)) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="WhatsApp Respirando Movimento"').status(401).send("Senha necessária");
});

app.use(express.static(path.join(import.meta.dirname, "public")));

app.get("/api/status", (_req, res) => {
  res.json({ status: whatsapp.status, qr: whatsapp.qr, numero: whatsapp.numero });
});

app.post("/api/enviar", async (req, res) => {
  const { telefone, texto } = req.body ?? {};
  if (!telefone || !texto) return res.status(400).json({ ok: false, erro: "Informe telefone e texto" });
  try {
    await whatsapp.enviar({ telefone: String(telefone) }, String(texto).slice(0, 4000));
    res.json({ ok: true });
  } catch (e) {
    const desconectado = /não está conectado|tempo esgotado/i.test(e.message);
    res.status(desconectado ? 503 : 422).json({ ok: false, erro: e.message });
  }
});

app.post("/api/desconectar", async (_req, res) => {
  await whatsapp.desconectar();
  res.json({ ok: true });
});

const servidor = app.listen(PORTA, () => console.log(`Gateway WhatsApp na porta ${PORTA}`));

// ---- Relógio da fila: pede ao sistema para enviar as mensagens vencidas a cada minuto ----
// (lembretes saem na hora certa; o GitHub Actions a cada 5 min continua como reserva)
const DISPATCH_URL = process.env.DISPATCH_URL ?? (WEBHOOK_URL ? new URL("/api/public/jobs/dispatch-whatsapp", WEBHOOK_URL).toString() : "");
if (DISPATCH_URL && SENHA) {
  setInterval(() => {
    fetch(DISPATCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${SENHA}` },
      body: "{}",
      signal: AbortSignal.timeout(45000),
    })
      .then((r) => { if (!r.ok) console.warn(`Fila: o sistema respondeu ${r.status}`); })
      .catch((e) => console.warn(`Fila indisponível (${e.message}).`));
  }, 60_000).unref();
}
whatsapp.iniciar().catch((e) => console.error("WhatsApp:", e.message));

async function encerrar() {
  await whatsapp.fechar();
  servidor.close();
  process.exit(0);
}
process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);
