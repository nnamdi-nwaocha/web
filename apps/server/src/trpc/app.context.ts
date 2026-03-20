import { Injectable } from '@nestjs/common';
import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';

export type AuthUser = { id: string };

export type AppRequestContext = {
  req: CreateExpressContextOptions['req'];
  res: CreateExpressContextOptions['res'];
  user: AuthUser | null;
};

function parseBearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) {
    return null;
  }

  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

@Injectable()
export class AppContext {
  async create({
    req,
    res,
  }: CreateExpressContextOptions): Promise<AppRequestContext> {
    const token = parseBearerToken(req.headers.authorization);
    const user = token === 'demo-token' ? { id: '1' } : null;

    return {
      req,
      res,
      user,
    };
  }
}
