import { createChangeRequest } from './changeRequests.js';
import { parseTemplateContent } from './templates.js';
import { updateProjectTemplates } from './projects.js';

export function applyTemplateToProject(project, template, token) {
  const selections = (project.templateSelections ?? [])
    .filter((selection) => selection.templateType?.id !== template.templateType?.id)
    .map((selection) => selection.templateId);
  return updateProjectTemplates(project.id, [...new Set([...selections, template.id])], token);
}

export async function proposeKeyChange(template, keyName, newValue, reason, token) {
  if (!template?.id) throw new Error('Select a template before proposing a change.');
  const content = structuredClone(template.parsedContent);
  const segments = keyName.replace(/\[(\d+)\]/g, '.$1').split('.');
  let parent = content;
  for (const segment of segments.slice(0, -1)) {
    if (parent == null || !Object.hasOwn(parent, segment)) throw new Error('The key no longer exists. Reload the template.');
    parent = parent[segment];
  }
  const key = segments.at(-1);
  if (parent == null || !Object.hasOwn(parent, key)) throw new Error('The key no longer exists. Reload the template.');
  const before = parent[key];
  if (typeof before === 'string') parent[key] = newValue;
  else {
    try { parent[key] = JSON.parse(newValue); }
    catch { throw new Error('Enter a valid JSON value matching the original type.'); }
    if (typeof parent[key] !== typeof before) throw new Error('The value must keep the original type.');
  }
  const preview = await parseTemplateContent(JSON.stringify(content), template.format, token);
  return createChangeRequest({
    targetKind: 'template', configurationId: template.id, baseVersion: template.version,
    title: `Update ${keyName} in ${template.name}`, reason, action: 'update',
    templatePayload: { name: template.name, format: template.format, rawContent: preview.rawContent,
      templateTypeId: template.templateType.id, status: template.status },
  }, token);
}
