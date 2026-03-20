import { Injectable } from '@nestjs/common';
import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';

@Injectable()
export class AppContext {
  async create({
    req,
    res,
  }: CreateExpressContextOptions): Promise<Record<string, unknown>> {
    return {
      req,
      res,
      user: { id: '1' },
    };
  }
}
