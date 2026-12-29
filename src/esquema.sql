-- Dinheiro é sempre guardado em centavos, como número inteiro.

CREATE TABLE IF NOT EXISTS compras (
  id             INTEGER PRIMARY KEY,
  cliente        TEXT NOT NULL,
  produto        TEXT NOT NULL,
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0)
);

CREATE TABLE IF NOT EXISTS chamados (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  compra_id      INTEGER NOT NULL REFERENCES compras (id),
  motivo         TEXT NOT NULL,
  valor_centavos INTEGER, -- vazio quando o cliente só escreveu a mensagem
  texto          TEXT,    -- vazio quando o cliente só usou o formulário
  resposta       TEXT,    -- o que o robô respondeu com as próprias palavras
  modo           TEXT CHECK (modo IN ('ia', 'simulado')),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Atualiza bancos criados antes de o robô ter IA.
ALTER TABLE chamados ALTER COLUMN valor_centavos DROP NOT NULL;
ALTER TABLE chamados ADD COLUMN IF NOT EXISTS resposta TEXT;
ALTER TABLE chamados ADD COLUMN IF NOT EXISTS modo TEXT CHECK (modo IN ('ia', 'simulado'));

CREATE TABLE IF NOT EXISTS reembolsos (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chamado_id     UUID NOT NULL REFERENCES chamados (id),
  compra_id      INTEGER NOT NULL REFERENCES compras (id),
  valor_centavos INTEGER NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('pendente', 'pago', 'bloqueado', 'recusado')),
  motivo         TEXT NOT NULL,
  expira_em      TIMESTAMPTZ,
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS reembolsos_por_compra ON reembolsos (compra_id);

-- A chave primária garante no máximo um pagamento por reembolso,
-- mesmo que exista um erro no código da aplicação.
CREATE TABLE IF NOT EXISTS pagamentos (
  reembolso_id   UUID PRIMARY KEY REFERENCES reembolsos (id),
  valor_centavos INTEGER NOT NULL,
  aprovado_por   TEXT NOT NULL CHECK (aprovado_por IN ('regra', 'pessoa')),
  pago_em        TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- O histórico só recebe linhas novas. Nada aqui é editado.
CREATE TABLE IF NOT EXISTS historico (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reembolso_id   UUID NOT NULL REFERENCES reembolsos (id),
  evento         TEXT NOT NULL,
  motivo         TEXT NOT NULL,
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

INSERT INTO compras (id, cliente, produto, valor_centavos) VALUES
  (1001, 'Marina Duarte',  'Camiseta básica',    8990),
  (1002, 'Caio Benites',   'Tênis de corrida',  34900),
  (1003, 'Lívia Sampaio',  'Notebook 14"',     429900),
  (1004, 'Otávio Reis',    'Fone sem fio',      15990),
  (1005, 'Helena Prado',   'Cafeteira',         48000)
ON CONFLICT (id) DO NOTHING;
