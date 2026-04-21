import { Layers } from 'lucide-react';
import { SidebarItem } from '../ui/index.js';
import { navGroups } from '../../data/navigation.js';

export function Sidebar({ activePage, onNavigate }) {
  return (
    <aside className="w-64 border-r border-slate-200 flex flex-col flex-shrink-0">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Layers size={20} />
          </div>
          <span className="font-bold text-lg tracking-tight">
            MCMP <span className="text-xs font-normal text-slate-400 ml-1">v1.4</span>
          </span>
        </div>

        <nav>
          {navGroups.map((group, index) => (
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

      <div className="mt-auto p-4 border-t border-slate-100">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
            AD
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">alex_devops</p>
            <p className="text-[10px] text-slate-400 truncate">Release Manager</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
