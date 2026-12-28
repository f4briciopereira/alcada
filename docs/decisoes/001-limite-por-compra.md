# 001: O limite vale por compra

**Problema.** Com limite por pedido, bastaria dividir R$ 400 em quatro pedidos de R$ 100 para nunca precisar de aprovação.

**Decisão.** A regra soma o que a compra já teve de reembolso, incluindo o que está na fila. A linha da compra é trancada com `SELECT ... FOR UPDATE` antes da soma.

**Alternativas.**
- Somar sem trancar: dois pedidos simultâneos leem o mesmo total e os dois passam. O teste dos 20 pedidos simultâneos falha sem a trava em um Postgres real.
- Lock otimista, com número de versão: também resolve, mas exige repetir a operação quando há conflito.

**Custo.** Pedidos da mesma compra esperam na fila. Compras diferentes não se atrapalham. Um pedido na fila também ocupa o limite até ser respondido ou vencer.
