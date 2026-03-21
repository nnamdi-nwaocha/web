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
- Added first router backed by a Nest service (same layering as REST: thin router, `UsersService` for logic):
  - `users.getUser` query
  - `users.createUser` mutation
- Generated `AppRouter` in `src/@generated/server.ts` and re-exported it from `trpc/schema.ts` (single stable import path for `@api/trpc/schema`)
- Added authorization middleware for protected procedures:
  - `users.getUser` stays public
  - `users.createUser` uses `ProtectedMiddleware`
  - unauthorized requests return `UNAUTHORIZED`

### The Bridge to Production: Protected Procedures

This is the key migration bridge for NestJS teams. In REST, this role is usually handled by Guards. In tRPC with Nest integration, you can model the same concern with middleware at the procedure level.

- `AppContext` now returns a nullable `user` (`AuthUser | null`) based on request auth data.
- `ProtectedMiddleware` checks that `ctx.user` exists and throws `TRPCError({ code: 'UNAUTHORIZED' })` if missing.
- The middleware is applied only to `users.createUser`, so the project demonstrates both public and protected routes side by side.
- This pattern establishes context refinement as the app scales: public procedures handle nullable auth context, while protected procedures can rely on authenticated context.

### 3) Next.js client (`apps/web`)

- Scaffolded Next.js app (TypeScript + App Router + `src/` layout)
- Installed:
  - `@trpc/client`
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
  - `apps/server/src/trpc/protected.middleware.ts`
  - `apps/server/src/trpc/protected.middleware.spec.ts`
  - `apps/server/src/users/users.router.ts`
  - `apps/server/src/users/users.service.ts`
  - `apps/server/src/trpc/schema.ts` (re-exports `AppRouter` from `@generated/server`)
  - `apps/server/src/@generated/server.ts` (CLI output; do not edit by hand)
  - `apps/server/test/app.e2e-spec.ts`
- Frontend:
  - `apps/web/src/utils/trpc.ts`
  - `apps/web/src/app/providers.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/app/page.test.tsx`
  - `apps/web/tsconfig.json`
  - `apps/web/vitest.config.ts`
  - `apps/web/vitest.setup.ts`
- Quality gate scripts:
  - `package.json` (`types:generate`, `build:server`, `build:web`, `verify:contracts`)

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

## Testing and Quality Gates

### Backend tests

- Unit tests (`apps/server/src/trpc/protected.middleware.spec.ts`) validate:
  - missing `ctx.user` throws `UNAUTHORIZED`
  - valid `ctx.user` passes through `next()` with refined context
- E2E tests (`apps/server/test/app.e2e-spec.ts`) validate:
  - `users.getUser` works as a public query
  - `users.createUser` returns `401 UNAUTHORIZED` without token
  - `users.createUser` succeeds with `Authorization: Bearer demo-token`

### Frontend smoke tests

- Vitest + Testing Library setup validates homepage behavior:
  - loading state renders while query is pending
  - resolved state renders `John Doe`

### Contract/build gate

- Root verification command:
  - `npm run verify:contracts`
- This runs:
  1. `types:generate` (`nestjs-trpc` CLI generation)
  2. `build:server`
  3. `build:web`
- This provides a single CI-friendly check that schema generation and both builds remain in sync.

## Notes

- In this environment, `pnpm` was executed through `npx -y pnpm@latest ...` because global `pnpm` was unavailable.
- `nestjs-trpc` v2+ uses CLI-based generation (`npx nestjs-trpc generate`) to produce `AppRouter` types (here in `apps/server/src/@generated/server.ts`), then re-exports them for frontend type safety.
- `autoSchemaFile` is not part of the main `nestjs-trpc` v2+ workflow; CLI generation is the intended best-practice path, especially for larger monorepos.

