import { TRPCError } from '@trpc/server';
import { ProtectedMiddleware } from './protected.middleware';

describe('ProtectedMiddleware', () => {
  const middleware = new ProtectedMiddleware();

  it('throws UNAUTHORIZED when ctx.user is missing', async () => {
    await expect(
      middleware.use({
        ctx: {},
        type: 'mutation',
        path: 'users.createUser',
        input: {},
        getRawInput: async () => ({}),
        meta: undefined,
        signal: undefined,
        next: async () => ({ ok: true, data: null }),
      }),
    ).rejects.toMatchObject<Partial<TRPCError>>({
      code: 'UNAUTHORIZED',
      message: 'Authentication required.',
    });
  });

  it('calls next with refined context when ctx.user exists', async () => {
    const next = jest.fn(async (opts?: { ctx?: Record<string, unknown> }) => ({
      ok: true as const,
      data: opts?.ctx,
    }));

    const result = await middleware.use({
      ctx: { user: { id: '1' } },
      type: 'mutation',
      path: 'users.createUser',
      input: {},
      getRawInput: async () => ({}),
      meta: undefined,
      signal: undefined,
      next,
    });

    expect(next).toHaveBeenCalledWith({
      ctx: { user: { id: '1' } },
    });
    expect(result).toEqual({ ok: true, data: { user: { id: '1' } } });
  });
});
