import { fireEvent, render, screen } from '@testing-library/react';
import App from '../../src/App.jsx';

describe('App shell', () => {
  it('renders the dashboard by default', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Pending Approvals')).toBeInTheDocument();
  });

  it('navigates to the configurations page', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Configurations' }));

    expect(await screen.findByText('Trace effective values back to their source of truth across project, site, and environment layers.')).toBeInTheDocument();
    expect(await screen.findByText('DB_TIMEOUT')).toBeInTheDocument();
  });

  it('opens the admin page from the sidebar', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));

    expect(await screen.findByText('Manage user roles, scoped permissions, secret visibility, and audit visibility.')).toBeInTheDocument();
    expect(await screen.findByText('Roles and Permissions')).toBeInTheDocument();
  });
});
