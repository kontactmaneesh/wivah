# Wivah

Wivah is a matrimonial profile and discovery platform. The MVP uses a React web app and a NestJS modular-monolith backend that exposes a REST API.

## Requirements

- Node.js 22 or later
- npm 10 or later
- Docker Desktop on macOS/Windows, or Docker Engine with the Compose plugin on Linux

## Install and run

From the repository root, install dependencies and start both the web app and
API together:

```sh
npm install
npm run dev
```

The local addresses and ports are:

| Service | Address | Port |
|---|---|---:|
| Member dashboard (web UI) | <http://127.0.0.1:5173> | `5173` |
| NestJS API | <http://127.0.0.1:3000/api/v1> | `3000` |
| API health check | <http://127.0.0.1:3000/api/v1/health> | `3000` |
| PostgreSQL (local Docker container) | `127.0.0.1` | `5432` |

To start only one service, run its command from the repository root:

- Web UI only: `npm run dev:web`
- API only: `npm run dev:api`

Open the dashboard at <http://127.0.0.1:5173>. Open the API health check at
<http://127.0.0.1:3000/api/v1/health>; a healthy response looks like
`{"data":{"status":"ok"},"meta":{}}`.

If the API reports `EADDRINUSE` on port `3000`, another API process is already
using that port. Leave that process running and use the health check URL above,
or stop the existing process before starting a new one.

## Local PostgreSQL and Prisma

The API uses PostgreSQL through Prisma. On macOS, install Docker Desktop and
open it before using the database. Wait until Docker Desktop has finished
starting. On Linux, make sure the Docker Engine service is running.

From the repository root, confirm Docker and Compose are available:

```sh
docker --version
docker compose version
```

If `docker` is not found, reopen the terminal after installing Docker. If the
command reports that it cannot connect to the Docker socket, start Docker
Desktop (or the Docker Engine service) and wait for it to finish starting.

If `apps/api/.env` does not exist yet, create it from the example:

```sh
cp apps/api/.env.example apps/api/.env
```

Keep `DATABASE_URL` pointed at the local development database. The database
definition is in `infrastructure/local/docker-compose.yml`. Start PostgreSQL
and check that it is running:

```sh
docker compose -f infrastructure/local/docker-compose.yml up -d
docker compose -f infrastructure/local/docker-compose.yml ps
```

Generate Prisma Client and apply the checked-in database migration:

```sh
npm run db:generate --workspace=@wivah/api
npm run db:migrate --workspace=@wivah/api
```

To stop PostgreSQL while keeping its data volume:

```sh
docker compose -f infrastructure/local/docker-compose.yml stop
```

Start it again later with the `up -d` command above. Do not commit `.env` files
or real credentials.

## Workspace layout

- `apps/web`: React, TypeScript and Vite frontend.
- `apps/api`: NestJS backend and REST API.
- `packages/shared`: small cross-app TypeScript contracts. Do not put Prisma models here.
- `docs`: product and engineering specifications.
