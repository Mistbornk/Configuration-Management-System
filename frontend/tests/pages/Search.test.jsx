import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Search } from '../../src/pages/Search.jsx';
import { fetchChangeRequests } from '../../src/api/changeRequests.js';

vi.mock('../../src/api/changeRequests.js', () => ({
  fetchChangeRequests: vi.fn(() => Promise.resolve([])),
}));

describe('Search page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchChangeRequests.mockResolvedValue([]);
  });

  it('opens template results in the editable template detail modal without leaving Search', async () => {
    render(
      <Search
        projects={[]}
        templates={[
          {
            id: 'template-1',
            name: 'payment.yaml',
            format: 'yaml',
            rawContent: 'payment:\n  retries: 3',
            parsedContent: { payment: { retries: 3 } },
            status: 'active',
            templateType: { id: 'type-payment', name: 'Payment', code: 'payment' },
            keysCount: 1,
            keys: [{ key: 'payment.retries', defaultValue: 3 }],
            updatedAt: '2026-05-26T08:00:00Z',
          },
        ]}
        templateTypes={[{ id: 'type-payment', name: 'Payment', code: 'payment' }]}
        token="token-1"
        onUpdateTemplate={vi.fn()}
        onDeleteTemplate={vi.fn()}
      />,
    );

    expect(await screen.findByText('payment.yaml')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Template' }));

    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Template' })).toBeEnabled();
    expect(screen.getByText('Raw fragment')).toBeInTheDocument();
  });
});
