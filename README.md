# Guarita · Motor de cotações

Sistema de cotação de **proteção veicular** da *Guarita Proteção Veicular* (marca criada para o teste).
O vendedor cadastra o cliente e o veículo, compara os planos com o preço da tabela vigente, gera uma
cotação numerada e imutável e envia uma proposta pública pelo WhatsApp. A negociação anda por um funil
até a venda ou a perda. O administrador mantém regionais, bases, serviços, adicionais, planos, tabelas de
preços e usuários.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS) · Vitest

- 🌐 **App publicado:** https://motor-de-cotacoes-ten.vercel.app
- 📘 [Manual de como cotar](docs/MANUAL.md)
- 📐 Regras do cálculo: [docs/playbook.md](docs/playbook.md) · dados: [data/dados.json](data/dados.json)

## Acessos de teste

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@guarita.app` | `Guarita@2026` |
| Vendedor | `vendedor@guarita.app` | `Guarita@2026` |

## Como rodar

Pré-requisitos: Node 20+ e um projeto no [Supabase](https://supabase.com).

```bash
npm install
cp .env.example .env.local    # preencha com os dados do seu projeto Supabase
npm run db:setup              # cria o schema, carrega o dados.json e cria os usuários de teste
npm run dev                   # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm test` | Roda os testes do motor: os 10 casos de conferência + bordas de cada regra |
| `npm run conferir` | Roda os 10 casos **lendo as tabelas do banco**, logado como vendedor (confere seed + RLS + motor) |
| `npm run db:setup` | Cria/atualiza o schema e recarrega a configuração do `dados.json` (não apaga negociações nem cotações) |
| `npm run build` | Build de produção |

### Variáveis de ambiente

| Variável | Onde |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública (publishable/anon) — só lê o que o RLS deixa |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave secreta — **só no servidor** (grava cotações, cria usuários) |
| `DATABASE_URL` | Só para o `db:setup` local; não vai para a Vercel |

Nenhuma chave está no código: o `.env.local` é ignorado pelo Git.

### Deploy (Vercel)

Importe o repositório na Vercel e configure as três primeiras variáveis acima em *Environment Variables*. O `vercel.json` põe as funções em São Paulo (`gru1`), na mesma região do banco.

## Como está organizado

```
src/lib/motor/        motor de cálculo puro (regras R1–R26) + testes
  cotar.ts            a função cotar(dados, entrada) → erro | fora_da_tabela | ok
  cotar.test.ts       os 10 casos de conferência e as bordas de cada regra
src/lib/dados.ts      monta o objeto "Dados" (formato do dados.json) a partir do banco
src/app/(app)/        telas logadas: início, funil, negociação/cotador, histórico, configuração
src/app/p/[token]/    proposta pública (sem login)
src/app/api/fipe/     proxy da API FIPE (parallelum), só para usuários logados
supabase/migrations/  schema, funções e políticas de RLS
scripts/              db-setup (schema + seed + usuários) e conferir-banco
```

## Decisões

**Cálculo**
- O motor é uma **função pura**, separada de banco e tela, com os testes escritos antes das telas. O banco
  guarda a configuração no mesmo formato do `dados.json`, então o mesmo código roda nos testes e em produção.
- **Dinheiro sempre em centavos inteiros.** As duas divisões (participação percentual e cupom) arredondam
  meio centavo pra cima com aritmética inteira (`floor((2n + d) / 2d)`), sem ponto flutuante.
- A cotação é **sempre recalculada no servidor** ao gerar. O navegador só envia as escolhas (plano, adicionais,
  cupom, adesão combinada), nunca valores. O banco nem deixa o usuário inserir cotação: só o servidor, com a
  chave de serviço, depois de recalcular.
- **Retrato imutável (R26):** a cotação guarda a entrada e o resultado completo (serviços como texto,
  adicionais com preço, mensalidade original e final, adesão original e final), além de cópias do cliente,
  do veículo e do vendedor. Um *trigger* no Postgres bloqueia `UPDATE` e `DELETE`. Se a tabela mudar, a
  cotação antiga continua igual e a proposta também.
- **Fora da tabela também grava**, com o motivo (acima do teto com o valor do teto, ano não coberto com o ano
  mínimo, sem faixa, não coberto). O vendedor vê o porquê na hora.
- A data da cotação é a de hoje no fuso de Brasília. A base é a do usuário que está cotando.

**Fluxo de quem vende**
- **Nova negociação → cotar → gerar → enviar**, em duas telas. O cliente e o veículo ficam numa tela só, com
  busca na FIPE em cascata (tipo → marca → modelo → ano), que preenche marca, modelo, ano e valor como a
  tabela espera. Também dá pra digitar à mão, já que a API às vezes limita.
- O cotador **recalcula ao vivo** a cada ajuste: planos lado a lado, adicionais por plano, cupom de
  5/10/15%, adesão combinada por plano. O "Gerar" fica fixo no rodapé.
- O **funil anda sozinho** nos passos óbvios: gerar a primeira cotação leva a negociação para "Cotação", e
  enviar a proposta no WhatsApp leva para "Em negociação". Venda e perda são manuais, e a perda pede o motivo.
  Tudo fica no histórico da negociação.
- Na proposta, o botão "Enviar no WhatsApp" já abre a conversa com o cliente e uma mensagem pronta. Do outro
  lado, o cliente tem um "Quero contratar", que abre o WhatsApp do vendedor.

**Proposta**
- Link público com token aleatório (não com o número sequencial, para não dar pra adivinhar outras propostas).
  Ela é servida por uma função `security definer` que devolve só os campos da proposta: nem o celular nem o
  e-mail do cliente saem no link.
- Tem cara de documento (cabeçalho com a marca, número, validade), funciona no celular, mostra o plano
  escolhido em destaque e dá pra salvar em PDF pelo navegador. Proposta vencida avisa o cliente.

**Segurança**
- Login com Supabase Auth. Um *middleware* manda para o login qualquer rota que não seja `/login` ou `/p/…`.
- **RLS em todas as tabelas:** sem login, nada. O vendedor lê a configuração e só vê as próprias negociações e
  cotações. Só o administrador escreve na configuração e vê tudo. As telas de Configuração também conferem o
  perfil no servidor.
- O proxy da FIPE só atende usuários logados.

**Configuração**
- Tudo o que o playbook pede é editável: regionais (com bloqueio de estado em duas regionais), bases,
  serviços, adicionais (preço e conflitos, que ficam recíprocos), planos (serviços com detalhe e ordem,
  adicionais com preço, por regional, com "copiar de outra regional") e tabelas (vigência, adesão, todas as
  faixas, com validação de sobreposição).
- **Nova versão de tabela:** copia as faixas para uma tabela que começa numa data e encerra a anterior na
  véspera. É o caso real do Sudeste (18/09 → 30/09).
- As listas de veículos (~16 mil modelos) ficam só importadas, como o teste permite. São carregadas só para
  a marca cotada.

## O que ficou de fora / próximos passos

- Edição das listas de veículos pela tela (hoje só por importação).
- Excluir itens da configuração: preferi não permitir, para não quebrar cotações e tabelas que os referenciam.
  Dá pra tirar um plano de uma regional ou um serviço de um plano.
- Desconto por cupom com código (hoje o vendedor escolhe 5, 10 ou 15%, como no playbook).
- Upload de documentos e vistoria, assinatura da proposta, notificações.
- Testes end-to-end das telas (os testes automatizados cobrem o motor e a conferência no banco).

---

Construído com o [Claude Code](https://claude.com/claude-code). Os commits têm o Claude como coautor.
