import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Templates } from '../../src/pages/Templates.jsx';

const templateTypes = [
  { id: 'type-db', code: 'db', name: 'Database Config', description: 'Database settings' },
  { id: 'type-cache', code: 'cache', name: 'Cache Config', description: 'Cache settings' },
];

const templates = [
  {
    id: 'tpl-db',
    name: 'db-base.yaml',
    format: 'yaml',
    status: 'active',
    updatedAt: '2026-05-28T10:00:00Z',
    rawContent: 'db:\n  timeout: 30',
    parsedContent: { db: { timeout: 30 } },
    keys: [{ key: 'db.timeout', defaultValue: '30' }],
    keyConsistency: { consistent: true },
    templateType: templateTypes[0],
  },
];

function renderTemplates(overrides = {}) {
  const props = {
    templates,
    setTemplates: vi.fn(),
    projects: [],
    setProjects: vi.fn(),
    templateTypes,
    onCreateTemplate: vi.fn(),
    onUpdateTemplate: vi.fn(),
    onDeleteTemplate: vi.fn(),
    onCreateTemplateType: vi.fn().mockResolvedValue({ id: 'type-auth', code: 'auth', name: 'Auth Config', description: 'Auth settings' }),
    onUpdateTemplateType: vi.fn().mockResolvedValue({ ...templateTypes[0], name: 'Database Defaults', description: 'Updated database settings' }),
    onDeleteTemplateType: vi.fn().mockResolvedValue(undefined),
    canCreateTemplate: true,
    ...overrides,
  };
  render(<Templates {...props} />);
  return props;
}

describe('Templates template type management', () => {
  it('creates, edits, and deletes template types while blocking used type deletion', async () => {
    const props = renderTemplates();

    fireEvent.click(screen.getByRole('button', { name: /Manage Types/i }));

    expect(screen.getByText('Manage Template Types')).toBeInTheDocument();
    expect(screen.getByText('1 template')).toBeInTheDocument();
    expect(screen.getByTitle('Cannot delete a type that is used by templates')).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Type name'), { target: { value: 'Auth Config' } });
    fireEvent.change(screen.getByPlaceholderText('Description'), { target: { value: 'Auth settings' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Type/i }));

    await waitFor(() => expect(props.onCreateTemplateType).toHaveBeenCalledWith({
      code: 'auth_config',
      name: 'Auth Config',
      description: 'Auth settings',
    }));

    fireEvent.click(screen.getAllByTitle('Edit template type')[0]);
    fireEvent.change(screen.getByDisplayValue('Database Config'), { target: { value: 'Database Defaults' } });
    fireEvent.change(screen.getByDisplayValue('Database settings'), { target: { value: 'Updated database settings' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => expect(props.onUpdateTemplateType).toHaveBeenCalledWith('type-db', {
      name: 'Database Defaults',
      description: 'Updated database settings',
    }));

    fireEvent.click(screen.getByTitle('Delete template type'));

    await waitFor(() => expect(props.onDeleteTemplateType).toHaveBeenCalledWith(templateTypes[1]));
  });

  it('generates a unique code when a previous renamed type still owns the base code', async () => {
    const renamedTypes = [
      { id: 'type-old-aaa', code: 'aaa', name: 'bbb', description: 'Renamed type' },
    ];
    const props = renderTemplates({
      templateTypes: renamedTypes,
      templates: [],
      onCreateTemplateType: vi.fn().mockResolvedValue({
        id: 'type-new-aaa',
        code: 'aaa_2',
        name: 'aaa',
        description: '',
      }),
    });

    fireEvent.click(screen.getByRole('button', { name: /Manage Types/i }));
    fireEvent.change(screen.getByPlaceholderText('Type name'), { target: { value: 'aaa' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Type/i }));

    await waitFor(() => expect(props.onCreateTemplateType).toHaveBeenCalledWith({
      code: 'aaa_2',
      name: 'aaa',
      description: '',
    }));
  });
});
