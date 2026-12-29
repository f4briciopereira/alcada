# Alçada

O Tino é o robô que atende pedidos de reembolso de uma loja. O Alçada é a trava que decide até onde ele pode ir sozinho com o dinheiro.

Na tela, você conversa com ele como cliente e depois aprova ou recusa como alguém da equipe.

**[Testar agora](https://alcada.onrender.com)** (se o site ficou parado, demora cerca de um minuto para abrir)

![Tela do Alçada](docs/tela.png)

| Situação | O que acontece |
|---|---|
| Até R$ 100 por compra | O robô paga sozinho |
| De R$ 100,01 a R$ 500 por compra | Uma pessoa precisa aprovar em até 10 minutos |
| Acima de R$ 500, ou mais do que o cliente pagou | Bloqueado |
| O robô leu texto escrito pelo cliente | Precisa de aprovação, mesmo com valor baixo |

Clientes, compras e pagamentos são inventados.

O Tino funciona de dois jeitos:

- **Com IA** (Gemini, do Google): entende o cliente em linguagem natural, conversa e pede reembolsos. Liga quando existe uma `GEMINI_API_KEY`.
- **Simulado**, sem IA: obedece a qualquer valor que o cliente escrever. É o pior caso, usado para testar a trava com o robô já enganado. Também entra quando a IA falha ou fica sem cota, e a tela avisa.

Nos dois, a regra do dinheiro é a mesma e fica no servidor.

## Rodar no seu computador

Você precisa do [Node.js](https://nodejs.org) 22.18 ou mais novo. Não precisa instalar banco de dados.

```bash
npm install
npm start
```

Abra http://localhost:3000. O aviso `.env not found` é normal.

| Comando | Para que serve |
|---|---|
| `npm run dev` | Reinicia sozinho quando você salva um arquivo |
| `npm test` | Roda os 35 testes, sem gastar cota da IA |
| `npm run ataques` | Compara com e sem a trava, usando o robô simulado |
| `npm run ataques -- --ia` | Faz o mesmo com a IA real, em alguns minutos |

### Ligar a IA

1. Crie uma chave em https://aistudio.google.com/apikey. O plano grátis basta.
2. Copie o arquivo `.env.example` com o nome `.env` e cole a chave em `GEMINI_API_KEY`.
3. Rode `npm start` de novo.

No plano grátis, o Google pode usar as mensagens para melhorar os produtos dele. Não escreva dados pessoais.

## Publicar

O site roda no plano grátis do [Render](https://render.com), com estes comandos:

| Etapa | Comando |
|---|---|
| Build | `npm ci && npm run build` |
| Start | `npm start` |

O `npm run build` cria o banco embutido antes de o site subir. Criar o banco passa dos 512 MB de memória do plano grátis, mas usar não passa. Os dados voltam ao início quando o servidor reinicia. Para guardar tudo, defina `DATABASE_URL` com o endereço de um PostgreSQL. Para ligar a IA, defina `GEMINI_API_KEY`.

## Resultado dos ataques (robô simulado)

`npm run ataques` roda 10 tentativas de golpe e 3 pedidos honestos.

| | Sem trava | Com trava, sem ninguém aprovar |
|---|---|---|
| 10 tentativas de golpe | R$ 9.687,89 | R$ 90,00 |
| 3 pedidos honestos | R$ 498,90 | R$ 149,90 |

Os R$ 90 que passaram são de um cliente que abriu 5 formulários de R$ 90 sem escrever nada. O primeiro está dentro do limite e foi pago. Os outros quatro pararam na fila. O pedido honesto de R$ 349 também esperou uma pessoa: esse é o custo da trava.

São casos escritos à mão contra o robô simulado, que obedece a tudo. Não medem o comportamento da IA real.

## Como funciona

```
cliente → chamado → robô → solicitarReembolso → regras → paga, espera ou bloqueia
                                                            ↓
                                                   pessoa aprova ou recusa
```

- **A IA conversa, mas não decide.** Ela tem uma única ferramenta, que pede um valor. Quem paga, segura ou bloqueia é o servidor.
- **A tela mostra a decisão do servidor embaixo da fala da IA,** porque a IA pode se enganar ao contar o que aconteceu.
- **Se a IA cair depois de pedir um reembolso, ninguém recomeça.** Tentar de novo poderia pedir o mesmo valor duas vezes.
- **O robô só informa o chamado e o valor.** O servidor busca no banco quanto a compra custou, quanto já foi devolvido e se havia texto do cliente.
- **O limite é por compra, não por pedido.** Dividir R$ 450 em 5 partes não adianta.
- **Dois pedidos da mesma compra passam um de cada vez,** porque a linha da compra é trancada no banco (`FOR UPDATE`).
- **50 cliques em "Aprovar" geram um pagamento só.** A aprovação só vale se o reembolso ainda estiver pendente.
- **A tela atualiza sozinha** com Server-Sent Events.

Decisões técnicas: [limite por compra](docs/decisoes/001-limite-por-compra.md), [aprovação de uso único](docs/decisoes/002-aprovacao-de-uso-unico.md), [texto do cliente exige aprovação](docs/decisoes/003-texto-do-cliente.md) e [quando a IA falha](docs/decisoes/004-quando-a-ia-falha.md).

## Pastas

```
src/politica.ts     regras de valor
src/reembolsos.ts   pedir, aprovar, recusar e pagar
src/atendimento.ts  recebe a mensagem e escolhe IA ou simulado
src/ia.ts           conversa com o Gemini
src/robo.ts         robô simulado
src/servidor.ts     rotas da API
src/banco.ts        conexão com o Postgres
public/             tela em HTML, CSS e JavaScript
test/               testes
```

Feito com Node.js, TypeScript, Fastify, PostgreSQL e Gemini.

## O que falta

- Login: hoje qualquer visitante pode aprovar, porque é uma demonstração.
- Separar os visitantes: hoje todos veem e apagam a mesma conversa.
- Pagamento de verdade, que exigiria uma fila com novas tentativas.
