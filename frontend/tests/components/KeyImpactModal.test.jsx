import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { KeyImpactModal } from '../../src/components/KeyImpactModal.jsx';

const templates = [
  {
    id: 'tpl-db',
    name: 'db-base.yaml',
    usedBy: 2,
    keys: [
      {
        key: 'db.timeout',
        defaultValue: '30s',
        overridable: true,
      },
    ],
  },
];

const projects = [
  {
    name: 'Core API',
    owner: 'platform',
    templates: ['db-base.yaml'],
    overrides: [],
    scopes: [{ siteName: 'US', environmentName: 'Production', sections: [{ templateId: 'tpl-db', overrides: [{ configKey: 'db.timeout', value: '30s', isDeleted: false }] }] }],
    sites: ['US'],
    environments: ['Production'],
  },
  {
    name: 'Admin UI',
    owner: 'frontend',
    templates: ['db-base.yaml'],
    overrides: [],
    sites: ['EU', 'US'],
    environments: ['Staging', 'Production'],
  },
];

describe('KeyImpactModal', () => {
  it('renders key impact sources, inherited projects, and pinned scopes', () => {
    render(
      <KeyImpactModal
        keyName="db.timeout"
        templates={templates}
        projects={projects}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Key Impact')).toBeInTheDocument();
    expect(screen.getAllByText('db-base.yaml').length).toBeGreaterThan(0);
    expect(screen.getByText('Admin UI')).toBeInTheDocument();
    expect(screen.getAllByText('Core API').length).toBeGreaterThan(0);
    expect(screen.getAllByText('30s').length).toBeGreaterThan(0);
  });

  it('submits a proposed value change with affected project metadata', () => {
    const onSubmit = vi.fn();
    render(
      <KeyImpactModal
        keyName="db.timeout"
        templates={templates}
        projects={projects}
        initialMode="propose"
        canWrite
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Enter new default value'), {
      target: { value: '45s' },
    });
    fireEvent.change(screen.getByPlaceholderText('Why does db.timeout need to change?'), {
      target: { value: 'Reduce timeout failures.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit change request' }));

    expect(onSubmit).toHaveBeenCalledWith({
      keyName: 'db.timeout',
      from: '30s',
      to: '45s',
      reason: 'Reduce timeout failures.',
      affectedProjects: 2,
      pinnedScopes: 1,
      sourceTemplate: 'db-base.yaml',
      sourceTemplateId: 'tpl-db',
    });
  });

  it('shows an empty state and disables proposing for unknown keys', () => {
    render(
      <KeyImpactModal
        keyName="missing.key"
        templates={templates}
        projects={projects}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getAllByText(/missing.key/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Propose change/i })).toBeDisabled();
  });
});
