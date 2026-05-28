import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Bell } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { Sidebar } from '../../src/components/layout/Sidebar.jsx';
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


  it('renders sidebar navigation, logout, and empty saved account picker state', () => {
    const onNavigate = vi.fn();
    const onLogout = vi.fn();

    render(
      <Sidebar
        activePage="Dashboard"
        onNavigate={onNavigate}
        user={{ username: 'alice' }}
        roles={[{ role: 'reader' }, { role: 'reader' }]}
        savedAccounts={[{ sessionKey: 'current', isCurrent: true, user: { username: 'alice' }, roles: [{ role: 'reader' }] }]}
        onLogout={onLogout}
      />,
    );

    expect(screen.getByText('AL')).toBeInTheDocument();
    expect(screen.getByText('reader')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Dashboard/i }));
    expect(onNavigate).toHaveBeenCalledWith('Dashboard');

    fireEvent.click(screen.getByRole('button', { name: /alice/i }));
    expect(screen.getByText('No other saved accounts')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    expect(onLogout).toHaveBeenCalled();
  });

  it('switches saved accounts and reports switch failures', async () => {
    const onSwitchAccount = vi
      .fn()
      .mockRejectedValueOnce(new Error('Session expired'))
      .mockResolvedValueOnce(undefined);

    render(
      <Sidebar
        activePage="Dashboard"
        onNavigate={vi.fn()}
        user={{ username: 'alice' }}
        roles={[{ role: 'admin' }]}
        savedAccounts={[
          { sessionKey: 'current', isCurrent: true, user: { username: 'alice' }, roles: [{ role: 'admin' }] },
          { sessionKey: 'writer', isCurrent: false, user: { username: 'bob' }, roles: [{ role: 'writer' }] },
        ]}
        onSwitchAccount={onSwitchAccount}
        onLogout={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /alice/i }));
    fireEvent.click(screen.getByRole('button', { name: /bob/i }));

    expect(await screen.findByText('Session expired')).toBeInTheDocument();
    expect(onSwitchAccount).toHaveBeenCalledWith('writer');

    fireEvent.click(screen.getByRole('button', { name: /bob/i }));
    await waitFor(() => expect(onSwitchAccount).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('bob')).not.toBeInTheDocument());
  });

  it('uses fallback identity labels when user and roles are missing', () => {
    render(
      <Sidebar
        activePage="Dashboard"
        onNavigate={vi.fn()}
        user={null}
        roles={[]}
        savedAccounts={[]}
        onLogout={vi.fn()}
      />,
    );

    expect(screen.getByText('NA')).toBeInTheDocument();
    expect(screen.getByText('Unknown user')).toBeInTheDocument();
    expect(screen.getByText('No roles')).toBeInTheDocument();
  });
