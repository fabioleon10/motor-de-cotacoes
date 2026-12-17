# Manual · Como cotar na Guarita

Do cliente à proposta no WhatsApp em 5 passos.

**App:** https://motor-de-cotacoes-ten.vercel.app

**Acessos de teste**

| Perfil | E-mail | Senha | O que vê |
|---|---|---|---|
| Vendedor | `vendedor@guarita.app` | `Guarita@2026` | Início, funil, cotações (só as suas) |
| Administrador | `admin@guarita.app` | `Guarita@2026` | Tudo do vendedor + Configuração (de todos) |

---

## 1. Entrar

Use o e-mail e a senha. Sem login, nenhuma tela abre (só a proposta enviada ao cliente).

![Login](img/01-login.png)

O **Início** mostra o resumo: negociações abertas, cotações de hoje, em negociação e vendas, além das
últimas movimentações.

![Início](img/02-inicio.png)

## 2. Nova negociação: cliente e veículo

Menu **Negociações → Nova negociação**.

1. **Cliente:** nome, celular com DDD (é para onde vai a proposta) e e-mail (opcional).
2. **Veículo:** escolha o tipo e o **estado onde ele circula**, que define a regional e a tabela.
3. **Buscar na tabela FIPE:** marca → modelo → ano. O sistema preenche marca, modelo, ano e valor do jeito que
   a tabela espera. Se a FIPE estiver fora do ar ou limitar as consultas, digite à mão nos campos de baixo.
4. **Salvar e cotar →**

![Nova negociação](img/03-nova-negociacao.png)

## 3. Cotar e ajustar

Os planos disponíveis para o veículo aparecem **lado a lado**, já com o preço da tabela vigente hoje:
mensalidade, adesão, participação e serviços incluídos. Em cima ficam a categoria, a faixa de FIPE e a tabela usada.

![Cotador](img/04-cotador.png)

Ajuste com o cliente (tudo recalcula na hora):

- **Escolher este plano:** marca o plano que o cliente prefere. Ele aparece destacado na proposta.
- **Adicionais:** cada plano tem os seus. O preço soma na mensalidade daquele plano.
- **Cupom:** 5, 10 ou 15%, só na mensalidade (não mexe na adesão nem na participação).
- **Adesão combinada:** se negociou outra adesão, digite o valor no plano. O valor de tabela continua guardado.

![Cotador ajustado](img/05-cotador-ajustado.png)

> A mensalidade não é editável: é sempre a da tabela + adicionais − cupom.
>
> **Data da cotação:** por padrão é hoje. Dá pra trocar para conferir a tabela que valia em outra data (ex.: caso P08, 25/09/2026, que usa a tabela antiga do Sudeste).

## 4. Gerar a cotação e enviar a proposta

**Gerar cotação e proposta** grava a cotação com um **número**. A partir daí ela é um retrato: não muda mais,
nem se a tabela de preços mudar. Para mudar algo, gere uma nova.

![Cotação gerada](img/06-cotacao-gerada.png)

Na lista **Cotações geradas**:

- **Ver proposta**: abre a página que o cliente vai receber.
- **Copiar link**: para mandar por onde quiser.
- **Enviar no WhatsApp**: abre a conversa com o cliente com a mensagem e o link prontos, e move a negociação
  para *Em negociação*.

### A proposta (o que o cliente vê)

Abre **sem login**, no celular ou no computador. Tem o cliente, o veículo, os planos com a mensalidade e os
serviços (o escolhido em destaque), a adesão, a participação, a validade (7 dias) e o contato do vendedor. O
cliente pode chamar o vendedor no WhatsApp pelo botão **Quero contratar** ou salvar em PDF.

| Computador | Celular |
|---|---|
| ![Proposta](img/10-proposta.png) | ![Proposta no celular](img/11-proposta-celular.png) |

### Veículo fora da tabela

Se o veículo passa do teto, não está na lista ou tem ano não coberto, o sistema **diz o porquê** (por exemplo,
"acima do teto de R$ 150.000,00"). Grave mesmo assim: fica registrado na negociação, com o motivo.

![Fora da tabela](img/07-fora-da-tabela.png)

## 5. Acompanhar no funil

**Negociações → Funil.** Cada negociação está numa etapa: *Novo lead → Cotação → Em negociação → Venda* ou
*Perdida*. O sistema avança sozinho ao gerar a primeira cotação e ao enviar a proposta. Venda e perda você marca
na negociação (a perda pede o motivo). Tudo fica no **Histórico** da negociação.

![Funil](img/08-funil.png)

**Cotações → Histórico e propostas** lista todas as cotações, com a validade, o valor de cada plano e os botões
da proposta.

![Histórico](img/09-historico.png)

No celular o funil rola para o lado:

<img src="img/16-funil-celular.png" width="320" alt="Funil no celular">

---

## Para o administrador: Configuração

Só quem é administrador vê o menu **Configuração** (o banco também bloqueia os demais). O que muda aqui vale para
as **próximas** cotações. As já geradas não mudam.

- **Regionais:** os estados de cada uma (um estado não pode estar em duas).
- **Bases:** as regionais que cada base atende. O vendedor cota pelas regionais da base dele.
- **Serviços** e **Adicionais:** nome, preço padrão e quais adicionais não podem ir juntos.
- **Planos:** o que cada plano inclui **em cada regional** (serviços com detalhe e ordem) e os adicionais com o
  preço. Dá pra copiar a composição de uma regional para outra.
- **Tabelas de preços:** vigência, adesão padrão e todas as faixas (FIPE de/até, mensalidade de cada plano,
  participação fixa ou % da FIPE, adesão própria, rastreador). **Criar nova versão** copia a tabela para um
  reajuste a partir de uma data e encerra a atual na véspera.
- **Usuários:** cria vendedores e administradores, define a base e o WhatsApp (que aparece na proposta), troca
  a senha e desativa o acesso.

![Tabelas](img/12-tabelas.png)

![Faixas de uma tabela](img/13-tabela-faixas.png)

![Planos](img/14-planos.png)

![Usuários](img/15-usuarios.png)
