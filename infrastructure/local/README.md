# Local PostgreSQL

This directory contains the local development database definition used by the
Wivah API. It is intentionally separate from production infrastructure.

Start PostgreSQL from the repository root:

```sh
docker compose -f infrastructure/local/docker-compose.yml up -d
```

Stop it while keeping the data volume:

```sh
docker compose -f infrastructure/local/docker-compose.yml stop
```

After the database is running, apply the checked-in Prisma migration from the
API workspace:

```sh
npm run db:migrate --workspace=@wivah/api
```

The local credentials are development-only defaults. Use a separate secret
configuration for staging and production.
