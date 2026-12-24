import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../../src/api/changeRequests.js', () => ({ createChangeRequest: vi.fn() }));
vi.mock('../../src/api/templates.js', () => ({ parseTemplateContent: vi.fn() }));
vi.mock('../../src/api/projects.js', () => ({ updateProjectTemplates: vi.fn() }));
import { createChangeRequest } from '../../src/api/changeRequests.js';
import { parseTemplateContent } from '../../src/api/templates.js';
import { updateProjectTemplates } from '../../src/api/projects.js';
import { applyTemplateToProject, proposeKeyChange } from '../../src/api/workspace.js';

beforeEach(() => vi.resetAllMocks());
it('persists an application while retaining selections of other types', async () => {
  const project = { id: 'p', templateSelections: [
    { templateId: 'old', templateType: { id: 'db' } },
    { templateId: 'keep', templateType: { id: 'cache' } },
  ] };
  updateProjectTemplates.mockResolvedValue({ id: 'p' });
  await expect(applyTemplateToProject(project, { id: 'new', templateType: { id: 'db' } }, 'token')).resolves.toEqual({ id: 'p' });
  expect(updateProjectTemplates).toHaveBeenCalledWith('p', ['keep', 'new'], 'token');
  updateProjectTemplates.mockRejectedValue(new Error('Forbidden'));
  await expect(applyTemplateToProject(project, { id: 'new', templateType: { id: 'db' } }, 'token')).rejects.toThrow('Forbidden');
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
