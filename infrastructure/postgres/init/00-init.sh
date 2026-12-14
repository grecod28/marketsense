#!/bin/sh
# Executed once by the postgres entrypoint, on a fresh data directory only.
set -eu

# Extensions reachable from Prisma through @db.Citext / @@index(..., ops: raw)
# or a later migration. Creating them at init time avoids needing a superuser
# connection from the application.
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SQL

# Prisma stores DateTime as timestamp(3) and relies on server-side defaults for
# now(); pin the cluster to UTC so those values do not follow the host clock.
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 \
  --command "ALTER DATABASE \"$POSTGRES_DB\" SET timezone TO 'UTC';"
