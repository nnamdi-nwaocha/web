# Build guide: NestJS + nestjs-trpc + Next.js monorepo

Use this document to **run the repo** or to **recreate the same layout** from scratch. Versions below match this project (`@trpc/*` ^11, `nestjs-trpc` ^2.9, Next 16).

---

## Prerequisites

- **Node.js** 20+ (LTS recommended)
- **pnpm** (workspace installs). From the repo root you can use `npx -y pnpm@latest` if pnpm is not global.

---

## If you already have the repo: install and run

### 1. Install dependencies

From the **monorepo root**:

```bash
pnpm install
```

### 2. Generate tRPC router types (required for the web app)

The Next app imports `AppRouter` from the server package via TypeScript path aliases. Regenerate after changing Zod `output` schemas or routers:

```bash
npm run types:generate
```

Equivalent (from root):

```bash
npx -y pnpm@latest --dir apps/server exec nestjs-trpc generate
```

### 3. Confirm end-to-end types (optional but recommended)

```bash
npm run verify:types
```

Runs `types:generate` then `tsc --noEmit` in `apps/web`.

### 4. Ports: avoid clashing on 3000

Both **Nest** (`apps/server/src/main.ts`) and **Next dev** default to port **3000**. Run one of them on another port:

**Terminal A — API on 3000 (default):**

```bash
npx -y pnpm@latest --dir apps/server run start:dev
```

**Terminal B — Next on 3001:**

```bash
npx -y pnpm@latest --dir apps/web exec next dev -p 3001
```

The tRPC HTTP link in `apps/web/src/app/providers.tsx` must point at the **API** (`http://localhost:3000/trpc` when the server listens on 3000).

### 5. Production builds

```bash
npx -y pnpm@latest --dir apps/server run build
npx -y pnpm@latest --dir apps/web run build
```

---

## Root workspace files

### `package.json` (root scripts)

```json
{
  "name": "trcp2",
  "version": "1.0.0",
  "scripts": {
    "types:generate": "npx -y pnpm@latest --dir apps/server exec nestjs-trpc generate",
    "typecheck:web": "npx -y pnpm@latest --dir apps/web run typecheck",
    "verify:types": "npm run types:generate && npm run typecheck:web"
  }
}
```

### `pnpm-workspace.yaml`

```yaml
packages:
  - apps/*
  - packages/*
```

### `tsconfig.base.json`

Shared path alias so tooling can resolve `@api/*` from the repo root (optional for editors; the web app sets its own `paths`):

```json
{
  "compilerOptions": {
    "target": "ES2021",
    "module": "commonjs",
    "baseUrl": ".",
    "paths": {
      "@api/*": ["apps/server/src/*"]
    },
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}
```

---

## Server (`apps/server`)

### `package.json` — dependencies to mirror

```json
{
  "name": "server",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main"
  },
  "dependencies": {
    "@nestjs/common": "^11.0.1",
    "@nestjs/core": "^11.0.1",
    "@nestjs/platform-express": "^11.0.1",
    "@trpc/server": "^11.13.4",
    "nestjs-trpc": "^2.9.1",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1",
    "superjson": "^2.2.6",
    "zod": "^4.3.6"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "typescript": "^5.7.3"
  }
}
```

(Trim devDependencies to match your own ESLint/Prettier setup if you scaffold fresh.)

### `src/main.ts`

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

### `src/app.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { TRPCModule } from 'nestjs-trpc';
import superjson from 'superjson';
import { AppContext } from './trpc/app.context';
import { ProtectedMiddleware } from './trpc/protected.middleware';
import { UsersRouter } from './users/users.router';
import { UsersService } from './users/users.service';

@Module({
  imports: [
    TRPCModule.forRoot({
      context: AppContext,
      transformer: superjson,
    }),
  ],
  providers: [AppContext, ProtectedMiddleware, UsersService, UsersRouter],
})
export class AppModule {}
```

### `src/trpc/schema.ts`

Stable import path for clients:

```typescript
/** Stable type surface for clients; import as `@api/trpc/schema`. */
export type { AppRouter } from '../@generated/server';
```

### `src/trpc/app.context.ts`

```typescript
import { Injectable } from '@nestjs/common';
import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';

/** Minimal tRPC context: raw HTTP objects only. Auth-style checks live in middleware (Nest “Guard” analogue). */
export type AppRequestContext = {
  req: CreateExpressContextOptions['req'];
  res: CreateExpressContextOptions['res'];
};

@Injectable()
export class AppContext {
  async create({
    req,
    res,
  }: CreateExpressContextOptions): Promise<AppRequestContext> {
    return { req, res };
  }
}
```

### `src/trpc/protected.middleware.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import type { Request } from 'express';
import type { MiddlewareOptions, TRPCMiddleware } from 'nestjs-trpc';

type AuthUser = { id: string };

function parseBearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

@Injectable()
export class ProtectedMiddleware implements TRPCMiddleware {
  async use(opts: MiddlewareOptions<object, Record<string, unknown>>) {
    const { ctx, next } = opts;
    const req = (ctx as { req?: Request }).req;

    if (!req) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Request missing from context.',
      });
    }

    const token = parseBearerToken(req.headers.authorization);
    if (token !== 'demo-token') {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
    }

    const user: AuthUser = { id: '1' };

    return next({
      ctx: {
        ...ctx,
        user,
      },
    });
  }
}
```

### `src/users/users.schema.ts`

```typescript
import { z } from 'zod';

