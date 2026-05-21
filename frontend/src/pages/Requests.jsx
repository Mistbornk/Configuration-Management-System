import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileStack,
  GitPullRequest,
  MessageSquare,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import {
  addChangeRequestComment,
  approveChangeRequest,
  fetchChangeRequestDetail,
  fetchChangeRequests,
  rejectChangeRequest,
} from '../api/changeRequests.js';
import { PAGES } from '../data/navigation.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Waiting for review' },
  { id: 'mine', label: 'Mine' },
  { id: 'closed', label: 'Closed' },
];

const DRAWER_TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'diff', label: 'Diff' },
  { id: 'conversation', label: 'Conversation' },
];

function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function applyFilter(rows, filter, currentUserId) {
  switch (filter) {
    case 'pending':
      return rows.filter((r) => r.status === 'pending');
    case 'mine':
      return rows.filter((r) => r.requesterId === currentUserId);
    case 'closed':
      return rows.filter((r) => r.status === 'approved' || r.status === 'rejected');
    default:
      return rows;
  }
}

export function Requests({
  defaultFilter = 'all',
  token,
  currentUser,
  canReview = false,
  canComment = false,
  isAdmin = false,
  setNotification,
  onNavigate,
  onApplied,
}) {
  const [filter, setFilter] = useState(defaultFilter);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await fetchChangeRequests(token);
      all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setRows(all);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const currentUserId = currentUser?.id ?? null;

  const counts = useMemo(
    () => ({
      all: rows.length,
      pending: applyFilter(rows, 'pending', currentUserId).length,
      mine: applyFilter(rows, 'mine', currentUserId).length,
      closed: applyFilter(rows, 'closed', currentUserId).length,
    }),
    [rows, currentUserId],
  );

  const filtered = useMemo(() => {
    const base = applyFilter(rows, filter, currentUserId);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.requesterName, r.targetLabel, r.id].join(' ').toLowerCase().includes(q),
    );
  }, [rows, filter, currentUserId, query]);

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Requests"
        description="Change requests and approvals. Every config change is proposed here and only takes effect once approved."
      />

      <Card className="mb-4 p-1 flex flex-wrap gap-1 bg-slate-50/50 w-fit">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
              filter === tab.id
                ? 'bg-white shadow-sm text-slate-900'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                filter === tab.id
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              {counts[tab.id]}
            </span>
          </button>
        ))}
      </Card>

      <Card className="mb-4 p-3 flex items-center gap-3 bg-slate-50/50">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="text"
            placeholder="Search by title, target, submitter..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="px-5 py-10 text-center text-sm text-slate-400">
            Loading change requests...
          </div>
        ) : error ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            Failed to load change requests: {error}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
              <tr>
                <th className="px-5 py-3 font-semibold">Request</th>
                <th className="px-5 py-3 font-semibold">Target</th>
                <th className="px-5 py-3 font-semibold">Submitted</th>
                <th className="px-5 py-3 font-semibold">Kind</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                    Nothing here. Try another filter.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedId(row.id)}
                    className="cursor-pointer hover:bg-indigo-50/30 transition-colors group"
                  >
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-mono text-slate-400">
                          {row.id.slice(0, 8)}
                        </span>
                        <span className="font-semibold text-slate-900">{row.title}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{row.targetLabel}</td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      <div>{row.requesterName ?? 'unknown'}</div>
                      <div className="text-slate-400">{formatTime(row.createdAt)}</div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={badgeVariant(row.targetKind)}>{row.targetKind}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <ChevronRight
                        size={16}
                        className="text-slate-300 group-hover:text-indigo-400 inline-block"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </Card>

      <AnimatePresence>
        {selectedId ? (
          <RequestDrawer
            requestId={selectedId}
            token={token}
            currentUserId={currentUserId}
            canReview={canReview}
            canComment={canComment}
            isAdmin={isAdmin}
            setNotification={setNotification}
            onNavigate={onNavigate}
            onClose={() => setSelectedId(null)}
            onChanged={loadList}
            onApplied={onApplied}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function RequestDrawer({
  requestId,
  token,
  currentUserId,
  canReview,
  canComment,
  isAdmin,
  setNotification,
  onNavigate,
  onClose,
  onChanged,
  onApplied,
}) {
  const [tab, setTab] = useState('summary');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDetail(await fetchChangeRequestDetail(requestId, token));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [requestId, token]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = useCallback(
    async (action) => {
      setPending(true);
      try {
        const updated = await action();
        setDetail(updated);
        await onChanged?.();
      } catch (err) {
        setNotification?.(err.message);
      } finally {
        setPending(false);
      }
    },
    [onChanged, setNotification],
  );

  const handleApprove = (notes) =>
    runAction(async () => {
      const updated = await approveChangeRequest(requestId, notes, token);
      setNotification?.('Change request approved and applied.');
      await onApplied?.();
      return updated;
    });

  const handleReject = (notes) =>
    runAction(async () => {
      const updated = await rejectChangeRequest(requestId, notes, token);
      setNotification?.('Change request rejected.');
      return updated;
    });

  const handleComment = (body) =>
    runAction(async () => {
      const updated = await addChangeRequestComment(requestId, body, token);
      return updated;
    });

  const canAct =
    detail?.status === 'pending'
    && canReview
    && (isAdmin || detail?.requesterId !== currentUserId);
  const ownPending =
    detail?.status === 'pending' && !isAdmin && detail?.requesterId === currentUserId;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[80]"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[8vh] mx-auto w-[min(920px,92vw)] max-h-[84vh] bg-white rounded-2xl shadow-2xl border border-slate-200 z-[90] flex flex-col overflow-hidden"
      >
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading change request...</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-rose-600">
            Failed to load: {error}
            <button onClick={onClose} className="block mx-auto mt-3 text-indigo-600 text-xs">
              Close
            </button>
          </div>
        ) : detail ? (
          <>
            <DrawerHeader detail={detail} onClose={onClose} />

            <div className="flex px-6 border-b border-slate-100 bg-slate-50/30 shrink-0 overflow-x-auto">
              {DRAWER_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`py-3 px-4 text-xs font-bold border-b-2 transition-all ${
                    tab === t.id
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {t.label}
                  {t.id === 'conversation' && detail.comments?.length
                    ? ` (${detail.comments.length})`
                    : ''}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {tab === 'summary' ? (
                <SummaryTab detail={detail} onNavigate={onNavigate} />
              ) : null}
              {tab === 'diff' ? <DiffTab detail={detail} /> : null}
              {tab === 'conversation' ? (
                <ConversationTab
                  detail={detail}
                  pending={pending}
                  canComment={canComment}
                  onComment={handleComment}
                />
              ) : null}
            </div>

            {canAct ? (
              <ActionFooter pending={pending} onApprove={handleApprove} onReject={handleReject} />
            ) : ownPending ? (
              <div className="border-t border-slate-200 bg-amber-50/60 p-4 text-xs text-amber-800 flex items-center gap-2 shrink-0">
                <Clock size={13} /> Waiting for another reviewer - you can't review your own
                request.
              </div>
            ) : detail.status === 'pending' ? (
              <div className="border-t border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 flex items-center gap-2 shrink-0">
                <AlertTriangle size={13} /> Approver or admin role is required to review.
              </div>
            ) : null}
          </>
        ) : null}
      </motion.div>
    </>
  );
}

function DrawerHeader({ detail, onClose }) {
  return (
    <div className="p-6 border-b border-slate-100 shrink-0">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-lg bg-indigo-600 text-white shrink-0">
            <GitPullRequest size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <span className="font-mono">{detail.id.slice(0, 8)}</span>
              <span>•</span>
              <span className="truncate">{detail.requesterName ?? 'unknown'}</span>
              <span>•</span>
              <span>{formatTime(detail.createdAt)}</span>
            </div>
            <h3 className="font-bold text-lg text-slate-900 leading-tight">{detail.title}</h3>
            <div className="flex items-center gap-2 mt-3">
              <Badge variant={badgeVariant(detail.targetKind)}>{detail.targetKind}</Badge>
              {detail.action === 'delete' ? <Badge variant="red">delete</Badge> : null}
              <Badge variant={badgeVariant(detail.status)}>{detail.status}</Badge>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md shrink-0">
          <X size={18} className="text-slate-400" />
        </button>
      </div>
    </div>
  );
}

function SummaryTab({ detail, onNavigate }) {
  return (
    <div className="space-y-5">
      <div>
        <Label>Why</Label>
        <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">
          {detail.reason || 'No description provided.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Target" value={detail.targetLabel} />
        <Field
          label="Reviewer"
          value={detail.approverName ?? (detail.status === 'pending' ? 'Awaiting review' : '—')}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Submitted by" value={detail.requesterName ?? 'unknown'} />
        <Field
          label="Reviewed"
          value={detail.reviewedAt ? formatTime(detail.reviewedAt) : '—'}
        />
      </div>
      <div>
        <Label>Proposed changes</Label>
        <p className="text-sm text-slate-700 mt-1 flex items-center gap-1.5">
          <FileStack size={14} className="text-slate-400" />
          {detail.diffs?.length ?? 0} key{(detail.diffs?.length ?? 0) === 1 ? '' : 's'} affected
        </p>
      </div>
      {detail.status === 'approved' && detail.sessionId ? (
        <button
          onClick={() => onNavigate?.(PAGES.VERSIONS)}
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
        >
          View in version history <ArrowRight size={12} />
        </button>
      ) : null}
    </div>
  );
}

function DiffTab({ detail }) {
  if (!detail.diffs || detail.diffs.length === 0) {
    return (
      <p className="text-sm text-slate-400 text-center py-8">
        This change request has no net changes.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {detail.diffs.map((d) => (
        <div
          key={d.key}
          className="rounded-lg border border-slate-200 overflow-hidden font-mono text-xs"
        >
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
            {d.key}
          </div>
          <div className="flex bg-rose-50/50">
            <div className="w-8 bg-rose-100/50 px-2 py-2 text-rose-400 border-r border-rose-100 text-right">
              -
            </div>
            <div className="px-4 py-2 text-slate-500 line-through break-all">
              {d.beforeDeleted ? '(deleted)' : d.before ?? '—'}
            </div>
          </div>
          <div className="flex bg-emerald-50/50">
            <div className="w-8 bg-emerald-100/50 px-2 py-2 text-emerald-400 border-r border-emerald-100 text-right">
              +
            </div>
            <div className="px-4 py-2 text-slate-900 font-bold break-all">
              {d.afterDeleted ? '(removed)' : d.after ?? '—'}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const EVENT_META = {
  opened: { icon: GitPullRequest, tone: 'text-indigo-600', verb: 'opened this request' },
  approved: { icon: CheckCircle2, tone: 'text-emerald-600', verb: 'approved this request' },
  rejected: { icon: XCircle, tone: 'text-rose-600', verb: 'rejected this request' },
};

function ConversationTab({ detail, pending, canComment, onComment }) {
  const [draft, setDraft] = useState('');

  const submit = async () => {
    const body = draft.trim();
    if (!body || pending) return;
    await onComment(body);
    setDraft('');
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {(detail.comments ?? []).map((c) =>
          c.eventType === 'comment' ? (
            <CommentBubble key={c.id} comment={c} />
          ) : (
            <EventRow key={c.id} comment={c} />
          ),
        )}
      </div>

      {canComment ? (
        <div className="border-t border-slate-100 pt-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a comment..."
            className="w-full p-2.5 rounded-lg border border-slate-200 text-sm h-20 resize-none focus:ring-2 focus:ring-indigo-500/20 focus:outline-none bg-white"
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={submit}
              disabled={pending || !draft.trim()}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <MessageSquare size={14} /> Comment
            </button>
          </div>
        </div>
      ) : (
        <div className="border-t border-slate-100 pt-3 text-xs text-slate-400">
          Comments require writer or admin role.
        </div>
      )}
    </div>
  );
}

function CommentBubble({ comment }) {
  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center gap-2 text-xs">
        <span className="font-semibold text-slate-700">{comment.authorName ?? 'unknown'}</span>
        <span className="text-slate-400">{formatTime(comment.createdAt)}</span>
      </div>
      <p className="px-3 py-2 text-sm text-slate-700 whitespace-pre-wrap">{comment.body}</p>
    </div>
  );
}

function EventRow({ comment }) {
  const meta = EVENT_META[comment.eventType] ?? EVENT_META.opened;
  const Icon = meta.icon;
  return (
    <div className="flex gap-2 items-start px-1">
      <Icon size={14} className={`${meta.tone} mt-0.5 shrink-0`} />
      <div className="text-xs text-slate-600">
        <span className="font-semibold text-slate-800">{comment.authorName ?? 'unknown'}</span>{' '}
        {meta.verb}
        <span className="text-slate-400"> · {formatTime(comment.createdAt)}</span>
        {comment.body ? (
          <p className="mt-1 text-slate-700 whitespace-pre-wrap">{comment.body}</p>
        ) : null}
      </div>
    </div>
  );
}

function ActionFooter({ pending, onApprove, onReject }) {
  const [notes, setNotes] = useState('');

  return (
    <div className="border-t border-slate-200 bg-slate-50/50 p-4 space-y-3 shrink-0">
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Add a review note (optional)..."
        className="w-full p-2.5 rounded-lg border border-slate-200 text-sm h-16 resize-none focus:ring-2 focus:ring-indigo-500/20 focus:outline-none bg-white"
      />
      <div className="flex gap-2">
        <button
          onClick={() => onReject(notes)}
          disabled={pending}
          className="flex-1 py-2.5 bg-white border border-rose-200 text-rose-600 rounded-lg text-sm font-bold hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Trash2 size={15} /> Reject
        </button>
        <button
          onClick={() => onApprove(notes)}
          disabled={pending}
          className="flex-1 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <CheckCircle2 size={16} /> {pending ? 'Working...' : 'Approve & apply'}
        </button>
      </div>
    </div>
  );
}

function Label({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
      {children}
    </label>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className="text-sm text-slate-700 mt-1">{value}</p>
    </div>
  );
}
