# Web (`apps/web`)

Next.js App Router client for the monorepo. It calls the Nest + tRPC server via `@trpc/client` / `@trpc/react-query`.

## Scripts (this package)

| Script       | What it does        |
| ------------ | ------------------- |
| `pnpm dev`   | Next dev server     |
| `pnpm build` | Production build    |
| `pnpm start` | Serve production    |
| `pnpm typecheck` | `tsc --noEmit`  |
| `pnpm lint`  | ESLint              |

From the **repository root**, after installing deps (`pnpm install` at root if your workspace uses it):

```bash
pnpm --dir apps/web dev
```

## Types and contracts

Output shapes for procedures are asserted in `src/contracts/` (e.g. `trpc-getUser-output.contract.ts`). Regenerate server types and re-check the web app from the **root**:

```bash
npm run verify:types
```

That runs `types:generate` (nestjs-trpc CLI in `apps/server`) then `typecheck:web` (this app’s `tsc --noEmit`).

The tRPC HTTP URL is set in `src/app/providers.tsx` (`httpBatchLink`). The Nest app listens on `PORT` or **3000** by default (`apps/server/src/main.ts`); align the link with wherever the API actually runs when both apps are up.

## Learn More

- [Next.js documentation](https://nextjs.org/docs)
- [tRPC](https://trpc.io/docs)
