import { Card, Badge } from '../ui/index.js';
import { ChevronRight, X, ShieldAlert, GitPullRequest, ArrowRight, AlertTriangle, Clock, CheckCircle2, Undo2 } from 'lucide-react';
import { PAGES } from '../../data/navigation.js';
import { TYPE_META } from './helpers.js';
import { ChangeDiffCard } from './ChangeDiffCard.jsx';

export function Inspector({ session, detailLoading, onNavigate, onClose, onRestore, restorePending, canRestore }) {
  if (detailLoading && !session) {
    return (
      <>
        <button
          type="button"
          aria-label="Close change details"
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[80]"
        />
        <Card className="fixed inset-x-0 top-[10vh] mx-auto w-[min(920px,92vw)] max-h-[82vh] p-8 text-center text-sm text-slate-500 z-[90]">
          Loading change details...
        </Card>
      </>
    );
  }
  if (!session) return null;
  const meta = TYPE_META[session.type];

  return (
    <>
      <button
        type="button"
        aria-label="Close change details"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[80]"
      />
      <Card className="fixed inset-x-0 top-[6vh] mx-auto w-[min(980px,92vw)] max-h-[88vh] overflow-hidden z-[90] flex flex-col">
        <div className="px-5 py-2.5 border-b border-slate-100 bg-indigo-50/40 flex items-center gap-2 shrink-0">
          <ChevronRight size={13} className="text-indigo-400" />
          <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-widest">
            Selected change · details
          </p>
          <button
            onClick={onClose}
            title="Close details"
            className="ml-auto p-1 rounded-md text-indigo-400 hover:bg-indigo-100 hover:text-indigo-700 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          <StorySection session={session} meta={meta} />

          {session.type === 'direct' ? <DirectEditWarning session={session} /> : null}

          <Section label="Why">
            <WhyBlock session={session} onNavigate={onNavigate} />
          </Section>

          <Section
            label={`Changes (${session.changes.length})`}
          >
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-slate-200" />
              <div className="space-y-2">
                <ChangeVersionHeader session={session} />
                {session.changes.map((c, i) => (
                  <ChangeDiffCard key={`${c.key}-${i}`} change={c} />
                ))}
              </div>
            </div>
          </Section>

          <Section label="Status">
            <LiveStatusBlock session={session} />
          </Section>
        </div>
        <div className="border-t border-slate-100 bg-white p-4 shrink-0">
          <ActionsBlock
            session={session}
            onNavigate={onNavigate}
            onRestore={onRestore}
            restorePending={restorePending}
            canRestore={canRestore}
          />
        </div>
      </Card>
    </>
  );
}

export function ChangeVersionHeader({ session }) {
  if (!session.versionFrom && !session.versionTo) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
      <div className="px-3 py-2 flex items-center justify-between bg-rose-50/40 text-rose-900">
        <span className="font-bold uppercase tracking-widest opacity-70">Before</span>
        <span className="font-mono text-sm">
          {session.versionFrom ? `v${session.versionFrom}` : '-'}
        </span>
      </div>
      <div className="px-3 py-2 flex items-center justify-between bg-emerald-50/40 text-emerald-900 border-l border-slate-100">
        <span className="font-bold uppercase tracking-widest opacity-70">After</span>
        <span className="font-mono text-sm">
          {session.versionTo ? `v${session.versionTo}` : '-'}
        </span>
      </div>
    </div>
  );
}

export function StorySection({ session, meta }) {
  const Icon = meta.icon;
  const scopes = new Set(
    session.changes.map((c) =>
      c.site && c.env ? `${c.project} / ${c.site} / ${c.env}` : c.project,
    ),
  );
  const scopeText = scopes.size === 1 ? [...scopes][0] : `${scopes.size} scopes`;

  return (
    <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
      <div
        className={`p-2 rounded-lg shrink-0 ${{
          indigo: 'bg-indigo-600 text-white',
          rose: 'bg-rose-600 text-white',
          amber: 'bg-amber-600 text-white',
          emerald: 'bg-emerald-600 text-white',
        }[meta.tone]
          }`}
      >
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={meta.badge}>{meta.plainLabel}</Badge>
          {session.templateDeleted ? (
            <Badge variant="red">Template deleted</Badge>
          ) : null}
          <span className="text-[11px] font-mono text-slate-400">{session.time}</span>
        </div>
        <p className="text-sm text-slate-800 leading-snug mt-1.5">
          <b>{session.actor.name}</b> changed{' '}
          <b>{session.changes.length}</b> key{session.changes.length === 1 ? '' : 's'} on{' '}
          <span className="text-slate-600">{scopeText}</span>.
        </p>
      </div>
    </div>
  );
}

