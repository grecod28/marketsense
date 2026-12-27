# syntax=docker/dockerfile:1

# PostgreSQL 18 backing the Prisma client in packages/database.
#
# Credentials are never baked into the image: docker-compose injects
# POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB from the repository .env
# (see .env.example) and only publishes the port on 127.0.0.1.
FROM postgres:18-alpine

LABEL org.opencontainers.image.title="marketsense-postgres" \
  org.opencontainers.image.description="PostgreSQL 18 cluster for the Marketsense Prisma schema" \
  org.opencontainers.image.source="https://github.com/grecod28/marketsense"

# Runs once, only while initialising an empty data directory.
COPY init/00-init.sh /docker-entrypoint-initdb.d/00-init.sh

# PostgreSQL 18 keeps the cluster in /var/lib/postgresql/18/docker, so the
# persistent volume is mounted one level above PGDATA. That is also what
# pg_upgrade --link needs when the major version changes.
VOLUME /var/lib/postgresql

EXPOSE 5432

HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD pg_isready -h 127.0.0.1 -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-postgres}"
