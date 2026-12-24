import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';

export function PreviewRow({ label, items, emptyText }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {items.map((item) => (
            <span
              key={item}
              className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700"
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function ModalLabel({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{children}</label>
  );
}

export function ModalShell({ icon: IconComponent, title, description, onClose, children, footer, widthClass = 'w-[min(560px,92vw)]' }) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
      />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className={`fixed inset-x-0 top-[10vh] mx-auto ${widthClass} max-h-[80vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {IconComponent ? (
              <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
                <IconComponent size={18} />
              </div>
            ) : null}
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 truncate">{title}</h3>
              {description ? (
                <p className="text-xs text-slate-500 truncate">{description}</p>
              ) : null}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>
        <div className={`flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          {children}
        </div>
        {footer ? (
          <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-end gap-2 bg-white">
            {footer}
          </div>
        ) : null}
      </motion.div>
    </>
  );
}
