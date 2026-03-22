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
