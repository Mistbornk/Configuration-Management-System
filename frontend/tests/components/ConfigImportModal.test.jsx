import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfigImportModal } from '../../src/components/ConfigImportModal.jsx';

class FileReaderMock {
  readAsText(file) {
    this.result = file.__text ?? '';
    setTimeout(() => this.onload?.(), 0);
  }
}

describe('ConfigImportModal', () => {
  it('detects yaml keys and submits parsed metadata', async () => {
    vi.stubGlobal('FileReader', FileReaderMock);
    const onSubmit = vi.fn();
    const file = new File(['service:\n  timeout: 30s\nfeature:\n  enabled: true\n'], 'app.yaml', {
      type: 'text/plain',
    });
    file.__text = 'service:\n  timeout: 30s\nfeature:\n  enabled: true\n';

    render(
      <ConfigImportModal
        scope={{ project: 'Core API', site: 'US-West-12', env: 'Production' }}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );

    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText('app.yaml')).toBeInTheDocument();
    expect(await screen.findByText('service')).toBeInTheDocument();
    expect(await screen.findByText('feature')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Create change request/i }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        fileName: 'app.yaml',
        format: 'YAML',
        keyCount: 4,
        scope: { project: 'Core API', site: 'US-West-12', env: 'Production' },
      }),
    );

    vi.unstubAllGlobals();
  });

  it('shows an error when no keys are detected', async () => {
    vi.stubGlobal('FileReader', FileReaderMock);
    const file = new File(['# comment only'], 'empty.env', { type: 'text/plain' });
    file.__text = '# comment only';

    render(
      <ConfigImportModal
        scope={{ project: 'Core API', site: 'US-West-12', env: 'Production' }}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText(/No key-value entries detected/)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
