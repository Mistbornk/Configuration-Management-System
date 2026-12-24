import { useState, useCallback, useEffect } from 'react';
import { fetchChangeRequestDetail, approveChangeRequest, rejectChangeRequest, addChangeRequestComment } from '../../api/changeRequests.js';
import { motion } from 'framer-motion';
import { Clock, AlertTriangle, GitPullRequest, X, Trash2, CheckCircle2 } from 'lucide-react';
import { Badge } from '../ui/index.js';
import { badgeVariant } from '../../lib/badgeVariant.js';
import { SummaryTab, DiffTab } from './RequestTabs.jsx';
import { ConversationTab } from './ConversationTab.jsx';
import { formatTime } from './helpers.js';

export const DRAWER_TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'diff', label: 'Diff' },
  { id: 'conversation', label: 'Conversation' },
];

export function RequestDrawer({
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

  // Resolves to whether the action succeeded; failures are reported here.
  const runAction = useCallback(
    async (action) => {
      setPending(true);
      try {
        setDetail(await action());
        onChanged?.();
        return true;
      } catch (err) {
        setNotification?.(err.message);
        return false;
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

export function DrawerHeader({ detail, onClose }) {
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

export function ActionFooter({ pending, onApprove, onReject }) {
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
