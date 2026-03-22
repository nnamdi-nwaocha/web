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
  name: { firstName: '', lastName: '' },
};
