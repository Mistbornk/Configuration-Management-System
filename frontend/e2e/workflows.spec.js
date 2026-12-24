import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const api = 'http://127.0.0.1:18080';
const password = 'Browser-test-only-123!';

async function credentials(request, role = 'writer') {
  const response = await request.post(`${api}/api/auth/login`, { data: { username: `e2e-${role}`, password } });
  expect(response.ok()).toBeTruthy();
  return { Authorization: `Bearer ${(await response.json()).token}` };
}
async function login(page, role = 'writer') {
  await page.goto('/');
  await page.getByLabel('Username', { exact: true }).fill(`e2e-${role}`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('aside')).toBeVisible();
}
async function navigate(page, name) {
  await page.locator('aside').getByRole('button', { name, exact: true }).click();
}
async function fixture(request, suffix = randomUUID().slice(0, 8)) {
  const headers = await credentials(request);
  const type = await request.post(`${api}/api/template-types`, { headers,
    data: { code: `e2e-${suffix}`, name: `E2E ${suffix}`, description: 'Browser workflow fixture' } });
  expect(type.ok()).toBeTruthy();
  const templateTypeId = (await type.json()).id;
  const create = async name => {
    const response = await request.post(`${api}/api/templates`, { headers,
      data: { name, templateTypeId, format: 'json', rawContent: '{"timeout":30,"password":"test-secret"}' } });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  return { headers, create, template: await create(`E2E template ${suffix}`), suffix };
}
async function openTemplate(page, name) {
  await navigate(page, 'Templates');
  await page.getByLabel('Search templates on server').fill(name);
  await page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) }).click();
  await expect(page.getByRole('button', { name: 'Edit Template', exact: true })).toBeVisible();
}

