#!/bin/sh
# Runs once, on the first start of an empty data volume (docker-entrypoint-initdb.d).
# Creates two least-privilege roles and two databases (app + throwaway test DB):
#   DB_OWNER_USER  owns the databases and schema; Alembic migrations run as this role.
#   DB_APP_USER    used by the API: SELECT/INSERT/UPDATE/DELETE on tables only. No DDL, no superuser.
# Re-run safely by hand: every statement checks before creating.
set -eu

: "${APP_DB_NAME:=techfamilyhub}"
: "${DB_OWNER_USER:?}" "${DB_OWNER_PASSWORD:?}" "${DB_APP_USER:?}" "${DB_APP_PASSWORD:?}"
TEST_DB_NAME="${APP_DB_NAME}_test"
PSQL="psql -v ON_ERROR_STOP=1 --username ${POSTGRES_USER:-postgres} --no-psqlrc"

# Roles and databases (psql variables are passed as parameters, never pasted into SQL text).
$PSQL --dbname postgres \
  -v owner="$DB_OWNER_USER" -v owner_pw="$DB_OWNER_PASSWORD" \
  -v app="$DB_APP_USER" -v app_pw="$DB_APP_PASSWORD" \
  -v db="$APP_DB_NAME" -v test_db="$TEST_DB_NAME" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION', :'owner', :'owner_pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'owner') \gexec
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT CONNECTION LIMIT 150', :'app', :'app_pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app') \gexec
SELECT format('CREATE DATABASE %I OWNER %I ENCODING %L TEMPLATE template0', :'db', :'owner', 'UTF8')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'db') \gexec
SELECT format('CREATE DATABASE %I OWNER %I ENCODING %L TEMPLATE template0', :'test_db', :'owner', 'UTF8')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'test_db') \gexec
SQL

# Per-database privileges and extensions.
for DB in "$APP_DB_NAME" "$TEST_DB_NAME"; do
  $PSQL --dbname "$DB" -v owner="$DB_OWNER_USER" -v app="$DB_APP_USER" -v db="$DB" <<'SQL'
-- Nobody but our roles may connect or create objects.
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE :"db" TO :"app";
ALTER SCHEMA public OWNER TO :"owner";
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO :"app";

-- Extensions are created by the superuser here, so migrations never need superuser rights.
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;

-- Every table/sequence the owner creates later (migrations) is usable by the app role.
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO :"app";

-- Safety nets for the API role.
ALTER ROLE :"app" IN DATABASE :"db" SET statement_timeout = '15s';
ALTER ROLE :"app" IN DATABASE :"db" SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE :"app" IN DATABASE :"db" SET search_path = public;
ALTER ROLE :"owner" IN DATABASE :"db" SET search_path = public;
SQL
done

echo "Tech Family Hub: roles ${DB_OWNER_USER}/${DB_APP_USER} and databases ${APP_DB_NAME}, ${TEST_DB_NAME} are ready."
