import { createChangeRequest } from './changeRequests.js';
import { parseTemplateContent } from './templates.js';
import { findConfigPath } from '../lib/configPath.js';

/** Proposes the templates of the project's default scope; nothing changes until the request is approved. */
export function proposeTemplateSelections(project, templateIds, title, token) {
  return createChangeRequest({
    targetKind: 'selection',
    projectId: project.id,
    title,
    templateSelections: templateIds,
    baseTemplateSelections: project.defaultTemplateIds,
  }, token);
}

export function proposeTemplateForProject(project, template, token) {
  // The request replaces the default scope only; templates of other scopes must not be copied into it.
  const defaults = project.defaultTemplateIds;
  const selections = (project.templateSelections ?? [])
    .filter((selection) => !defaults || defaults.includes(selection.templateId))
    .filter((selection) => selection.templateType?.id !== template.templateType?.id)
    .map((selection) => selection.templateId);
  return proposeTemplateSelections(
    project, [...new Set([...selections, template.id])], `Use template ${template.name} in ${project.name}`, token);
}

export function proposeRestore(session, target, token) {
  return createChangeRequest({
    targetKind: 'restore',
    sourceSessionId: session.id,
    restoreTarget: target,
    title: `Restore values from ${target} "${session.title}"`,
  }, token);
}

export async function proposeKeyChange(template, keyName, newValue, reason, token) {
  if (!template?.id) throw new Error('Select a template before proposing a change.');
  const content = structuredClone(template.parsedContent);
  const path = findConfigPath(content, keyName);
  if (!path) throw new Error('The key no longer exists. Reload the template.');
  const parent = path.slice(0, -1).reduce((current, segment) => current[segment], content);
  const key = path.at(-1);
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
