import { render, screen } from '@testing-library/react';
import { Bell } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { Toast } from '../../src/components/layout/Toast.jsx';
import { TopBar } from '../../src/components/layout/TopBar.jsx';
import { FilterChip } from '../../src/components/ui/FilterChip.jsx';

describe('layout components', () => {
  it('renders the notification top bar', () => {
    const { container } = render(<TopBar />);

    expect(container.querySelector('header')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders a toast when a message is provided', () => {
    render(<Toast message="Saved successfully" />);

    expect(screen.getByText('Saved successfully')).toBeInTheDocument();
  });

  it('renders no toast content when the message is empty', () => {
    const { container } = render(<Toast message="" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders filter chip label, value, and icon', () => {
    render(<FilterChip icon={Bell} label="Status" value="Open" />);

    expect(screen.getByRole('button')).toHaveTextContent('Status');
    expect(screen.getByRole('button')).toHaveTextContent('Open');
    expect(screen.getByRole('button').querySelector('svg')).toBeInTheDocument();
  });
});
