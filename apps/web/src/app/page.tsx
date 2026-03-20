'use client';

import { trpc } from '@/utils/trpc';

export default function Home() {
  const { data, isLoading } = trpc.users.getUser.useQuery({ id: '1' });

  if (isLoading) {
    return <p>Loading...</p>;
  }

  return (
    <div style={{ padding: '2rem' }}>
      <h1>{data?.name}</h1>
    </div>
  );
}
