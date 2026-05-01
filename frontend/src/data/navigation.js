import {
  Copy,
  Download,
  FolderTree,
  GitPullRequest,
  History,
  LayoutDashboard,
  Search,
  Users,
} from 'lucide-react';

export const PAGES = {
  DASHBOARD: 'Dashboard',
  SEARCH: 'Search',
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
  PAGES.REQUESTS,
  PAGES.EXPORTS,
]);

export function isScopeAware(page) {
  return SCOPE_AWARE_PAGES.has(page);
}
