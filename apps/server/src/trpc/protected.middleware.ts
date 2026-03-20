import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import type { MiddlewareOptions, TRPCMiddleware } from 'nestjs-trpc';

type AuthUser = { id: string };

function isAuthUser(value: unknown): value is AuthUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof (value as { id: unknown }).id === 'string'
  );
}

@Injectable()
export class ProtectedMiddleware implements TRPCMiddleware {
  async use(opts: MiddlewareOptions<object, Record<string, unknown>>) {
    const { ctx, next } = opts;
    const user = (ctx as { user?: unknown }).user;

    if (!isAuthUser(user)) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
    }

    return next({
      ctx: {
        ...ctx,
        user,
      },
    });
  }
}
