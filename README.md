# Wivah

Wivah is a matrimonial profile and discovery platform. The MVP uses a React web app and a NestJS modular-monolith backend that exposes a REST API.

## Requirements

- Node.js 22 or later
- npm 10 or later

## Install and run

```sh
npm install
npm run dev
```

The web app runs on Vite's local development server. The API runs on port 3000 with the `/api/v1` prefix.

Run one app at a time with `npm run dev:web` or `npm run dev:api`.

## Workspace layout

- `apps/web`: React, TypeScript and Vite frontend.
- `apps/api`: NestJS backend and REST API.
- `packages/shared`: small cross-app TypeScript contracts. Do not put Prisma models here.
- `docs`: product and engineering specifications.
