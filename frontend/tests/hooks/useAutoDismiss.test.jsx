import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useAutoDismiss } from '../../src/hooks/useAutoDismiss.js';

function TestComponent({ value, delay = 2200 }) {
  const [current, setCurrent] = useState(value);
  useAutoDismiss(current, () => setCurrent(null), delay);
  return <div data-testid="value">{current ?? 'dismissed'}</div>;
}

describe('useAutoDismiss', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dismisses the value after the configured delay', () => {
    vi.useFakeTimers();
    render(<TestComponent value="hello" delay={1000} />);

    expect(screen.getByTestId('value')).toHaveTextContent('hello');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('value')).toHaveTextContent('dismissed');
  });
});
