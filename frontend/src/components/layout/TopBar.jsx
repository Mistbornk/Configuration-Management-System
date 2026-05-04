import { Bell } from 'lucide-react';

export function TopBar() {
  return (
    <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md flex items-center justify-end px-8 sticky top-0 z-10">
      <div className="flex items-center gap-4 shrink-0">
        <div className="relative">
          <Bell size={20} className="text-slate-400 hover:text-slate-600 cursor-pointer" />
          <div className="absolute top-0 right-0 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
        </div>
      </div>
    </header>
  );
}
