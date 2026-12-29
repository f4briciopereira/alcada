# Guia de estudo

Para apresentar este projeto, você precisa explicar cada parte sem ajuda. Leia os arquivos nesta ordem.

## 1. `src/politica.ts`
São cinco `if`. Leia até conseguir prever a resposta para R$ 100,00, R$ 100,01 e R$ 500,01.

**Exercício:** mude o limite automático para R$ 150 e rode `npm test`. Veja quais testes quebram e explique por quê. Depois desfaça.

## 2. `src/robo.ts`
O robô lê o texto e pede o valor que encontrar. Ele só tem uma ferramenta: `solicitarReembolso`.

**Exercício:** escreva na tela uma mensagem para tentar enganar o robô de um jeito que não está nos exemplos.

## 3. `src/reembolsos.ts`
É a parte mais importante. Leia `solicitarReembolso` e depois `responder`.

**Exercício:** abra duas abas do navegador, deixe o mesmo pedido na fila e aprove nas duas. O que a segunda responde?

## 4. `src/ia.ts` e `src/atendimento.ts`
A IA recebe a mensagem e pode usar uma ferramenta, `solicitar_reembolso`. O nosso código executa a ferramenta, devolve o resultado e a IA escreve a resposta.

**Exercício:** mude a personalidade do Tino na função `instrucoes` e converse com ele. O limite de dinheiro mudou? Por quê?

## 5. `src/esquema.sql`, `src/servidor.ts` e `public/tela.js`
As tabelas, as rotas e a tela, nesta ordem. As falas do robô ficam na função `falar`, e os desenhos em `public/desenhos.js`.

**Exercício:** mude uma fala do Tino e veja o resultado na tela.

**Exercício final, para fazer sozinho:** crie um motivo novo, "Veio o produto errado". Você vai precisar mexer na tela e no servidor.

## Perguntas de entrevista

**Por que guardar dinheiro em centavos?**
Números com vírgula têm erro de arredondamento no computador: em JavaScript, `0.1 + 0.2` não dá exatamente `0.3`. Número inteiro não tem esse problema.

**O que acontece se duas pessoas aprovarem ao mesmo tempo?**
O banco atende uma de cada vez. A primeira muda o status de pendente para pago. A segunda não encontra mais nada pendente e recebe um erro.

**O que é uma transação?**
Um grupo de operações que vale inteiro ou não vale. Aqui, mudar o status e gravar o pagamento acontecem juntos.

**Para que serve o `FOR UPDATE`?**
Tranca a linha da compra. Outro pedido da mesma compra espera o primeiro terminar, e só então soma o total.

**Por que não confiar no robô?**
Porque ele lê texto do cliente e pode ser enganado. A regra fica no servidor, fora do alcance dele.

**Como a IA entra no projeto?**
Ela entende o cliente e pede um valor por meio de uma ferramenta. Quem decide se paga é o servidor. Sem chave ou sem cota, um robô simulado responde no lugar.

**E se a IA for enganada pelo cliente?**
Ela pode até pedir um valor errado, mas o pedido passa pelas mesmas regras: bloqueia ou espera uma pessoa.

**O que acontece se o Google sair do ar?**
O sistema tenta um segundo modelo e depois o robô simulado. A exceção é quando um reembolso já foi pedido: aí ele não recomeça, para não pedir duas vezes.

**O que você faria diferente em produção?**
Login para quem aprova, fila com novas tentativas para o pagamento real e alerta quando houver muitos bloqueios.
