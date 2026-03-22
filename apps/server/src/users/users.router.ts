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
