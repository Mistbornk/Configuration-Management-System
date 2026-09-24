import { describe, expect, it } from 'vitest';
import { pickScope } from '../../src/lib/scope.js';

const project = {
  name: 'Core API',
  sites: ['US', 'EU'],
  environments: ['Prod', 'Staging'],
  overrides: ['db.timeout', 'feature.enabled'],
};

describe('scope helpers', () => {
  it('picks a deterministic scope for the same project and key', () => {
    expect(pickScope(project, 'db.timeout')).toEqual(pickScope(project, 'db.timeout'));
  });

  it('returns null when project has no sites or environments', () => {
    expect(pickScope({ ...project, sites: [] }, 'db.timeout')).toBeNull();
    expect(pickScope({ ...project, environments: [] }, 'db.timeout')).toBeNull();
  });

});
