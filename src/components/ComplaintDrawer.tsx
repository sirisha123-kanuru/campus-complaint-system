import { useState, FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Printer,
  RotateCcw,
  Send,
  Star,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';
import {
  formatAbsoluteDate,
  formatRelativeTime,
  getDepartmentName,
  getSlaInfo,
} from '../utils/storage';
import { ComplaintImage } from './ComplaintImage';

const PROGRESS_STEPS: { status: ComplaintStatus; label: string }[] = [
  { status: 'Open', label: 'Submitted' },
  { status: 'In Progress', label: 'In Progress' },
  { status: 'Resolved', label: 'Resolved' },
  { status: 'Closed', label: 'Closed' },
];

function getProgressStepIndex(status: ComplaintStatus): number {
  if (status === 'Open') return 0;
  if (status === 'In Progress' || status === 'Escalated') return 1;
  if (status === 'Resolved') return 2;
  return 3;
}

interface ComplaintDrawerProps {
  complaint: Complaint | null;
  role: UserRole;
  voterId: string;
  currentStudentId: string;
  onClose: () => void;
  onToggleUpvote: (id: string) => void;
  onUpdateStatus: (id: string, status: ComplaintStatus, resolutionSummary?: string) => void;
  onUpdatePriority: (id: string, priority: ComplaintPriority) => void;
  onReassignDepartment: (id: string, departmentId: string, assignedTo: string) => void;
  onUpdateAssignee: (id: string, assignedTo: string) => void;
  onAddComment: (id: string, message: string, isInternal: boolean) => void;
  onSubmitFeedback: (id: string, rating: number, comment: string) => void;
  onDeleteComplaint: (id: string) => void;
}

export function ComplaintDrawer({
  complaint,
  role,
  voterId,
  currentStudentId,
  onClose,
  onToggleUpvote,
  onUpdateStatus,
  onUpdatePriority,
  onReassignDepartment,
  onUpdateAssignee,
  onAddComment,
  onSubmitFeedback,
  onDeleteComplaint,
}: ComplaintDrawerProps) {
  const [comment, setComment] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [draftRating, setDraftRating] = useState(5);
  const [draftFeedback, setDraftFeedback] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState('');
  const [assigneeDraft, setAssigneeDraft] = useState('');
  const [showAssigneeInput, setShowAssigneeInput] = useState(false);

  if (!complaint) return null;

  const sla = getSlaInfo(complaint);
  const activeStep = getProgressStepIndex(complaint.status);
  const canManage = role === 'staff' || role === 'admin';
  const canDelete =
    role === 'admin' ||
    (role === 'student' &&
      complaint.studentId === currentStudentId &&
      complaint.status === 'Open');

  const isUpvoted = complaint.upvotedBy.includes(voterId);
  const visibleTimeline = complaint.timeline.filter(
    (entry) => canManage || entry.type !== 'internal'
  );

  const handleCommentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onAddComment(complaint.id, comment.trim(), canManage && isInternal);
    setComment('');
    setIsInternal(false);
  };

  const handleFeedback = (e: FormEvent) => {
    e.preventDefault();
    onSubmitFeedback(complaint.id, draftRating, draftFeedback.trim());
    setDraftFeedback('');
  };

  const handleResolveWithNote = (e: FormEvent) => {
    e.preventDefault();
    onUpdateStatus(complaint.id, 'Resolved', resolutionDraft.trim() || undefined);
    setResolutionDraft('');
  };

  const handleSaveAssignee = (e: FormEvent) => {
    e.preventDefault();
    if (!assigneeDraft.trim()) return;
    onUpdateAssignee(complaint.id, assigneeDraft.trim());
    setAssigneeDraft('');
    setShowAssigneeInput(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="no-print fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        id="printable-ticket-report"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-complaint-title"
        className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0F1623]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {complaint.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{complaint.category}</span>
              <span aria-hidden="true">·</span>
              <span>{complaint.priority} priority</span>
            </div>
            <h2
              id="drawer-complaint-title"
              className="mt-1 text-lg font-semibold leading-snug text-slate-900 dark:text-slate-100"
            >
              {complaint.title}
            </h2>
          </div>

          <div className="no-print flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print ticket report"
              title="Print ticket report"
              className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close complaint details"
              className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <div className="space-y-3 border-b border-slate-200 pb-5 dark:border-slate-800">
            <ol className="grid grid-cols-4 gap-2" aria-label="Resolution progress">
              {PROGRESS_STEPS.map((step, idx) => {
                const isDone =
                  idx < activeStep || (idx === 3 && complaint.status === 'Closed');
                const isCurrent = idx === activeStep && !isDone;
                const isEscalatedStep = idx === 1 && complaint.status === 'Escalated';
                return (
                  <li key={step.status} className="space-y-1.5">
                    <div
                      className={`h-1.5 w-full rounded-full ${
                        isEscalatedStep
                          ? 'bg-red-600 dark:bg-red-500'
                          : isDone || isCurrent
                          ? 'bg-blue-700 dark:bg-blue-500'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                    <div className="flex items-center gap-1 text-[11px] font-medium">
                      {isDone && (
                        <Check className="h-3 w-3 shrink-0 text-blue-700 dark:text-blue-400" />
                      )}
                      <span
                        className={
                          isEscalatedStep
                            ? 'text-red-700 dark:text-red-400'
                            : isDone || isCurrent
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500'
                        }
                      >
                        {isEscalatedStep ? 'Escalated' : step.label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Status: {complaint.status}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                    sla.state === 'overdue'
                      ? 'text-red-700 dark:text-red-400'
                      : sla.state === 'due-soon'
                      ? 'text-amber-700 dark:text-amber-400'
                      : sla.state === 'met'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sla.state === 'overdue' ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : sla.state === 'met' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {sla.label}
                </span>
              </div>

              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleUpvote(complaint.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isUpvoted
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span className="font-mono tabular-nums">{complaint.upvotes}</span>
                  <span>Affected</span>
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteComplaint(complaint.id)}
                    aria-label="Delete complaint"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-red-300 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-800 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Description
            </h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {complaint.description}
            </p>
          </section>

          {complaint.resolutionSummary && (
            <section className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <h3 className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                Official Resolution Summary
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-emerald-900/90 dark:text-emerald-100">
                {complaint.resolutionSummary}
              </p>
            </section>
          )}

          <dl className="grid grid-cols-1 gap-4 border-y border-slate-200 py-5 text-xs sm:grid-cols-2 dark:border-slate-800">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Location</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                {complaint.location}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Department</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                {getDepartmentName(complaint.departmentId)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Reporter</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                {complaint.isAnonymous
                  ? 'Anonymous Student (identity protected)'
                  : `${complaint.submittedBy} · ${complaint.studentId}`}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Assigned Officer</dt>
              <dd className="mt-1 flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                <span>{complaint.assignedTo}</span>
                {canManage && !showAssigneeInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeDraft(complaint.assignedTo);
                      setShowAssigneeInput(true);
                    }}
                    className="no-print text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Change
                  </button>
                )}
              </dd>
              {canManage && showAssigneeInput && (
                <form onSubmit={handleSaveAssignee} className="no-print mt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={assigneeDraft}
                    onChange={(e) => setAssigneeDraft(e.target.value)}
                    placeholder="Officer name"
                    className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-800"
                  >
                    Save
                  </button>
                </form>
              )}
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Submitted</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {formatAbsoluteDate(complaint.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">SLA Deadline</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {formatAbsoluteDate(complaint.slaDueAt)}
              </dd>
            </div>
          </dl>

          {canManage && (
            <section className="no-print space-y-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Admin & Staff Controls ({role === 'admin' ? 'Admin' : 'Staff'})
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block text-xs">
                  <span className="mb-1 block text-slate-500 dark:text-slate-400">
                    Status
                  </span>
                  <select
                    value={complaint.status}
                    onChange={(e) =>
                      onUpdateStatus(complaint.id, e.target.value as ComplaintStatus)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="mb-1 block text-slate-500 dark:text-slate-400">
                    Priority (updates SLA)
                  </span>
                  <select
                    value={complaint.priority}
                    onChange={(e) =>
                      onUpdatePriority(complaint.id, e.target.value as ComplaintPriority)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
                  >
                    {ALL_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="mb-1 block text-slate-500 dark:text-slate-400">
                    Department
                  </span>
                  <select
                    value={complaint.departmentId}
                    onChange={(e) => {
                      const dept = DEPARTMENTS.find((d) => d.id === e.target.value);
                      if (dept) {
                        onReassignDepartment(complaint.id, dept.id, dept.lead);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {complaint.status !== 'Resolved' && complaint.status !== 'Closed' && (
                <form onSubmit={handleResolveWithNote} className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Quick resolve with official summary
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={resolutionDraft}
                      onChange={(e) => setResolutionDraft(e.target.value)}
                      placeholder="e.g., Replaced damaged router uplink and verified signal."
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {complaint.attachments.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Attached Evidence ({complaint.attachments.length})
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {complaint.attachments.map((att) => (
                  <figure
                    key={att.id}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <ComplaintImage
                      src={att.url}
                      alt={att.caption || att.name}
                      className="h-44 w-full object-cover"
                    />
                    <figcaption className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400">
                      {att.caption || att.name}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {(complaint.status === 'Resolved' || complaint.status === 'Closed') && (
            <section className="space-y-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Resolution Feedback
                </h3>
                {role === 'student' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(complaint.id, 'Open')}
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reopen issue
                  </button>
                )}
              </div>

              {complaint.rating ? (
                <div className="space-y-1">
                  <div
                    className="flex items-center gap-1"
                    aria-label={`Rated ${complaint.rating} out of 5`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= complaint.rating!
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                    <span className="ml-1.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {complaint.rating}/5
                    </span>
                  </div>
                  {complaint.feedbackComment && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {complaint.feedbackComment}
                    </p>
                  )}
                </div>
              ) : role === 'student' ? (
                <form onSubmit={handleFeedback} className="no-print space-y-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setDraftRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= draftRating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={draftFeedback}
                    onChange={(e) => setDraftFeedback(e.target.value)}
                    placeholder="Confirm whether the issue was fully resolved..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Submit rating & close
                  </button>
                </form>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Awaiting student confirmation rating.
                </p>
              )}
            </section>
          )}

          <section className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Activity & Audit Log ({visibleTimeline.length})
            </h3>
            <ol className="space-y-4 border-l border-slate-200 pl-4 dark:border-slate-700">
              {visibleTimeline.map((entry) => (
                <li key={entry.id} className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {entry.author}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.role}</span>
                    {entry.type === 'internal' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                          <Lock className="h-3 w-3" />
                          Internal note
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {entry.message}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <form
          onSubmit={handleCommentSubmit}
          className="no-print border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-[#0B0F17]"
        >
          {canManage && (
            <label className="mb-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={isInternal}
                onChange={(e) => setIsInternal(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Post as internal staff note (hidden from students)
            </label>
          )}
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                canManage && isInternal
                  ? 'Add an internal technician or triage note...'
                  : 'Write an update or follow-up comment...'
              }
              className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!comment.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Send className="h-4 w-4" />
              Post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
