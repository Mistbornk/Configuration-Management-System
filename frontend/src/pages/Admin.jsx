import { useEffect, useMemo, useState } from 'react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { RoleSelectionForm } from '../features/auth/components/RoleSelectionForm.jsx';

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

function normalizeRoleSelections(roleSelections) {
  return roleSelections
    .filter((selection) => Boolean(selection.role))
    .map((selection) => {
      const projectId = selection.projectId.trim();
      const scopeId = selection.scopeId.trim();

      return {
        role: selection.role,
        projectId: projectId ? projectId : null,
        scopeId: scopeId ? scopeId : null,
      };
    });
}

function validateRoleSelections(roleSelections) {
  const dedupe = new Set();

  for (const selection of roleSelections) {
    const key = `${selection.role}:${selection.projectId ?? ''}:${selection.scopeId ?? ''}`;
    if (dedupe.has(key)) {
      return 'Duplicate role selections are not allowed.';
    }
    dedupe.add(key);
  }

  return '';
}

function mapRolesForEditor(roles) {
  return (roles ?? []).map((selection) => ({
    role: selection.role,
    projectId: selection.projectId ?? '',
    scopeId: selection.scopeId ?? '',
  }));
}

function formatScope(roles) {
  if (!roles?.length) {
    return 'No roles';
  }

  if (roles.some((role) => !role.projectId && !role.scopeId)) {
    return 'All projects';
  }

  return `${roles.length} scoped assignment${roles.length === 1 ? '' : 's'}`;
}

function roleLabel(roles) {
  if (!roles?.length) {
    return 'None';
  }

  const uniq = [...new Set(roles.map((role) => role.role))];
  if (uniq.length === 1) {
    return uniq[0];
  }

  return `${uniq[0]} +${uniq.length - 1}`;
}

function roleBadgeVariant(roles) {
  if ((roles ?? []).some((role) => role.role === 'admin')) return 'red';
  if ((roles ?? []).some((role) => role.role === 'approver')) return 'orange';
  if ((roles ?? []).some((role) => role.role === 'writer')) return 'indigo';
  if ((roles ?? []).some((role) => role.role === 'reader')) return 'blue';
  return 'neutral';
}

export function Admin({
  currentUser,
  roleOptions,
  onListAdminUsers,
  onUpdateAdminUserRoles,
}) {
  const [adminUsers, setAdminUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [draftRoles, setDraftRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      setIsLoading(true);
      setError('');
      try {
        const users = await onListAdminUsers();
        if (cancelled) return;
        setAdminUsers(users);
        setSelectedUserId((previous) => {
          if (previous && users.some((entry) => entry.user.id === previous)) {
            return previous;
          }
          return users[0]?.user?.id ?? null;
        });
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError?.message ?? 'Failed to load users.');
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [onListAdminUsers]);

  const selectedUser = useMemo(
    () => adminUsers.find((entry) => entry.user.id === selectedUserId) ?? null,
    [adminUsers, selectedUserId],
  );

  useEffect(() => {
    setDraftRoles(mapRolesForEditor(selectedUser?.roles ?? []));
    setSuccessMessage('');
    setError('');
  }, [selectedUserId, selectedUser?.roles]);

  const availableRolesText = useMemo(() => {
    if (!roleOptions?.roles?.length) {
      return 'reader, writer, approver, admin';
    }

    return roleOptions.roles.join(', ');
  }, [roleOptions]);

  const handleSaveRoles = async () => {
    if (!selectedUser) {
      return;
    }

    setError('');
    setSuccessMessage('');
    const normalizedSelections = normalizeRoleSelections(draftRoles);
    const validationMessage = validateRoleSelections(normalizedSelections);
    if (validationMessage) {
      setError(validationMessage);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await onUpdateAdminUserRoles(selectedUser.user.id, normalizedSelections);
      setAdminUsers((previous) =>
        previous.map((entry) => (entry.user.id === updated.user.id ? updated : entry)),
      );
      setSuccessMessage(`Updated roles for ${updated.user.username}.`);
    } catch (saveError) {
      setError(saveError?.message ?? 'Failed to update roles.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Admin / Access Control"
        description="Manage user roles, scoped permissions, secret visibility, and audit visibility."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-8 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">User Directory</h3>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as <span className="font-mono">{currentUser?.username ?? 'unknown'}</span>
              </p>
            </div>
            <Badge variant="green">{adminUsers.length} users</Badge>
          </div>

          {isLoading ? (
            <p className="px-5 py-6 text-slate-500 text-sm">Loading users...</p>
          ) : null}

          {!isLoading ? (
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
                {adminUsers.map((entry) => {
                  const selected = entry.user.id === selectedUserId;
                  const roleSet = entry.roles ?? [];
                  const hasAdminRole = roleSet.some((role) => role.role === 'admin');
                  return (
                    <tr
                      key={entry.user.id}
                      onClick={() => setSelectedUserId(entry.user.id)}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-indigo-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">{entry.user.username}</td>
                      <td className="px-5 py-4">
                        <Badge variant={roleBadgeVariant(roleSet)}>{roleLabel(roleSet)}</Badge>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">{formatScope(roleSet)}</td>
                      <td className="px-5 py-4">
                        <Badge variant={hasAdminRole ? 'red' : 'neutral'}>
                          {hasAdminRole ? 'Full' : 'Masked'}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="green">Enabled</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}
        </Card>

        <div className="xl:col-span-4 space-y-6">
          <Card className="p-6 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">Edit User Roles</h3>
              <p className="text-xs text-slate-500 mt-1">
                Selected user: <span className="font-mono">{selectedUser?.user?.username ?? 'none'}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">Available roles: {availableRolesText}</p>
              <p className="text-xs text-slate-500 mt-1">
                Leave project/scope blank for global role coverage.
              </p>
            </div>

            <RoleSelectionForm value={draftRoles} onChange={setDraftRoles} errorMessage={error} />

            {successMessage ? <p className="text-xs text-emerald-600">{successMessage}</p> : null}

            <button
              type="button"
              onClick={handleSaveRoles}
              disabled={isSaving || !selectedUser}
              className="w-full rounded-md bg-indigo-600 text-white py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save Roles'}
            </button>
          </Card>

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
