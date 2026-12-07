# Respirando Movimento — notas para agentes

- Stack: TanStack Start (React 19) + Tailwind 4 + shadcn/ui, Supabase (projeto `rhjdxiireqesqqczukjp`).
- Interface em português do Brasil. Fuso fixo America/Sao_Paulo (-03:00), ver `src/lib/format.ts`.
- Mudanças de banco: crie um novo arquivo em `supabase/migrations/` e aplique no Supabase; depois atualize `src/integrations/supabase/types.ts`.
- Nunca importe `*.server.ts` ou `client.server.ts` no topo de rotas ou `*.functions.ts`; use `await import()` dentro do handler.
- WhatsApp: provedores em `src/server/whatsapp.server.ts`; worker em `src/server/dispatcher.server.ts`; webhook em `src/routes/api/public/whatsapp/webhook.ts`.
- Segredos só em variáveis de ambiente do servidor. Nunca prefixe com `VITE_`.
