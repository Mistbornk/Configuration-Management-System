import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RequestDrawer } from '../../src/components/requests/RequestDrawer.jsx';
import { OverrideValuesModal } from '../../src/components/projects/OverrideValuesModal.jsx';
import { normalizeProjectTemplateForModal, SECRET_MASK } from '../../src/components/projects/helpers.js';
import { ApplyToProjectModal } from '../../src/components/templates/ApplyToProjectModal.jsx';
import { ImportTemplateModal } from '../../src/components/templates/ImportTemplateModal.jsx';
import { TemplateFormModal } from '../../src/components/templates/TemplateFormModal.jsx';
import { addChangeRequestComment, fetchChangeRequestDetail } from '../../src/api/changeRequests.js';
import { parseTemplateContent } from '../../src/api/templates.js';

vi.mock('../../src/api/changeRequests.js', async (original) => ({
  ...(await original()), fetchChangeRequestDetail: vi.fn(), addChangeRequestComment: vi.fn(),
}));
vi.mock('../../src/api/templates.js', async (original) => ({
  ...(await original()), parseTemplateContent: vi.fn(),
}));

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

it('keeps a comment that could not be posted and clears it once it is', async () => {
  const detail = { id: 'r', title: 'Change', status: 'pending', targetKind: 'template', requesterId: 'u', comments: [], diffs: [] };
  fetchChangeRequestDetail.mockResolvedValue(detail);
  addChangeRequestComment.mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue(detail);
  const setNotification = vi.fn();
  const onChanged = vi.fn();
  render(<RequestDrawer requestId="r" token="t" currentUserId="u" canReview canComment isAdmin={false}
    onClose={() => {}} onChanged={onChanged} setNotification={setNotification} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Conversation' }));
  const box = screen.getByPlaceholderText('Add a comment...');
  fireEvent.change(box, { target: { value: 'long review' } });

  fireEvent.click(screen.getByRole('button', { name: 'Comment' }));
  await waitFor(() => expect(setNotification).toHaveBeenCalledWith('Network request failed'));
  expect(box).toHaveValue('long review');
  expect(onChanged).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Comment' }));
  await waitFor(() => expect(box).toHaveValue(''));
  expect(onChanged).toHaveBeenCalledOnce();
});

it('requires a real value before a masked secret can be overridden', async () => {
  const onSubmit = vi.fn().mockResolvedValue();
  render(<OverrideValuesModal project={{ name: 'P' }} scope={{}} section={{ templateName: 'db' }}
    keys={[{ key: 'password', defaultValue: SECRET_MASK }]} onClose={() => {}} onSubmit={onSubmit} />);
  const submit = screen.getByRole('button', { name: 'Open override CR' });
  fireEvent.click(screen.getByRole('checkbox'));
  const input = screen.getByLabelText('Override value for password');
  expect(input).toHaveValue('');
  expect(submit).toBeDisabled();
  fireEvent.change(input, { target: { value: 'new-secret' } });
  fireEvent.click(submit);
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    items: [{ configKey: 'password', value: 'new-secret' }],
  })));
});

it('ignores a slow first file after a second one was chosen', async () => {
  const readers = [];
  vi.stubGlobal('FileReader', class { constructor() { readers.push(this); } readAsText() {} });
  parseTemplateContent.mockResolvedValue({ parsedContent: { from: 'b' }, keyPaths: ['from'] });
  const type = { id: 'type', name: 'Type' };
  const onCreate = vi.fn().mockResolvedValue({});
  const { container } = render(<ImportTemplateModal templateTypes={[type]} templates={[]} token="t"
    onClose={() => {}} onCreate={onCreate} />);
  const input = container.querySelector('input[type="file"]');
  fireEvent.change(input, { target: { files: [new File(['x'], 'a.json')] } });
  fireEvent.change(input, { target: { files: [new File(['x'], 'b.json')] } });
  const finish = async (reader, text) => act(async () => { reader.result = text; await reader.onload(); });
  await finish(readers[1], '{"from":"b"}');
  await finish(readers[0], '{"from":"a"}');
  act(() => readers[0].onerror());

  expect(parseTemplateContent).toHaveBeenCalledOnce();
  expect(screen.queryByText('Could not read the selected file.')).not.toBeInTheDocument();
  const button = screen.getAllByRole('button').find((entry) => /import/i.test(entry.textContent) && !entry.disabled);
  fireEvent.click(button);
  await waitFor(() => expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ name: 'b.json', rawContent: '{"from":"b"}' })));
});

it('submits the version the edited content was loaded with', async () => {
  const onSubmit = vi.fn().mockResolvedValue();
  const template = { id: 't', version: 1, name: 'DB', format: 'yaml', rawContent: 'a: 1', templateType: { id: 'type' } };
  const props = { mode: 'edit', onClose: () => {}, onSubmit, templateTypes: [{ id: 'type', name: 'Type' }] };
  const { rerender } = render(<TemplateFormModal {...props} initialTemplate={template} />);
  rerender(<TemplateFormModal {...props} initialTemplate={{ ...template, version: 2, rawContent: 'a: 2' }} />);
  fireEvent.click(screen.getAllByRole('button').at(-1));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ version: 1, rawContent: 'a: 1' })));
});

it('never pairs scope content with the version of a separately loaded list', () => {
  const list = [{ id: 't', version: 7, rawContent: 'new' }];
  expect(normalizeProjectTemplateForModal({ templateId: 't', version: 3, rawContent: 'old' }, list).version).toBe(3);
  expect(normalizeProjectTemplateForModal({ templateId: 't', rawContent: 'old' }, list).version).toBeUndefined();
  expect(normalizeProjectTemplateForModal({ templateId: 't' }, list).version).toBe(7);
});

it('keeps only the projects whose request failed selected for a retry', async () => {
  const projects = ['One', 'Two'].map((name) => ({ name, owner: '', templates: [] }));
  const onApply = vi.fn().mockResolvedValueOnce({ Two: 'Forbidden' }).mockResolvedValue({});
  render(<ApplyToProjectModal template={{ name: 'DB', projects: [] }} projects={projects} onClose={() => {}} onApply={onApply} />);
  fireEvent.click(screen.getByRole('button', { name: /One/ }));
  fireEvent.click(screen.getByRole('button', { name: /Two/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Request for 2' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Two: Forbidden');
  fireEvent.click(screen.getByRole('button', { name: 'Request for 1' }));
  await waitFor(() => expect(onApply).toHaveBeenLastCalledWith(['Two']));
});
