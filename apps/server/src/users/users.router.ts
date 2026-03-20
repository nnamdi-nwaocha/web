import { Router, Query, Mutation, Input, UseMiddlewares } from 'nestjs-trpc';
import { z } from 'zod';
import { ProtectedMiddleware } from '../trpc/protected.middleware';

@Router({ alias: 'users' })
export class UsersRouter {
  @Query({
    input: z.object({ id: z.string() }),
  })
  getUser(@Input('id') id: string) {
    return { id, name: 'John Doe' };
  }

  @Mutation({
    input: z.object({
      username: z.string().min(3),
      email: z.string().email(),
    }),
  })
  @UseMiddlewares(ProtectedMiddleware)
  createUser(@Input() data: { username: string; email: string }) {
    return { id: '1', ...data };
  }
}
