CREATE TABLE IF NOT EXISTS users_appdb (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO users_appdb (name, email)
SELECT
  'Usuário ' || generate_series,
  md5(random()::text) || '@example.com'
FROM generate_series(1, 10);
