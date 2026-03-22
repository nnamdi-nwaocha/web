# NestJS + tRPC Migration Starter Summary

This project is a monorepo that demonstrates a minimal, working migration foundation from a traditional NestJS REST-style setup to a type-safe NestJS + tRPC stack with a Next.js client.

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
- Installed: `nestjs-trpc`, `@trpc/server`, `zod`, `superjson`
- Removed default Nest boilerplate service/controller files
- Configured `TRPCModule` with `context: AppContext` and `transformer: superjson`
- Added CORS in bootstrap so the frontend can call the API during dev
- **Thin router + Nest service:** `UsersRouter` delegates to `UsersService` (same layering as REST controllers → services)
- **Zod `input` / `output`** in `users.schema.ts`: after `nestjs-trpc generate`, the generated `AppRouter` includes `.output(...)`, so the Next client’s `data` shape matches the API
- **Protected procedures (Guard analogue):** `ProtectedMiddleware` on `users.createUser` reads `Authorization: Bearer demo-token` from **`ctx.req`** and refines context with `user`. `users.getUser` stays public. `AppContext` only passes **`req` / `res`** — no auth parsing in context, so the article stays focused on the pattern

### 3) Next.js client (`apps/web`)

- TypeScript + App Router + `src/`
- `@trpc/client`, `@trpc/react-query`, `@tanstack/react-query`, `superjson`
- tRPC React client typed with `AppRouter` from `@api/trpc/schema`
- App-level providers for React Query + tRPC
- Homepage: `trpc.users.getUser.useQuery({ id: '1' })`, display name from `name.firstName` / `name.lastName`

## Key files

- Root: `pnpm-workspace.yaml`, `tsconfig.base.json`, `package.json` (see scripts below)
- Backend: `apps/server/src/app.module.ts`, `main.ts`, `trpc/app.context.ts`, `trpc/protected.middleware.ts`, `users/users.router.ts`, `users/users.service.ts`, `users/users.schema.ts`, `trpc/schema.ts`, `src/@generated/server.ts`
- Frontend: `apps/web/src/utils/trpc.ts`, `apps/web/src/contracts/trpc-getUser-output.contract.ts`, `apps/web/src/app/providers.tsx`, `apps/web/src/app/page.tsx`, `apps/web/tsconfig.json`

## Root scripts (no global `pnpm` required)

| Script | What it does |
|--------|----------------|
| `npm run types:generate` | Regenerates `AppRouter` after Zod/router changes |
| `npm run typecheck:web` | `tsc --noEmit` on the Next app |
| `npm run verify:types` | Both: regenerate + typecheck (article’s **contract proof**) |

## How to run

1. Backend: `cd apps/server` → `npx -y pnpm@latest run start:dev`
2. Frontend: `cd apps/web` → `npx -y pnpm@latest run dev`

Open `http://localhost:3001` (or another port if 3000 is taken). Expect **John Doe** on the page.

After changing **output** shapes in `users.schema.ts`, run from repo root:

```bash
npm run verify:types
```

Fix `page.tsx` and `src/contracts/trpc-getUser-output.contract.ts` until typecheck passes.

## Proving output type-safety (article demo)

1. Change `getUserOutputSchema` in `users.schema.ts`.
2. `npm run types:generate`
3. Without updating the UI or contract file, run **`npm run typecheck:web`** (or `npm run verify:types`).
4. TypeScript errors until `page.tsx` and `trpc-getUser-output.contract.ts` match the new schema.

## Notes

- `pnpm` can be invoked as `npx -y pnpm@latest ...` if it is not installed globally.
- `nestjs-trpc` v2+ uses `npx nestjs-trpc generate` for `AppRouter` types in `apps/server/src/@generated/server.ts`; `autoSchemaFile` is not part of this workflow.
