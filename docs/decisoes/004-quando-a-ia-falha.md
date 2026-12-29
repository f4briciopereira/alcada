# 004: Quando a IA falha, não recomeçar depois de pedir dinheiro

**Problema.** A IA depende de um serviço externo com cota grátis. Ela pode demorar, ficar sem cota ou cair no meio de uma conversa.

**Decisão.** Se a IA falha antes de pedir um reembolso, o sistema tenta um segundo modelo e depois o robô simulado, avisando na tela. Se ela falha depois de pedir, o sistema para e mostra a decisão que já existe. Depois de uma falha completa, a IA descansa por um minuto.

**Alternativa.** Sempre tentar de novo. É mais simples, mas o segundo modelo não sabe que o primeiro já pediu o reembolso e poderia pedir outra vez.

**Custo.** Em casos raros, o cliente vê a decisão sem uma resposta escrita pela IA.
