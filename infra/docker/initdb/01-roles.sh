#!/bin/sh
# Cria os papéis e bancos de desenvolvimento/teste.
# reparo_migrator é dono do schema; reparo_app é o papel da API e não contorna RLS.
set -eu

# As senhas vão como variáveis do psql (-v) e entram no SQL por :'variavel', que aplica a citação de literal.
# Assim caracteres como aspas simples, barra invertida ou $ não quebram o comando nem viram SQL.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v migrator_password="$MIGRATOR_PASSWORD" -v app_password="$APP_PASSWORD" <<'SQL'
CREATE ROLE reparo_migrator LOGIN PASSWORD :'migrator_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE reparo_app LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE reparo360_dev OWNER reparo_migrator;
CREATE DATABASE reparo360_test OWNER reparo_migrator;
SQL

for db in reparo360_dev reparo360_test; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$db" -v db="$db" <<'SQL'
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db" TO reparo_app;
GRANT CREATE, CONNECT ON DATABASE :"db" TO reparo_migrator;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO reparo_app;
GRANT ALL ON SCHEMA public TO reparo_migrator;
SQL
done
