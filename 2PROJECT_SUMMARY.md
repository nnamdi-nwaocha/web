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
- **Zod `output` on procedures** (`users.schema.ts`): after `nestjs-trpc generate`, the generated router includes `.output(...)`, so the Next client’s `data` shape matches the API (e.g. `name` is `{ firstName, lastName }`, not a plain string). Change the schema, regenerate, and `next build` should fail if the UI still assumes the old shape.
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
- Renders display name from structured `name.firstName` / `name.lastName` (matches `getUserOutputSchema`)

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
  - `apps/server/src/users/users.schema.ts` (Zod input/output contracts shared with codegen)
  - `apps/server/src/trpc/schema.ts` (re-exports `AppRouter` from `@generated/server`)
  - `apps/server/src/@generated/server.ts` (CLI output; do not edit by hand)
  - `apps/server/test/app.e2e-spec.ts`
- Frontend:
  - `apps/web/src/utils/trpc.ts`
  - `apps/web/src/contracts/trpc-getUser-output.contract.ts` (compile-time shape check for `getUser`)
  - `apps/web/src/app/providers.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/app/page.test.tsx`
  - `apps/web/tsconfig.json`
  - `apps/web/vitest.config.ts`
  - `apps/web/vitest.setup.ts`
- Quality gate scripts (monorepo **root** — works without global `pnpm`):
  - `npm run types:generate` — refresh `AppRouter` after backend Zod/router changes
  - `npm run typecheck:web` — fast `tsc --noEmit` on the Next app (catches client/type drift immediately)
  - `npm run typecheck:web:watch` — same, in watch mode (pair with `next dev` in another terminal)
  - `npm run dev:web:strict` — **single terminal**: `next dev` + `tsc --watch` together (types break as you code)
  - `npm run verify:types` — `types:generate` + `typecheck:web` (quick contract check)
  - `npm run verify:all` — `verify:types` + server build + `next build`
  - `npm run verify:contracts` — generate + server build + `next build` (full CI-style)

## How to run

### Day-to-day (recommended: types fail fast while you code)

From monorepo **root**:

- **One terminal — backend:** `cd apps/server` then `npx -y pnpm@latest run start:dev`
- **One terminal — frontend with live typecheck:** `npm run dev:web:strict`  
  (or run `npm run typecheck:web:watch` alongside plain `cd apps/web && npx -y pnpm@latest run dev`)

### Minimal (no watch typecheck)

1. Backend: `cd apps/server` → `npx -y pnpm@latest run start:dev`
2. Frontend: `cd apps/web` → `npx -y pnpm@latest run dev`

Then open:

- `http://localhost:3001` (or `3000` if nothing else is using it)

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

- **`npm run verify:types`** — regenerate + `tsc --noEmit` on the web app (fast; catches `AppRouter` vs UI drift without a full Next production build).
- **`npm run verify:contracts`** — regenerate + Nest build + `next build` (full CI-style).
- **`npm run verify:all`** — `verify:types` + server build + `next build` (types first, then full builds).

### Proving output type-safety (article demo)

1. Change `getUserOutputSchema` in `users.schema.ts` (e.g. rename or restructure `name`).
2. From repo **root:** `npm run types:generate`
3. Without fixing the UI or `src/contracts/trpc-getUser-output.contract.ts`, run **`npm run typecheck:web`** or **`npm run build:web`**.
4. Expect TypeScript errors until `page.tsx` and the contract file match the new Zod output.

## Notes

- In this environment, `pnpm` was executed through `npx -y pnpm@latest ...` because global `pnpm` was unavailable.
- `nestjs-trpc` v2+ uses CLI-based generation (`npx nestjs-trpc generate`) to produce `AppRouter` types (here in `apps/server/src/@generated/server.ts`), then re-exports them for frontend type safety.
- `autoSchemaFile` is not part of the main `nestjs-trpc` v2+ workflow; CLI generation is the intended best-practice path, especially for larger monorepos.

