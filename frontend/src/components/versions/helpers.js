import { GitPullRequest, ShieldAlert, Undo2, Shield } from 'lucide-react';

export const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'cr', label: 'Approved' },
  { id: 'direct', label: 'Direct edit' },
  { id: 'rollback', label: 'Rollback' },
  { id: 'system', label: 'Automated' },
];

export const TYPE_META = {
  cr: {
    plainLabel: 'Approved change',
    icon: GitPullRequest,
    tone: 'indigo',
    badge: 'blue',
    oneLine: 'Went through the change-request approval flow.',
  },
  direct: {
    plainLabel: 'Direct edit',
    icon: ShieldAlert,
    tone: 'rose',
    badge: 'red',
    oneLine: 'Someone edited the value without filing a change request.',
  },
  rollback: {
    plainLabel: 'Rollback',
    icon: Undo2,
    tone: 'amber',
    badge: 'orange',
    oneLine: 'Reverted a previous change.',
  },
  system: {
    plainLabel: 'Automated',
    icon: Shield,
    tone: 'emerald',
    badge: 'green',
    oneLine: 'Scheduled or bot-triggered (e.g. secret rotation).',
  },
};
