# REST to tRPC Migration in NestJS Monorepos

## Introduction

[YOUR SECTION — here are the ideas to hit:]
- The specific pain point: you're working in a NestJS + Next.js monorepo, you change a response shape on the backend, and nothing tells you the frontend broke until runtime
- tRPC doesn't replace NestJS — it replaces the HTTP contract layer (the part where REST loses type information)
- What we're building: a monorepo with a NestJS tRPC backend and a Next.js frontend that shares types end-to-end
- Brief mention of `nestjs-trpc` as the library that bridges NestJS's DI system with tRPC's router model

---

## What We're Making

Our application will have:

- A **NestJS backend** exposing tRPC procedures at `/trpc` instead of REST endpoints
- A **Next.js frontend** consuming those procedures with fully typed hooks — no manual type definitions, no casting
- A **shared type contract** that breaks at compile time if the backend and frontend fall out of sync

Here's the project structure:

```
trpc-migration/
├── apps/
│   ├── server/                         # NestJS backend
│   │   └── src/
│   │       ├── app.module.ts
│   │       ├── main.ts
│   │       ├── trpc/
│   │       │   ├── app.context.ts
│   │       │   ├── protected.middleware.ts
│   │       │   └── schema.ts           # Stable AppRouter re-export
│   │       ├── users/
│   │       │   ├── users.router.ts
│   │       │   ├── users.service.ts
│   │       │   └── users.schema.ts
│   │       └── @generated/
│   │           └── server.ts           # CLI output — do not hand-edit
│   └── web/                            # Next.js frontend
│       └── src/
│           ├── app/
│           │   ├── page.tsx
│           │   ├── layout.tsx
│           │   └── providers.tsx
│           ├── contracts/
│           │   └── trpc-getUser-output.contract.ts
│           └── utils/
│               └── trpc.ts
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── package.json
```

---

## The Problem With REST in a Full-Stack TypeScript Monorepo

[YOUR SECTION — here are the ideas to hit:]
- In a REST setup, the type safety stops at the controller. Once data leaves as JSON, the frontend is on its own
- Show the contrast: a REST controller returning a user object, and a frontend fetch call that has to manually assert the type
- The real danger isn't typos — it's silent drift. A backend developer renames `name` to `displayName`, the build passes, and users see `undefined` in production
- This is the problem tRPC solves at the type level, not at runtime

Here's what the "before" looks like:

**`apps/server/src/users/users.controller.ts` (REST version)**
```typescript
import { Controller, Get, Param } from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  getUser(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
```

