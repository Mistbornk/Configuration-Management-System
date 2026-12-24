import { GitPullRequest, CheckCircle2, XCircle, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { formatTime } from './helpers.js';

export const EVENT_META = {
  opened: { icon: GitPullRequest, tone: 'text-indigo-600', verb: 'opened this request' },
  approved: { icon: CheckCircle2, tone: 'text-emerald-600', verb: 'approved this request' },
  rejected: { icon: XCircle, tone: 'text-rose-600', verb: 'rejected this request' },
};

export function ConversationTab({ detail, pending, canComment, onComment }) {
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

export function CommentBubble({ comment }) {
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

export function EventRow({ comment }) {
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
