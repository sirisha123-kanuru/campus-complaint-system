import { FormEvent, useState } from 'react';
import { ArrowRight, AlertTriangle, CheckCircle2, Clock, Search } from 'lucide-react';
import {
  ALL_CATEGORIES,
  AppView,
  CATEGORY_COMMON_ISSUES,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  UserRole,
} from '../types/complaint';
import { CAMPUS_ASSETS } from '../data/seedComplaints';
import { formatRelativeTime, getDepartmentName, getSlaInfo } from '../utils/storage';
import { ComplaintImage } from './ComplaintImage';

interface OverviewViewProps {
  complaints: Complaint[];
  role: UserRole;
  onSelectComplaint: (id: string) => void;
  onNavigate: (view: AppView, statusFilter?: ComplaintStatus | 'All') => void;
  onReportCategory: (category: ComplaintCategory) => void;
}

export function OverviewView({
  complaints,
  role,
  onSelectComplaint,
  onNavigate,
  onReportCategory,
}: OverviewViewProps) {
  const [trackId, setTrackId] = useState('');
  const [trackError, setTrackError] = useState('');

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = trackId.trim().toUpperCase();
    if (!cleaned) return;
    const match = complaints.find((c) => c.id.toUpperCase() === cleaned);
    if (match) {
      setTrackError('');
      setTrackId('');
      onSelectComplaint(match.id);
    } else {
      setTrackError(`No ticket found with ID "${cleaned}".`);
    }
  };

  const openCount = complaints.filter((c) => c.status === 'Open').length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const escalatedCount = complaints.filter((c) => c.status === 'Escalated').length;
  const resolvedCount = complaints.filter(
    (c) => c.status === 'Resolved' || c.status === 'Closed'
  ).length;

  const overdueList = complaints.filter((c) => {
    const sla = getSlaInfo(c);
    return (
      c.status !== 'Resolved' &&
      c.status !== 'Closed' &&
      (sla.state === 'overdue' || sla.state === 'due-soon' || c.status === 'Escalated')
    );
  });

  const resolvedWithTime = complaints.filter((c) => c.resolvedAt);
  const avgResolutionHours =
    resolvedWithTime.length > 0
      ? Math.round(
          resolvedWithTime.reduce((acc, c) => {
            const diff =
              new Date(c.resolvedAt!).getTime() - new Date(c.createdAt).getTime();
            return acc + diff / 3600000;
          }, 0) / resolvedWithTime.length
        )
      : 0;

  const slaMetCount = resolvedWithTime.filter(
    (c) => getSlaInfo(c).state === 'met'
  ).length;
  const slaCompliance =
    resolvedWithTime.length > 0
      ? `${Math.round((slaMetCount / resolvedWithTime.length) * 100)}% within SLA target`
      : 'No resolved cases yet';

  const recentEvents = complaints
    .flatMap((c) =>
      c.timeline
        .filter((t) => role !== 'student' || t.type !== 'internal')
        .map((t) => ({
          ...t,
          complaintId: c.id,
          complaintTitle: c.title,
        }))
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-[#0F1623]">
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {role === 'student'
                ? 'Student Grievance Portal'
                : role === 'staff'
                ? 'Department Operations Desk'
                : 'Administration Oversight'}
            </p>
            <h1 className="max-w-xl text-balance text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              Track campus issues from first report to verified resolution.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {role === 'student'
                ? 'Report hostel, IT, lab, or safety issues with photo evidence, check for existing open tickets before filing, and follow every update with clear SLA timelines.'
                : 'Prioritize active tickets, prevent SLA breaches, coordinate department dispatches, and audit student feedback ratings from a single queue.'}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Submit a complaint
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('queue', 'All')}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Browse full queue
            </button>
          </div>
        </div>

        <div className="relative min-h-[220px] overflow-hidden lg:col-span-5 lg:min-h-0">
          <ComplaintImage
            src={CAMPUS_ASSETS.banner}
            alt="University campus building entrance"
            className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-4 left-5 right-5 text-xs text-white/95">
            <span className="font-medium">Live workspace</span>
            <span className="mx-1.5 opacity-70">·</span>
            <span className="font-mono tabular-nums">{complaints.length} tracked records</span>
          </div>
        </div>
      </section>

      <section
        aria-label="Quick ticket lookup"
        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#0F1623]"
      >
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Track a Ticket
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter a reference ID (for example <span className="font-mono">CMP-1001</span>) to view live progress.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <form onSubmit={handleTrackSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={trackId}
                onChange={(e) => {
                  setTrackId(e.target.value);
                  if (trackError) setTrackError('');
                }}
                placeholder="CMP-1001"
                aria-label="Ticket reference ID"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Look up
            </button>
          </form>
          {trackError && (
            <p className="mt-1.5 text-xs text-red-700 dark:text-red-400">{trackError}</p>
          )}
        </div>
      </section>

      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]"
      >
        <button
          type="button"
          onClick={() => onNavigate('queue', 'Open')}
          className="p-5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open & Triaging</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {openCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {inProgressCount} in progress
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('queue', 'Escalated')}
          className="p-5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Escalated</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {escalatedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {overdueList.length} requiring attention
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('queue', 'Resolved')}
          className="p-5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Resolved & Closed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {resolvedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {slaCompliance}
          </p>
        </button>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg. Resolution</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {resolvedWithTime.length > 0 ? `${avgResolutionHours}h` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {resolvedWithTime.length > 0
              ? `Across ${resolvedWithTime.length} completed cases`
              : 'Awaiting completed tickets'}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Attention Queue
            </h2>
            {complaints.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('queue', 'All')}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                View all tickets
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]">
            {complaints.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No complaints submitted yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Add a new campus complaint to track SLA deadlines, routing, and updates here.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Submit first complaint
                </button>
              </div>
            ) : overdueList.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  All active tickets are within SLA
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  No complaints are currently overdue or escalated.
                </p>
              </div>
            ) : (
              overdueList.map((item) => {
                const sla = getSlaInfo(item);
                const isOverdue = sla.state === 'overdue' || item.status === 'Escalated';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectComplaint(item.id)}
                    className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                          {item.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getDepartmentName(item.departmentId)}</span>
                      </div>
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.location}
                      </p>
                    </div>

                    <div
                      className={`flex shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                        isOverdue
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isOverdue ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      <span className="font-mono tabular-nums">{sla.label}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Updates
            </h2>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]">
            {recentEvents.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No activity yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Submissions, comments, and status updates will appear here.
                </p>
              </div>
            ) : (
              recentEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectComplaint(ev.complaintId)}
                  className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      <strong className="font-medium text-slate-800 dark:text-slate-200">
                        {ev.author}
                      </strong>{' '}
                      on{' '}
                      <span className="font-mono">{ev.complaintId}</span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {formatRelativeTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {ev.message}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Complaint Categories
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select a category to report an issue
          </span>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]">
          {ALL_CATEGORIES.map((category, idx) => {
            const count = complaints.filter((c) => c.category === category).length;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onReportCategory(category)}
                className="flex items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate">{category}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {CATEGORY_COMMON_ISSUES[category].join(' · ')}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
