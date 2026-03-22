import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import Home from './page';
import { trpc } from '@/utils/trpc';

vi.mock('@/utils/trpc', () => ({
  trpc: {
    users: {
      getUser: {
        useQuery: vi.fn(),
      },
    },
  },
}));

describe('Home page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state while query is pending', () => {
    vi.mocked(trpc.users.getUser.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof trpc.users.getUser.useQuery>);

    render(<Home />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('renders user name when query resolves', () => {
    vi.mocked(trpc.users.getUser.useQuery).mockReturnValue({
      data: {
        id: '1',
        name: { firstName: 'John', lastName: 'Doe' },
      },
      isLoading: false,
    } as ReturnType<typeof trpc.users.getUser.useQuery>);

    render(<Home />);
    expect(screen.getByRole('heading', { name: 'John Doe' })).toBeInTheDocument();
  });
});
