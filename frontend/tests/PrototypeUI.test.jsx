import { describe, expect, it } from 'vitest';
import { buildNavigationAccess } from '../src/PrototypeUI.jsx';
import { PAGES } from '../src/data/navigation.js';

describe('buildNavigationAccess', () => {
  it('hides admin navigation for non-admin roles', () => {
    const access = buildNavigationAccess([{ role: 'reader' }]);

    expect(access.isAdmin).toBe(false);
    expect(access.canWrite).toBe(false);
    expect(access.canReview).toBe(false);
    expect(access.canAccessPage(PAGES.ADMIN)).toBe(false);
    expect(access.groups.flatMap((group) => group.items.map((item) => item.name))).not.toContain(PAGES.ADMIN);
    expect(access.fallbackPage).toBe(PAGES.DASHBOARD);
  });

  it('grants write and review navigation capabilities to admin users', () => {
    const access = buildNavigationAccess([{ role: 'admin' }]);

    expect(access.isAdmin).toBe(true);
    expect(access.canWrite).toBe(true);
    expect(access.canReview).toBe(true);
    expect(access.canAccessPage(PAGES.ADMIN)).toBe(true);
    expect(access.groups.flatMap((group) => group.items.map((item) => item.name))).toContain(PAGES.ADMIN);
  });

  it('treats writer and approver permissions independently', () => {
    const writerAccess = buildNavigationAccess([{ role: 'writer' }]);
    const approverAccess = buildNavigationAccess([{ role: 'approver' }]);

    expect(writerAccess.canWrite).toBe(true);
    expect(writerAccess.canReview).toBe(false);
    expect(approverAccess.canWrite).toBe(false);
    expect(approverAccess.canReview).toBe(true);
  });
});