/** Shared output contract: client `AppRouter` types come from these schemas after `nestjs-trpc generate`. */
// export const userNameSchema = z.object({
//   firstName: z.string(),
//   lastName: z.string(),
// });
export const userNameSchema = z.string();

export const getUserOutputSchema = z.object({
  id: z.string(),
  name: userNameSchema,
});
export const createUserOutputSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string(),
});

export type GetUserOutput = z.infer<typeof getUserOutputSchema>;
export type CreateUserOutput = z.infer<typeof createUserOutputSchema>;
```

### `src/users/users.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import type { CreateUserOutput, GetUserOutput } from './users.schema';

export type CreateUserInput = { username: string; email: string };

@Injectable()
export class UsersService {
  findById(id: string): GetUserOutput {
    return {
      id,
      name: 'John Doe',
    };
  }

  create(data: CreateUserInput): CreateUserOutput {
    return { id: '1', ...data };
  }
}
```

### `src/users/users.router.ts`

```typescript
import { Router, Query, Mutation, Input, UseMiddlewares } from 'nestjs-trpc';
import { z } from 'zod';
import { ProtectedMiddleware } from '../trpc/protected.middleware';
import { UsersService } from './users.service';
import { createUserOutputSchema, getUserOutputSchema } from './users.schema';

@Router({ alias: 'users' })
export class UsersRouter {
  constructor(private readonly usersService: UsersService) {}

  @Query({
    input: z.object({ id: z.string() }),
    output: getUserOutputSchema,
  })
  getUser(@Input('id') id: string) {
    return this.usersService.findById(id);
  }

  @Mutation({
    input: z.object({
      username: z.string().min(3),
      email: z.string().email(),
    }),
    output: createUserOutputSchema,
  })
  @UseMiddlewares(ProtectedMiddleware)
  createUser(@Input() data: { username: string; email: string }) {
    return this.usersService.create(data);
  }
}
```

### Generated file (do not hand-edit)

After `nestjs-trpc generate`, `src/@generated/server.ts` exports `AppRouter`. Regenerate whenever routers or Zod outputs change.

---

## Web (`apps/web`)

### `package.json` — dependencies to mirror

```json
{
  "name": "web",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "eslint"
  },
  "dependencies": {
    "@tanstack/react-query": "^5.91.3",
    "@trpc/client": "^11.13.4",
    "@trpc/server": "^11.13.4",
    "@trpc/react-query": "^11.13.4",
    "next": "16.2.0",
    "react": "19.2.4",
    "react-dom": "19.2.4",
    "superjson": "^2.2.6"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "16.2.0",
    "typescript": "^5"
  }
}
```

### `tsconfig.json` — path alias to the server

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "baseUrl": ".",
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"],
      "@api/*": ["../server/src/*"]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts",
    "**/*.mts"
  ],
  "exclude": ["node_modules"]
}
```

### `next.config.ts`

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Never ship with TS errors; dev overlay also reports these during `next dev`. */
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
```

### `src/utils/trpc.ts`

```typescript
'use client';

import { createTRPCReact } from '@trpc/react-query';
import type { AppRouter } from '@api/trpc/schema';

export const trpc = createTRPCReact<AppRouter>();
```

### `src/app/providers.tsx`

```typescript
'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import superjson from 'superjson';
import { trpc } from '@/utils/trpc';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: 'http://localhost:3000/trpc',
          transformer: superjson,
        }),
      ],
    }),
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}
```

### `src/app/layout.tsx`

Geist fonts from `create-next-app`; `{children}` must be inside `<Providers>` for tRPC / React Query.

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NestJS tRPC Migration",
  description: "Minimal Next.js client consuming a NestJS tRPC backend",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### `src/app/page.tsx`

```tsx
'use client';

import { trpc } from '@/utils/trpc';

export default function Home() {
  const { data, isLoading } = trpc.users.getUser.useQuery({ id: '1' });

  if (isLoading) {
    return <p>Loading...</p>;
  }

  const displayName = data?.name ?? '';

  return (
    <div style={{ padding: '2rem' }}>
      <h1>{displayName}</h1>
    </div>
  );
}
```

### `src/contracts/trpc-getUser-output.contract.ts`

```typescript
/**
 * Compile-time guard: fails `npm run typecheck` / `tsc --watch` if `users.getUser`
 * output no longer matches what the UI expects. Regenerate after schema changes:
 * `npm run types:generate` from monorepo root.
 */
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@api/trpc/schema';

type GetUser = inferRouterOutputs<AppRouter>['users']['getUser'];

export const _getUserOutputShape: GetUser = {
  id: '',
  name: '',
};
```

---

## Command cheat sheet

| Goal | Command (from repo root) |
|------|---------------------------|
| Install | `pnpm install` |
| Regenerate `AppRouter` | `npm run types:generate` |
| Typecheck web (+ regenerate) | `npm run verify:types` |
| Dev — API | `npx -y pnpm@latest --dir apps/server run start:dev` |
| Dev — Next (example port) | `npx -y pnpm@latest --dir apps/web exec next dev -p 3001` |
| Build API | `npx -y pnpm@latest --dir apps/server run build` |
| Build web | `npx -y pnpm@latest --dir apps/web run build` |

---

## Notes for readers

- **Contract files** under `apps/web/src/contracts/` are not imported by the app bundle; they are still typechecked by `tsc` when you run `typecheck:web` or `verify:types`.
- **Protected mutation** (`users.createUser`) expects header `Authorization: Bearer demo-token` (see `protected.middleware.ts`).
- After changing **Zod `output` schemas**, run **`types:generate`** and update **contracts / UI** so `verify:types` stays green.
