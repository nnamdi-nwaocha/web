'use client';

import { createTRPCReact } from '@trpc/react-query';
import type { AppRouter } from '@api/trpc/schema';

export const trpc = createTRPCReact<AppRouter>();
