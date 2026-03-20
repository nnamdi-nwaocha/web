# NestJS + tRPC Migration Starter Summary

This project is a monorepo that demonstrates a minimal, working migration foundation from a traditional backend setup to a type-safe NestJS + tRPC stack with a Next.js client.

## What is in this project

- `apps/server`: NestJS backend exposing tRPC procedures at `/trpc`
- `apps/web`: Next.js App Router frontend consuming backend procedures with typed hooks
- Root workspace config (`pnpm-workspace.yaml`) for multi-app package management
- Shared TypeScript path aliasing so frontend can import backend router types

## What was built

### 1) Monorepo foundation

- Initialized a workspace with:
  - `pnpm-workspace.yaml` (`apps/*`, `packages/*`)
  - `tsconfig.base.json` with strict compiler settings
  - `@api/*` path alias pointing to `apps/server/src/*`

### 2) NestJS + tRPC backend (`apps/server`)

- Scaffolded NestJS app and moved it to `apps/server`
- Installed:
  - `nestjs-trpc`
  - `@trpc/server`
  - `zod`
  - `superjson`
- Removed default Nest boilerplate service/controller files
- Configured `TRPCModule` with:
  - `context: AppContext`
  - `transformer: superjson`
- Added CORS in bootstrap so the frontend can call the API during dev
- Added first router:
  - `users.getUser` query
  - `users.createUser` mutation
- Generated and re-exported `AppRouter` types so frontend can consume them safely

### 3) Next.js client (`apps/web`)

- Scaffolded Next.js app (TypeScript + App Router + `src/` layout)
- Installed:
  - `@trpc/client`
  - `@trpc/next`
  - `@trpc/react-query`
  - `@tanstack/react-query`
  - `superjson`
- Added a tRPC React client utility typed with backend `AppRouter`
- Added app-level providers for React Query + tRPC
- Updated homepage to call `trpc.users.getUser.useQuery({ id: '1' })`
- Rendered `John Doe` from backend response

## Key files

- Root:
  - `pnpm-workspace.yaml`
  - `tsconfig.base.json`
- Backend:
  - `apps/server/src/app.module.ts`
  - `apps/server/src/main.ts`
  - `apps/server/src/trpc/app.context.ts`
  - `apps/server/src/users/users.router.ts`
  - `apps/server/src/trpc/schema.ts`
  - `apps/server/src/trpc/index.ts`
- Frontend:
  - `apps/web/src/utils/trpc.ts`
  - `apps/web/src/app/providers.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/tsconfig.json`

## How to run

From separate terminals:

1. Backend
   - `cd apps/server`
   - `npx -y pnpm@latest run start:dev`

2. Frontend
   - `cd apps/web`
   - `npx -y pnpm@latest run dev`

Then open:

- `http://localhost:3001`

Expected result:

- Page shows `John Doe`

## Verification done

- Backend build passes
- Frontend build passes
- tRPC endpoint responds with expected `users.getUser` payload
- Frontend tRPC client can successfully fetch and render backend data

## Notes

- In this environment, `pnpm` was executed through `npx -y pnpm@latest ...` because global `pnpm` was unavailable.
- Current `nestjs-trpc` setup used generated router types instead of `autoSchemaFile` in module options, while preserving the intended typed backend-to-frontend flow.
