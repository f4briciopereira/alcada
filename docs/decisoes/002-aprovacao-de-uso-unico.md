# 002: Cada aprovação vale uma vez

**Problema.** Clique duplo, duas pessoas aprovando juntas ou uma tela antiga não podem gerar dois pagamentos nem pagar outro valor.

**Decisão.** Um único `UPDATE` muda o status apenas se o reembolso ainda estiver pendente, dentro do prazo e com o mesmo valor que estava na tela. Se nenhuma linha mudar, nada é pago. O pagamento é gravado na mesma transação, e a tabela `pagamentos` aceita uma linha por reembolso.

**Alternativa.** Ler o status, conferir no código e depois gravar. Entre a leitura e a gravação, outra aprovação poderia entrar.

**Custo.** Só funciona assim porque o pagamento é simulado e fica no mesmo banco. Com um provedor real, seria preciso gravar a intenção, chamar o provedor com uma chave de idempotência e tentar de novo em caso de falha.
