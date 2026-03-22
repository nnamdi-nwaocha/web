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
