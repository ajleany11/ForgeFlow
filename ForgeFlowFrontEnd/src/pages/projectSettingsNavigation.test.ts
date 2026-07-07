import { describe, expect, it } from 'vitest';
import { getProjectSettingsTab, isProjectSettingsLocation } from './projectSettingsNavigation';

describe('project settings navigation', () => {
  it('reads supported query-linked tabs', () => {
    expect(getProjectSettingsTab({ search: '?tab=stack', hash: '#project-settings' })).toBe('stack');
    expect(getProjectSettingsTab({ search: '?tab=permissions', hash: '' })).toBe('permissions');
  });

  it('maps legacy settings hashes to their consolidated tabs', () => {
    expect(getProjectSettingsTab({ search: '', hash: '#environments' })).toBe('environments');
    expect(getProjectSettingsTab({ search: '', hash: '#permissions' })).toBe('permissions');
    expect(isProjectSettingsLocation({ search: '', hash: '#environments' })).toBe(true);
  });

  it('falls back to general for an invalid or missing tab', () => {
    expect(getProjectSettingsTab({ search: '?tab=unknown', hash: '#project-settings' })).toBe('general');
    expect(getProjectSettingsTab({ search: '', hash: '' })).toBe('general');
  });
});
