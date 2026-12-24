import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../../src/api/changeRequests.js', () => ({ createChangeRequest: vi.fn() }));
vi.mock('../../src/api/templates.js', () => ({ parseTemplateContent: vi.fn() }));
import { createChangeRequest } from '../../src/api/changeRequests.js';
import { parseTemplateContent } from '../../src/api/templates.js';
import { proposeKeyChange, proposeRestore, proposeTemplateForProject } from '../../src/api/workspace.js';

beforeEach(() => vi.resetAllMocks());
it('proposes an application while retaining selections of other types', async () => {
  const project = { id: 'p', templateSelections: [
    { templateId: 'old', templateType: { id: 'db' } },
    { templateId: 'keep', templateType: { id: 'cache' } },
  ] };
  createChangeRequest.mockResolvedValue({ id: 'p' });
  await expect(proposeTemplateForProject(project, { id: 'new', templateType: { id: 'db' } }, 'token')).resolves.toEqual({ id: 'p' });
  expect(createChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ targetKind: 'selection', projectId: 'p', templateSelections: ['keep', 'new'], baseTemplateSelections: project.defaultTemplateIds }), 'token');
  createChangeRequest.mockRejectedValue(new Error('Forbidden'));
  await expect(proposeTemplateForProject(project, { id: 'new', templateType: { id: 'db' } }, 'token')).rejects.toThrow('Forbidden');
});
it('submits a real versioned request with typed values without mutating the source', async () => {
  const template = { id: 't', version: 3, name: 'DB', format: 'yaml', templateType: { id: 'db' }, parsedContent: { ports: [5432] } };
  parseTemplateContent.mockResolvedValue({ rawContent: 'ports: [5433]' });
  createChangeRequest.mockResolvedValue({ id: 'real-request' });
  await expect(proposeKeyChange(template, 'ports[0]', '5433', 'reason', 'token')).resolves.toEqual({ id: 'real-request' });
  expect(parseTemplateContent).toHaveBeenCalledWith('{"ports":[5433]}', 'yaml', 'token');
  expect(createChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ baseVersion: 3, configurationId: 't', reason: 'reason' }), 'token');
  expect(template.parsedContent.ports).toEqual([5432]);
  await expect(proposeKeyChange(template, 'ports[0]', '"string"', '', 'token')).rejects.toThrow('original type');
});
it('applies to the default scope without copying templates of other scopes, and keeps dotted keys flat', async () => {
  createChangeRequest.mockResolvedValue({ id: 'p' });
  const project = { id: 'p', defaultTemplateIds: ['keep'], templateSelections: [
    { templateId: 'keep', templateType: { id: 'cache' } },
    { templateId: 'factory-only', templateType: { id: 'app' } },
  ] };
  await proposeTemplateForProject(project, { id: 'new', templateType: { id: 'db' } }, 'token');
  expect(createChangeRequest).toHaveBeenCalledWith(expect.objectContaining({ targetKind: 'selection', projectId: 'p', templateSelections: ['keep', 'new'], baseTemplateSelections: project.defaultTemplateIds }), 'token');

  parseTemplateContent.mockResolvedValue({ rawContent: '' });
  const template = { id: 't', version: 1, name: 'App', format: 'yaml', templateType: { id: 'app' }, parsedContent: { 'a.b': 'x' } };
  await proposeKeyChange(template, 'a.b', 'y', '', 'token');
  expect(parseTemplateContent).toHaveBeenCalledWith('{"a.b":"y"}', 'yaml', 'token');
});
it('proposes a restore instead of applying it', async () => {
  await proposeRestore({ id: 's', title: 'Update DB' }, 'before', 'token');
  expect(createChangeRequest).toHaveBeenCalledWith({
    targetKind: 'restore', sourceSessionId: 's', restoreTarget: 'before', title: 'Restore values from before "Update DB"',
  }, 'token');
});
