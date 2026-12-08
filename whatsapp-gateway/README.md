# Gateway WhatsApp por QR Code

Serviço sempre ligado (Railway) que mantém o WhatsApp da clínica conectado, como o WhatsApp Web.
A conexão é o `whatsapp.js` do kit do G&P Notify (Baileys 7.0.0-rc14), sem mudanças na lógica.

- O sistema (Cloudflare) envia por `POST /api/enviar` com `Authorization: Bearer <SENHA>`.
- Mensagens recebidas são repassadas para `WEBHOOK_URL` (com novas tentativas).
- O QR aparece no sistema em WhatsApp → Conexão, e também neste painel (usuário qualquer, senha = SENHA).

Railway: Root Directory `whatsapp-gateway`, volume em `/data`, variáveis `SENHA`, `PASTA_SESSAO=/data/whatsapp-sessao`, `NOME_APP`, `WEBHOOK_URL`.