**`apps/web/src/app/page.tsx` (REST version)**
```typescript
// The frontend has to manually define what it expects back
type User = {
  id: string;
  name: string; // If the backend renames this, TypeScript won't know
};

async function getUser(id: string): Promise<User> {
  const res = await fetch(`http://localhost:3000/users/${id}`);
  return res.json() as Promise<User>; // Type assertion — no real guarantee
}
```

This is where the drift lives. The `User` type on the frontend is a copy, not a contract. Change the backend, and nothing breaks at build time.

---

## Monorepo Foundation

First, initialize the workspace. At the root:

```yaml
# pnpm-workspace.yaml
packages:
  - apps/*
  - packages/*
```

```json
// tsconfig.base.json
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

The `@api/*` path alias is what allows the frontend to import types directly from the backend source — `@api/trpc/schema` — without publishing a package. Both apps extend this base config.

```json
// package.json (root scripts)
{
  "scripts": {
    "types:generate": "npx -y pnpm@latest --dir apps/server exec nestjs-trpc generate",
    "typecheck:web": "npx -y pnpm@latest --dir apps/web run typecheck",
    "verify:types": "npm run types:generate && npm run typecheck:web"
  }
}
```

We'll come back to these scripts in the type safety section. For now, just know that `verify:types` is the main quality gate for the whole migration.

---

## Backend Setup

### Install dependencies

```bash
cd apps/server
pnpm add nestjs-trpc @trpc/server zod superjson
```

### `main.ts`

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

### `app.module.ts`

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

`TRPCModule.forRoot` wires tRPC into NestJS. The two options we're setting are `context` — the class responsible for building the per-request context object — and `transformer`, which handles serialization. `superjson` extends JSON to support dates, maps, sets, and undefined values correctly across the wire.

### `app.context.ts`

[YOUR SECTION — here are the ideas to hit:]
- In REST NestJS, the request object is available automatically via `@Req()` decorators or Guards — you don't have to think about it
- In tRPC, context is the mechanism that carries per-request data — the raw request, the current user, anything a procedure might need
- `AppContext` here is intentionally minimal: it just passes `req` and `res` through. Auth decisions happen in middleware, not here
- The important mental model: context is not where you guard routes, it's where you make data available to procedures that will do that guarding

```typescript
// src/trpc/app.context.ts
import { Injectable } from '@nestjs/common';
import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';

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

---

## Defining the Router

### `users.schema.ts`

```typescript
import { z } from 'zod';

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

These schemas serve two purposes: runtime validation via Zod, and type generation via the `nestjs-trpc` CLI. The output schemas are what the frontend's `AppRouter` types will be derived from after we run `types:generate`.

### `users.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import type { CreateUserOutput, GetUserOutput } from './users.schema';

export type CreateUserInput = { username: string; email: string };

@Injectable()
export class UsersService {
  findById(id: string): GetUserOutput {
    return { id, name: 'John Doe' };
  }

  create(data: CreateUserInput): CreateUserOutput {
    return { id: '1', ...data };
  }
}
```

Notice that the service is completely unchanged from the REST version. The business logic layer doesn't care whether it's being called by a REST controller or a tRPC router — this is intentional, and it's one of the reasons `nestjs-trpc` fits NestJS well. You keep the same layered architecture.

### `users.router.ts`

[YOUR SECTION — here are the ideas to hit:]
- This is the actual migration moment — compare `@Get(':id')` to `@Query(...)` and `@Post()` to `@Mutation(...)`
- The decorator API looks similar to NestJS REST decorators on purpose, but the key difference is the `input` and `output` Zod schemas attached directly to each procedure
- `@Input('id')` vs `@Param('id')` — same idea, different decorator
- The `output` schema is what feeds the CLI generator — without it, the frontend types won't reflect the actual response shape
- `@UseMiddlewares(ProtectedMiddleware)` on `createUser` — point out that this is a per-procedure guard, and we'll dig into how it works in the next section

```typescript
// src/users/users.router.ts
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

---

## Protected Procedures: Where Guards Go

In REST NestJS, protecting a route looks like this:

```typescript
// REST version — Guard applied at controller level
@UseGuards(AuthGuard)
@Post()
createUser(@Body() dto: CreateUserDto) {
  return this.usersService.create(dto);
}
```

In tRPC with `nestjs-trpc`, the equivalent is middleware applied at the procedure level via `@UseMiddlewares`. The mental model is the same — intercept the request before it reaches the handler, check something, either pass it through or throw — but the implementation uses tRPC's context system instead of NestJS's Guard interface.

### `protected.middleware.ts`

[YOUR SECTION — here are the ideas to hit:]
- Walk through what `MiddlewareOptions` gives you: `ctx` (the context from `AppContext`), and `next` (the function to call if the check passes)
- The `parseBearerToken` helper is just extracting the token from the `Authorization` header — in a real app this is where you'd verify a JWT
- The key tRPC pattern: if the check fails, throw `TRPCError` with the appropriate code. If it passes, call `next()` and optionally enrich the context — here we're adding `user` to `ctx`
- This context enrichment is the tRPC equivalent of attaching a user to `req.user` in a NestJS Guard, and it flows through to the procedure handler

```typescript
// src/trpc/protected.middleware.ts
import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import type { Request } from 'express';
import type { MiddlewareOptions, TRPCMiddleware } from 'nestjs-trpc';

type AuthUser = { id: string };

function parseBearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) return null;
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
    return next({ ctx: { ...ctx, user } });
  }
}
```

---

## Generating the AppRouter

After defining routers and output schemas, run the CLI generator from the monorepo root:

```bash
npm run types:generate
```

This produces `apps/server/src/@generated/server.ts` — a file that contains the `AppRouter` type derived from your routers and Zod schemas. Do not hand-edit this file. It gets overwritten on every generation.

The stable import path for clients is `src/trpc/schema.ts`:

```typescript
// src/trpc/schema.ts
export type { AppRouter } from '../@generated/server';
```

This re-export matters because it gives the frontend a single, stable path to import from (`@api/trpc/schema`) that doesn't change even if the generated file location ever does. Re-run `types:generate` any time you change a Zod `output` schema or add a new router.

---

## Frontend Setup

### Install dependencies

```bash
cd apps/web
pnpm add @trpc/client @trpc/server @trpc/react-query @tanstack/react-query superjson
```

### `tsconfig.json`

The key addition to your existing Next `tsconfig.json` is the `@api/*` path alias pointing back at the server source, alongside extending the base config. Don't replace your full `tsconfig.json` with this — merge these into what `create-next-app` already generated:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@api/*": ["../server/src/*"]
    }
  }
}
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

### `src/app/page.tsx`

Compare this to the REST version from earlier. There's no manual type definition, no `as Promise<User>` assertion, and no risk of the type drifting from the backend:

```tsx
'use client';

import { trpc } from '@/utils/trpc';

export default function Home() {
  const { data, isLoading } = trpc.users.getUser.useQuery({ id: '1' });

  if (isLoading) return <p>Loading...</p>;

  return (
    <div style={{ padding: '2rem' }}>
      <h1>{data?.name ?? ''}</h1>
    </div>
  );
}
```

`data` here is fully typed by `AppRouter`. If `name` doesn't exist on the output schema, TypeScript will tell you before the browser does.

---

## Proving End-to-End Type Safety

This is where the migration pays off. The contract file asserts the expected shape of a procedure's output at compile time:

```typescript
// src/contracts/trpc-getUser-output.contract.ts
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@api/trpc/schema';

type GetUser = inferRouterOutputs<AppRouter>['users']['getUser'];

export const _getUserOutputShape: GetUser = {
  id: '',
  name: '',
};
```

This file is not imported anywhere in the app bundle. It exists purely to be typechecked. If the shape of `users.getUser` changes, this file fails `tsc`.

### The schema change demo

Here's the concrete proof. In `users.schema.ts`, change `userNameSchema` from a plain string to a structured object:

```typescript
// Before
export const userNameSchema = z.string();

// After
export const userNameSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
});
```

Then from the monorepo root, regenerate and typecheck:

```bash
npm run types:generate
npm run typecheck:web
```

Without touching `page.tsx` or the contract file, `tsc` will error. `data?.name` is no longer a string — it's `{ firstName: string; lastName: string }`. The contract file also fails because `name: ''` no longer satisfies the new shape.

`verify:types` composes both steps:

```bash
npm run verify:types
```

Run this after any backend schema change. Run it in CI before merging. The type errors you see are the schema drift that would have been a silent runtime bug in the REST version.

---

## What's Next

[YOUR SECTION — here are the ideas to hit:]
- Adding more routers follows the exact same pattern — new service, new router, register in `app.module.ts`, regenerate
- For full CI validation beyond just types, you can chain `types:generate` + both build commands into a single script — `verify:types` is the minimum; adding `nest build` and `next build` gives you a complete pre-merge gate
- The `ProtectedMiddleware` pattern scales: as your auth gets more complex, you build on the same context enrichment model rather than rethinking the approach
- tRPC data channels (subscriptions) are the natural next step once queries and mutations are solid
- The Zod schemas in `users.schema.ts` can be moved to a shared `packages/` directory if other apps in the monorepo need them — the workspace is already set up for this