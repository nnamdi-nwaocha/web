'use client';

import { trpc } from '@/utils/trpc';

export default function Home() {
  const { data, isLoading } = trpc.users.getUser.useQuery({ id: '1' });

  if (isLoading) {
    return <p>Loading...</p>;
  }

  const displayName = data
    ? `${data.name.firstName} ${data.name.lastName}`
    : '';

  return (
    <div style={{ padding: '2rem' }}>
      <h1>{displayName}</h1>
    </div>
  );
}
