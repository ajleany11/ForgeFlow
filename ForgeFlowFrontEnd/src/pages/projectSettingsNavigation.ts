export const projectSettingsTabs = ['general', 'stack', 'environments', 'permissions'] as const;

export type ProjectSettingsTab = (typeof projectSettingsTabs)[number];

type SettingsLocation = Pick<Location, 'hash' | 'search'>;

const tabSet = new Set<string>(projectSettingsTabs);

export function getProjectSettingsTab(location: SettingsLocation = window.location): ProjectSettingsTab {
  const legacyTab = location.hash === '#environments'
    ? 'environments'
    : location.hash === '#permissions'
      ? 'permissions'
      : null;
  const requestedTab = new URLSearchParams(location.search).get('tab');
  if (legacyTab) return legacyTab;
  return requestedTab && tabSet.has(requestedTab)
    ? requestedTab as ProjectSettingsTab
    : 'general';
}

export function isProjectSettingsLocation(location: SettingsLocation = window.location): boolean {
  const params = new URLSearchParams(location.search);
  return params.has('tab') || ['#project-settings', '#environments', '#permissions'].includes(location.hash);
}

export function updateProjectSettingsUrl(tab: ProjectSettingsTab, mode: 'push' | 'replace' = 'push') {
  const url = new URL(window.location.href);
  url.searchParams.set('tab', tab);
  url.hash = 'project-settings';
  window.history[mode === 'push' ? 'pushState' : 'replaceState']({}, '', url);
}
