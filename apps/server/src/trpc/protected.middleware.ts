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
