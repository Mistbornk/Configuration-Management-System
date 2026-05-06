import { useMemo, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { SidebarItem } from '../ui/index.js';
import { navGroups } from '../../data/navigation.js';

function toInitials(username) {
  if (!username) {
    return 'NA';
  }

  return username.slice(0, 2).toUpperCase();
}

function toRoleLabel(roles) {
  if (!roles?.length) {
    return 'No roles';
  }

  const labels = [...new Set(roles.map((role) => role.role))];
  return labels.join(' / ');
}

export function Sidebar({
  activePage,
  onNavigate,
  groups = navGroups,
  user,
  roles,
  savedAccounts = [],
  onSwitchAccount,
  onLogout,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [switchingKey, setSwitchingKey] = useState(null);
  const [switchError, setSwitchError] = useState('');
  const switchableAccounts = useMemo(
    () => savedAccounts.filter((account) => !account.isCurrent),
    [savedAccounts],
  );

  const handleSwitchAccount = async (sessionKey) => {
    if (!onSwitchAccount) {
      return;
    }

    setSwitchError('');
    setSwitchingKey(sessionKey);
    try {
      await onSwitchAccount(sessionKey);
      setPickerOpen(false);
    } catch (error) {
      setSwitchError(error?.message ?? 'Failed to switch account.');
    } finally {
      setSwitchingKey(null);
    }
  };

  return (
    <aside className="w-64 h-screen min-h-0 border-r border-slate-200 flex flex-col flex-shrink-0 bg-white">
      <div className="p-6 flex-1 min-h-0 overflow-y-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Layers size={20} />
          </div>
          <span className="font-bold text-lg tracking-tight">
            MCMP <span className="text-xs font-normal text-slate-400 ml-1">v1.4</span>
          </span>
        </div>

        <nav>
          {groups.map((group, index) => (
            <div
              key={group.label}
              className={
                index > 0 ? 'mt-5 pt-5 border-t border-slate-100' : ''
              }
            >
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2 block">
                {group.label}
              </label>
              <div className="space-y-1">
                {group.items.map((page) => (
                  <SidebarItem
                    key={page.name}
                    icon={page.icon}
                    label={page.name}
                    active={activePage === page.name}
                    onClick={() => onNavigate(page.name)}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-100 shrink-0 bg-white">
        <div className="space-y-3 px-2">
          <button
            type="button"
            onClick={() => setPickerOpen((previous) => !previous)}
            className="w-full flex items-center justify-between gap-3 rounded-md border border-slate-200 px-2 py-1.5 hover:bg-slate-50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                {toInitials(user?.username)}
              </div>
              <div className="min-w-0 text-left">
                <p className="text-sm font-semibold truncate">{user?.username ?? 'Unknown user'}</p>
                <p className="text-[10px] text-slate-400 truncate">{toRoleLabel(roles)}</p>
              </div>
            </div>
            <ChevronDown
              size={14}
              className={`text-slate-400 transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {pickerOpen ? (
            <div className="rounded-md border border-slate-200 bg-white p-1 max-h-44 overflow-y-auto">
              {switchableAccounts.length === 0 ? (
                <p className="px-2 py-2 text-[11px] text-slate-500">No other saved accounts</p>
              ) : (
                switchableAccounts.map((account) => (
                  <button
                    key={account.sessionKey}
                    type="button"
                    onClick={() => {
                      handleSwitchAccount(account.sessionKey).catch(() => {});
                    }}
                    disabled={switchingKey != null}
                    className="w-full flex items-center justify-between gap-2 rounded px-2 py-2 text-left hover:bg-slate-50 disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{account.user.username}</p>
                      <p className="text-[10px] text-slate-400 truncate">{toRoleLabel(account.roles)}</p>
                    </div>
                    {switchingKey === account.sessionKey ? (
                      <span className="text-[10px] text-slate-500">Switching...</span>
                    ) : (
                      <Check size={12} className="text-slate-300" />
                    )}
                  </button>
                ))
              )}
            </div>
          ) : null}

          {switchError ? <p className="text-[11px] text-red-600">{switchError}</p> : null}
          <button
            type="button"
            onClick={onLogout}
            className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
