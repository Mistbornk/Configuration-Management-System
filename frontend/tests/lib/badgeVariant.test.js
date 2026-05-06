import { describe, expect, it } from 'vitest';
import { badgeVariant } from '../../src/lib/badgeVariant.js';

describe('badgeVariant', () => {
  it('maps known label patterns to variants', () => {
    expect(badgeVariant('high risk')).toBe('red');
    expect(badgeVariant('pending approval')).toBe('orange');
    expect(badgeVariant('approved')).toBe('green');
    expect(badgeVariant('template fragment')).toBe('blue');
    expect(badgeVariant('environment override')).toBe('orange');
    expect(badgeVariant('site setting')).toBe('indigo');
  });

  it('falls back to neutral for unknown labels', () => {
    expect(badgeVariant('misc')).toBe('neutral');
  });
});