test('creates a project and changes its template only after approval', async ({ page, browser, request }) => {
  const { headers, template, create, suffix } = await fixture(request);
  const replacement = await create(`E2E replacement ${suffix}`);
  const projectName = `Browser project ${suffix}`;
  await login(page);
  await navigate(page, 'Projects');
  await page.getByRole('button', { name: 'Create Project', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create Project', exact: true });
  await dialog.getByLabel('Project code').fill(`browser-${suffix}`);
  await dialog.getByLabel('Project name').fill(projectName);
  await dialog.getByLabel(template.name, { exact: true }).check();
  const saved = page.waitForResponse(response => response.url() === `${api}/api/projects` && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Create Project', exact: true }).click();
  const project = await (await saved).json();
  await expect(dialog).not.toBeVisible();

  await openTemplate(page, replacement.name);
  await page.getByRole('button', { name: 'Apply to Project', exact: true }).click();
  await page.getByPlaceholder('Search projects...').fill(projectName);
  await page.getByRole('button').filter({ has: page.getByText(projectName, { exact: true }) }).click();
  const opened = page.waitForResponse(response => response.url() === `${api}/api/change-requests` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Request for 1', exact: true }).click();
  expect((await opened).status()).toBe(201);
  const unchanged = await (await request.get(`${api}/api/projects/${project.id}`, { headers })).json();
  expect(unchanged.templates.map(item => item.templateId)).toEqual([template.id]);
  const approverContext = await browser.newContext();
  try {
    const approver = await approverContext.newPage();
    await login(approver, 'approver');
    await navigate(approver, 'Requests');
    await approver.getByRole('row').filter({ hasText: `Use template ${replacement.name}` }).click();
    await approver.getByRole('button', { name: 'Approve & apply', exact: true }).click();
    await expect(approver.getByText('Change request approved and applied.')).toBeVisible();
  } finally { await approverContext.close(); }
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/projects/${project.id}`, { headers });
    return (await response.json()).templates.map(item => item.templateId);
  }).toContain(replacement.id);
  await page.reload();
  await navigate(page, 'Projects');
  await page.getByLabel('Search projects on server').fill(projectName);
  await expect(page.getByText(projectName, { exact: true }).first()).toBeVisible();
  const persisted = await (await request.get(`${api}/api/projects/${project.id}`, { headers })).json();
  expect(persisted.templates.map(item => item.templateId)).toContain(replacement.id);
  expect(persisted.templates.map(item => item.templateId)).not.toContain(template.id);
});

test('writer proposes in the browser and a different approver applies the persisted change', async ({ page, browser, request }) => {
  const { headers, template } = await fixture(request);
  await login(page);
  await openTemplate(page, template.name);
  await page.getByRole('button', { name: 'Edit Template', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Propose Template Change' });
  await edit.getByLabel('Template content').fill('{"timeout":60,"password":"********************"}');
  await edit.getByRole('button', { name: 'Open change request', exact: true }).click();
  await page.getByPlaceholder('Describe why this template change is needed, rollout context, and anything reviewers should check...').fill('Browser approval regression');
  const opened = page.waitForResponse(response => response.url() === `${api}/api/change-requests` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Open change request', exact: true }).click();
  const change = await (await opened).json();
  expect((await (await request.get(`${api}/api/templates/${template.id}`, { headers })).json()).parsedContent.timeout).toBe(30);
  const approverContext = await browser.newContext();
  try {
    const approver = await approverContext.newPage();
    await login(approver, 'approver');
    await navigate(approver, 'Requests');
    await approver.getByRole('row').filter({ hasText: `Update template: ${template.name}` }).click();
    await approver.getByRole('button', { name: 'Approve & apply', exact: true }).click();
    await expect.poll(async () => (await (await request.get(`${api}/api/change-requests/${change.id}`, { headers })).json()).status).toBe('approved');
  } finally { await approverContext.close(); }
  await page.reload();
  await openTemplate(page, template.name);
  const persisted = await (await request.get(`${api}/api/templates/${template.id}`, { headers })).json();
  expect(persisted.parsedContent.timeout).toBe(60);
  expect(persisted.version).toBe(2);
  await expect(page.locator('pre').filter({ hasText: 'timeout' }).first()).toContainText('60');
});

test('reader cannot create projects or access administrative role assignment', async ({ page, request }) => {
  await login(page, 'reader');
  await expect(page.locator('aside').getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0);
  await navigate(page, 'Projects');
  await expect(page.getByRole('button', { name: 'Create Project', exact: true })).toBeDisabled();
  const headers = await credentials(request, 'reader');
  const response = await request.post(`${api}/api/projects`, { headers,
    data: { projectCode: 'forbidden', projectName: 'Forbidden', templateSelections: [] } });
  expect(response.status()).toBe(403);
});

test('catalog loads one page at a time, searches the server and dashboard counts all records', async ({ page, request }) => {
  const { headers, create, suffix } = await fixture(request);
  const prefix = `Paged ${suffix}`;
  for (let index = 0; index < 27; index++) await create(`${prefix} ${String(index).padStart(2, '0')}`);
  const calls = [];
  page.on('request', req => { if (req.url().includes('/api/catalog/templates?')) calls.push(new URL(req.url())); });
  await login(page);
  // Dashboard obtains aggregate counts, never downloads the entire template catalog.
  expect(calls).toHaveLength(0);
  const summary = await (await request.get(`${api}/api/catalog/summary`, { headers })).json();
  await expect(page.locator('main').getByRole('button', { name: new RegExp(`^Templates ${summary.templates}$`) })).toBeVisible();
  await navigate(page, 'Templates');
  await page.getByLabel('Search templates on server').fill(prefix);
  const controls = page.getByRole('region', { name: 'Templates catalog' });
  await expect(controls).toContainText('25 loaded / 27 matching');
  expect(calls.filter(url => url.searchParams.get('q') === prefix).map(url => url.searchParams.get('page'))).toEqual(['0']);
  await page.getByRole('button', { name: 'Load more templates' }).click();
  await expect(controls).toContainText('27 loaded / 27 matching');
  await expect(page.getByRole('button', { name: 'Load more templates' })).toHaveCount(0);
  await page.getByLabel('Search templates on server').fill(`${prefix} 26`);
  await expect(controls).toContainText('1 loaded / 1 matching');
});