export function DirectEditWarning({ session }) {
  return (
    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex gap-2 text-xs text-rose-900">
      <ShieldAlert className="text-rose-600 shrink-0 mt-0.5" size={13} />
      <p>
        <b>Skipped approval</b>
        {session.incidentRef ? (
          <>
            {' '}
            during <span className="font-mono">{session.incidentRef}</span>. File a
            retroactive CR.
          </>
        ) : (
          '. Review whether this was justified.'
        )}
      </p>
    </div>
  );
}

export function Section({ label, children }) {
  return (
    <section>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
        {label}
      </p>
      {children}
    </section>
  );
}

export function WhyBlock({ session, onNavigate }) {
  return (
    <div className="text-xs space-y-1.5">
      <p className="text-slate-700 leading-snug">{session.summary}</p>
      <div className="flex items-center gap-2 flex-wrap text-[11px]">
        {session.crId ? (
          <button
            onClick={() => onNavigate?.(PAGES.REQUESTS)}
            className="font-mono text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
          >
            <GitPullRequest size={11} />
            {session.crId}
            <ArrowRight size={10} />
          </button>
        ) : (
          <span className="text-rose-600 font-medium inline-flex items-center gap-1">
            <AlertTriangle size={11} /> No CR
          </span>
        )}
        {session.approvers.length > 0 ? (
          <>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">by {session.approvers.join(', ')}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function LiveStatusBlock({ session }) {
  if (session.status === 'pending') {
    return (
      <StatusCard tone="amber" icon={Clock} text="Not yet deployed" />
    );
  }
  if (session.stillApplied === false) {
    const why = session.supersededBy
      ? `Overwritten by ${session.supersededBy}`
      : session.revertedBySessionId
        ? `Rolled back by ${session.revertedBySessionId}`
        : 'Overwritten since';
    return <StatusCard tone="slate" icon={AlertTriangle} text={`Not live — ${why}`} />;
  }
  return (
    <StatusCard
      tone="emerald"
      icon={CheckCircle2}
      text={`Live${session.deployedAt ? ` · deployed ${session.deployedAt}` : ''}`}
    />
  );
}

export function StatusCard({ tone, icon: Icon, text }) {
  const toneClass = {
    emerald: 'bg-emerald-50 border-emerald-100 text-emerald-900',
    amber: 'bg-amber-50 border-amber-100 text-amber-900',
    slate: 'bg-slate-50 border-slate-200 text-slate-700',
  }[tone];
  return (
    <div className={`rounded-md border px-2.5 py-1.5 flex items-center gap-2 ${toneClass}`}>
      <Icon size={12} className="shrink-0" />
      <p className="text-xs font-medium">{text}</p>
    </div>
  );
}

export function ActionsBlock({ session, onNavigate, onRestore, restorePending, canRestore }) {
  const cannotRestore = !canRestore || session.status === 'pending' || Boolean(restorePending);
  const staleWarn = session.stillApplied === false && session.status === 'deployed';
  const isTemplate = session.resourceKind === 'template';
  const isDeletedTemplate = isTemplate && session.templateDeleted;

  const beforeLabel = isDeletedTemplate
    ? 'Restore Template'
    : isTemplate && session.versionFrom
      ? `Restore v${session.versionFrom}`
      : 'Restore Before';
  const afterLabel = isTemplate && session.versionTo
    ? `Restore v${session.versionTo}`
    : 'Restore After';

  const restoreTip = cannotRestore
    ? restorePending
      ? 'Opening change request'
      : !canRestore
        ? 'Writer or admin role is required'
        : 'Not deployed yet'
    : staleWarn
      ? 'Proposes historical values'
      : '';

  return (
    <div className="pt-1 space-y-2">
      <div className={`grid gap-2 ${isDeletedTemplate ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <button
          disabled={cannotRestore}
          title={restoreTip || (isDeletedTemplate ? 'Request restoring this deleted template' : 'Request the values from before this change')}
          onClick={() => onRestore?.(session, 'before')}
          className={`py-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${staleWarn && !cannotRestore
            ? 'bg-amber-600 text-white hover:bg-amber-700'
            : 'bg-indigo-600 text-white hover:bg-indigo-700'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <Undo2 size={12} /> {restorePending === 'before' ? 'Opening...' : beforeLabel}
        </button>
        {!isDeletedTemplate && (
          <button
            disabled={cannotRestore}
            title={restoreTip || 'Request the values from after this change'}
            onClick={() => onRestore?.(session, 'after')}
            className="py-2 rounded-md text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            <Undo2 size={12} /> {restorePending === 'after' ? 'Opening...' : afterLabel}
          </button>
        )}
      </div>
      <button
        disabled={!session.crId}
        onClick={() => session.crId && onNavigate?.(PAGES.REQUESTS)}
        className="w-full py-2 rounded-md text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
      >
        <GitPullRequest size={12} /> Open CR
      </button>
    </div>
  );
}
