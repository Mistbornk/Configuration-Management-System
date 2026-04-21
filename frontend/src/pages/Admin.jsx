import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { adminUsers } from '../data/admins.js';

const ROLE_DEFS = [
  ['Reader', 'View resolved configs and audit trails'],
  ['Writer', 'Submit changes within assigned scope'],
  ['Approver', 'Approve production-impacting changes'],
  ['Admin', 'Manage users, roles, and secret visibility'],
];

const PERMISSION_AUDIT = [
  { title: 'nina_platform granted Approver', meta: 'Target: sarah_arch • 2026-04-19 11:04' },
  { title: 'Secret access downgraded to Masked', meta: 'Target: alex_devops • 2026-04-18 16:20' },
];

export function Admin() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Admin / Access Control"
        description="Manage user roles, scoped permissions, secret visibility, and audit visibility."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-8 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
              <tr>
                <th className="px-5 py-4 font-semibold">User</th>
                <th className="px-5 py-4 font-semibold">Role</th>
                <th className="px-5 py-4 font-semibold">Access Scope</th>
                <th className="px-5 py-4 font-semibold">Secrets</th>
                <th className="px-5 py-4 font-semibold">Audit Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminUsers.map((user) => (
                <tr key={user.name} className="hover:bg-slate-50">
                  <td className="px-5 py-4 font-semibold text-slate-900">{user.name}</td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(user.role)}>{user.role}</Badge>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">{user.scope}</td>
                  <td className="px-5 py-4">
                    <Badge variant={user.secrets === 'Full' ? 'red' : 'neutral'}>{user.secrets}</Badge>
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant="green">{user.audit}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="xl:col-span-4 space-y-6">
          <Card className="p-6">
            <h3 className="font-bold text-slate-900 mb-4">Roles and Permissions</h3>
            <div className="space-y-3 text-sm">
              {ROLE_DEFS.map(([role, desc]) => (
                <div key={role} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                  <p className="font-semibold text-slate-900">{role}</p>
                  <p className="text-xs text-slate-500 mt-1">{desc}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold text-slate-900 mb-4">Permission Change Audit</h3>
            <div className="space-y-3 text-sm">
              {PERMISSION_AUDIT.map((entry) => (
                <div key={entry.title} className="p-3 rounded-lg border border-slate-100">
                  <p className="font-semibold text-slate-900">{entry.title}</p>
                  <p className="text-xs text-slate-500 mt-1">{entry.meta}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
