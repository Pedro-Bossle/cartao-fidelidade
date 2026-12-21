# Cartão Fidelidade Digital

SaaS multi-loja de cartão fidelidade para Apple Wallet e Google Wallet, da Dev Bossle.

## Rodar

Precisa de Node.js 20.9 ou mais novo. Nenhuma credencial é necessária.

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Sem Supabase configurado, o projeto cria um Postgres embutido em
`.data/` com três lojas fictícias.

| Conta | E-mail | Senha |
| --- | --- | --- |
| Café Vindima | cafe@demo.com | demo1234 |
| Barbearia Dom Tesoura | barbearia@demo.com | demo1234 |
| Pet Shop Focinho Gelado | petshop@demo.com | demo1234 |
| Super admin | admin@demo.com | demo1234 |

Para abrir no celular, use a mesma rede Wi-Fi e o IP do computador: `http://192.168.x.x:3000`.

| Comando | O que faz |
| --- | --- |
| `npm run demo:reset` | Volta a demo ao início (pare o servidor antes) |
| `npm test` | Testes das regras de pontos e do isolamento entre lojas |
| `npm run typecheck` e `npm run lint` | Conferem tipos e estilo |
| `npm run build` e `npm start` | Versão de produção |

Não rode dois servidores ao mesmo tempo na mesma pasta: o banco local aceita um processo por vez.

## Estrutura

```
supabase/migrations/     schema, funções de pontos e RLS (iguais no Supabase e no Sandbox)
src/app/
  page.tsx               apresentação
  c/[slug]/              página da loja, aberta pelo QR do balcão
  card/[publicToken]/    cartão web, atualiza sozinho
  admin/                 login e painel do lojista
  api/cards/             cadastro e consulta do cartão
  api/admin/             ler QR, pontuar e resgatar
src/components/          cartão, carimbos, QR code
src/lib/
  env.ts                 variáveis de ambiente e WALLET_MODE
  db/                    acesso a dados: supabase.ts e local.ts, mesma interface
  auth/                  sessão (Supabase Auth ou login de demonstração)
  cards/                 códigos, progresso, WhatsApp
tests/
```

## Decisões

- **Regras de pontos no banco.** `earn_points` e `redeem_reward` travam o cartão, validam e
  gravam em uma transação. Dois toques seguidos não contam em dobro.
- **Isolamento por RLS.** O painel consulta o banco como o usuário logado. Uma consulta sem
  filtro de loja ainda devolve só a loja dele. O Sandbox aplica as mesmas políticas.
- **Código do cartão.** 12 caracteres aleatórios, sem letras que se confundem (I, L, O, U),
  para poder ser digitado no caixa: `9WQ2-KLM8-ZR4T`.

## Etapas

1. **Base**: schema, RLS, Sandbox, login, cadastro do cliente, cartão web. Pronta.
2. Painel do lojista: leitor de QR, clientes, histórico, QR do balcão, configurações.
3. Simulador de iPhone e Android, com o roteiro de demo.
4. Apple Wallet: `.pkpass`, web service e push.
5. Google Wallet: classe, objeto, link de salvar e notificações.
6. Super admin, guias de credenciais e deploy na Vercel.
