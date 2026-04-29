import {
  Copy,
  Download,
  FolderTree,
  GitPullRequest,
  History,
  LayoutDashboard,
  Search,
  Settings2,
  Users,
} from 'lucide-react';

export const PAGES = {
  DASHBOARD: 'Dashboard',
  SEARCH: 'Search',
  CONFIGURATIONS: 'Configurations',
  CONFIG_DETAIL: 'Detail',
  TEMPLATES: 'Templates',
  PROJECTS: 'Projects',
  REQUESTS: 'Requests',
  VERSIONS: 'Versions',
  EXPORTS: 'Exports',
  ADMIN: 'Admin',
};

export const navItems = [
  { name: PAGES.DASHBOARD, icon: LayoutDashboard },
  { name: PAGES.SEARCH, icon: Search },
  { name: PAGES.CONFIGURATIONS, icon: Settings2 },
  { name: PAGES.TEMPLATES, icon: Copy },
  { name: PAGES.PROJECTS, icon: FolderTree },
  { name: PAGES.REQUESTS, icon: GitPullRequest },
  { name: PAGES.VERSIONS, icon: History },
  { name: PAGES.EXPORTS, icon: Download },
  { name: PAGES.ADMIN, icon: Users },
];

export const navGroups = [
  {
    label: 'Overview',
    items: [
      { name: PAGES.DASHBOARD, icon: LayoutDashboard },
      { name: PAGES.SEARCH, icon: Search },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { name: PAGES.CONFIGURATIONS, icon: Settings2 },
      { name: PAGES.TEMPLATES, icon: Copy },
      { name: PAGES.PROJECTS, icon: FolderTree },
    ],
  },
  {
    label: 'Changes',
    items: [
      { name: PAGES.REQUESTS, icon: GitPullRequest },
      { name: PAGES.VERSIONS, icon: History },
    ],
  },
  {
    label: 'Platform',
    items: [
      { name: PAGES.EXPORTS, icon: Download },
      { name: PAGES.ADMIN, icon: Users },
    ],
  },
];

export const SCOPE_AWARE_PAGES = new Set([
  PAGES.DASHBOARD,
  PAGES.CONFIGURATIONS,
  PAGES.CONFIG_DETAIL,
  PAGES.REQUESTS,
  PAGES.EXPORTS,
]);

export function isScopeAware(page) {
  return SCOPE_AWARE_PAGES.has(page);
}
