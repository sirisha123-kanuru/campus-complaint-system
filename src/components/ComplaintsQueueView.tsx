import { RefObject, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Kanban,
  List,
  RotateCcw,
  Search,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  ALL_PRIORITIES,
  ALL_STATUSES,
  Complaint,
  ComplaintFilters,
  ComplaintStatus,
  PRIORITY_RANK,
  UserRole,
} from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';
import {
  exportComplaintsCsv,
  formatRelativeTime,
  getDepartmentName,
  getSlaInfo,
} from '../utils/storage';

interface ComplaintsQueueViewProps {
  complaints: Complaint[];
  filters: ComplaintFilters;
  onChangeFilters: (next: Partial<ComplaintFilters>) => void;
  onResetFilters: () => void;
  onSelectComplaint: (id: string) => void;
  onToggleUpvote: (id: string) => void;
  onUpdateStatus: (id: string, status: ComplaintStatus) => void;
  onBulkUpdateStatus: (ids: string[], status: ComplaintStatus) => void;
  onBulkDelete: (ids: string[]) => void;
  onOpenSubmit: () => void;
  role: UserRole;
  voterId: string;
  currentStudentId: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const STATUS_STYLE: Record<ComplaintStatus, string> = {
  Open: 'text-blue-700 dark:text-blue-400',
  'In Progress': 'text-amber-700 dark:text-amber-400',
  Escalated: 'text-red-700 dark:text-red-400',
  Resolved: 'text-emerald-700 dark:text-emerald-400',
  Closed: 'text-slate-500 dark:text-slate-400',
};

export function ComplaintsQueueView({
  complaints,
  filters,
  onChangeFilters,
  onResetFilters,
  onSelectComplaint,
  onToggleUpvote,
  onUpdateStatus,
  onBulkUpdateStatus,
  onBulkDelete,
  onOpenSubmit,
  role,
  voterId,
  currentStudentId,
  searchInputRef,
}: ComplaintsQueueViewProps) {
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<ComplaintStatus | null>(null);

  const canManage = role === 'staff' || role === 'admin';

  const filtered = complaints
    .filter((c) => {
      if (viewMode === 'table' && filters.status !== 'All' && c.status !== filters.status)
        return false;
      if (filters.category !== 'All' && c.category !== filters.category) return false;
      if (filters.priority !== 'All' && c.priority !== filters.priority) return false;
      if (filters.departmentId !== 'All' && c.departmentId !== filters.departmentId)
        return false;
      if (filters.onlyMyReports && c.studentId !== currentStudentId) return false;
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        const hay = `${c.id} ${c.title} ${c.description} ${c.location} ${c.category} ${c.assignedTo} ${
          c.isAnonymous ? 'anonymous' : c.submittedBy
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      switch (filters.sortBy) {
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'upvotes':
          return b.upvotes - a.upvotes;
        case 'priority':
          return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        case 'sla':
          return getSlaInfo(a).hoursDelta - getSlaInfo(b).hoursDelta;
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

  const hasActiveFilter =
    (viewMode === 'table' && filters.status !== 'All') ||
    filters.category !== 'All' ||
    filters.priority !== 'All' ||
    filters.departmentId !== 'All' ||
    filters.onlyMyReports ||
    filters.search.trim() !== '';

  const validSelectedIds = selectedIds.filter((id) => filtered.some((c) => c.id === id));
  const allChecked =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectAll = () => {
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((c) => c.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Complaints Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Showing <span className="font-mono tabular-nums">{filtered.length}</span> of{' '}
            <span className="font-mono tabular-nums">{complaints.length}</span> campus tickets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          {role === 'student' && (
            <button
              type="button"
              onClick={() => onChangeFilters({ onlyMyReports: !filters.onlyMyReports })}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                filters.onlyMyReports
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              My reports only
            </button>
          )}
          <button
            type="button"
            onClick={() => exportComplaintsCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {viewMode === 'table' && (
        <div className="flex flex-wrap items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
          {(['All', ...ALL_STATUSES] as (ComplaintStatus | 'All')[]).map((status) => {
            const count =
              status === 'All'
                ? complaints.length
                : complaints.filter((c) => c.status === status).length;
            const active = filters.status === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onChangeFilters({ status })}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span>{status}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ search: e.target.value })}
            placeholder="Search ID, title, or building (/)"
            aria-label="Search complaints"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) =>
            onChangeFilters({
              category: e.target.value as ComplaintFilters['category'],
            })
          }
          aria-label="Filter by category"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 md:col-span-2 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200"
        >
          <option value="All">All categories</option>
          {ALL_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={filters.priority}
          onChange={(e) =>
            onChangeFilters({
              priority: e.target.value as ComplaintFilters['priority'],
            })
          }
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 md:col-span-2 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200"
        >
          <option value="All">All priorities</option>
          {ALL_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={filters.departmentId}
          onChange={(e) => onChangeFilters({ departmentId: e.target.value })}
          aria-label="Filter by department"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 md:col-span-2 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200"
        >
          <option value="All">All departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={filters.sortBy}
          onChange={(e) =>
            onChangeFilters({
              sortBy: e.target.value as ComplaintFilters['sortBy'],
            })
          }
          aria-label="Sort complaints"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 md:col-span-2 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200"
        >
          <option value="newest">Sort: Newest</option>
          <option value="oldest">Sort: Oldest</option>
          <option value="priority">Sort: Priority</option>
          <option value="upvotes">Sort: Most upvoted</option>
          <option value="sla">Sort: SLA urgency</option>
        </select>
      </div>

      {hasActiveFilter && (
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Active filters applied.</span>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            <RotateCcw className="h-3 w-3" />
            Reset filters
          </button>
        </div>
      )}

      {canManage && viewMode === 'table' && validSelectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/40">
          <span className="font-medium text-blue-900 dark:text-blue-200">
            {validSelectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onBulkUpdateStatus(validSelectedIds, 'In Progress');
                setSelectedIds([]);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Mark In Progress
            </button>
            <button
              type="button"
              onClick={() => {
                onBulkUpdateStatus(validSelectedIds, 'Resolved');
                setSelectedIds([]);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400"
            >
              Mark Resolved
            </button>
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  onBulkDelete(validSelectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]">
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {complaints.length === 0
                ? 'No complaints yet'
                : 'No matching complaints found'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {complaints.length === 0
                ? 'Submit your first campus report to start tracking issues, SLAs, and updates.'
                : 'Try clearing your search or filters, or submit a new campus report.'}
            </p>
            <div className="mt-5 flex items-center gap-2">
              {hasActiveFilter && complaints.length > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSubmit}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {complaints.length === 0 ? 'Submit first complaint' : 'New complaint'}
              </button>
            </div>
          </div>
        </div>
      ) : viewMode === 'board' ? (
        <div className="space-y-3">
          {!canManage && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch to Staff or Admin role in the sidebar to drag cards between status columns.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {ALL_STATUSES.map((colStatus) => {
              const colTickets = filtered.filter((c) => c.status === colStatus);
              const isDropTarget = dropColumn === colStatus;
              return (
                <section
                  key={colStatus}
                  onDragOver={(e) => {
                    if (!canManage || !draggedId) return;
                    e.preventDefault();
                    setDropColumn(colStatus);
                  }}
                  onDragLeave={() => setDropColumn((cur) => (cur === colStatus ? null : cur))}
                  onDrop={(e) => {
                    if (!canManage) return;
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain') || draggedId;
                    if (id) onUpdateStatus(id, colStatus);
                    setDraggedId(null);
                    setDropColumn(null);
                  }}
                  className={`flex min-h-[280px] flex-col rounded-xl border p-3 transition-colors ${
                    isDropTarget
                      ? 'border-blue-500 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/20'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0D1320]'
                  }`}
                >
                  <header className="mb-3 flex items-center justify-between px-1">
                    <h2 className={`text-xs font-semibold ${STATUS_STYLE[colStatus]}`}>
                      {colStatus}
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {colTickets.length}
                    </span>
                  </header>

                  <div className="flex-1 space-y-2.5">
                    {colTickets.length === 0 ? (
                      <p className="py-8 text-center text-[11px] text-slate-400 dark:text-slate-500">
                        Empty
                      </p>
                    ) : (
                      colTickets.map((item) => {
                        const sla = getSlaInfo(item);
                        return (
                          <article
                            key={item.id}
                            draggable={canManage}
                            onDragStart={(e) => {
                              setDraggedId(item.id);
                              e.dataTransfer.setData('text/plain', item.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDropColumn(null);
                            }}
                            onClick={() => onSelectComplaint(item.id)}
                            className={`cursor-pointer rounded-lg border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#0F1623] dark:hover:border-slate-600 ${
                              draggedId === item.id ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono font-medium">{item.id}</span>
                              <span>{item.priority}</span>
                            </div>
                            <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-slate-900 dark:text-slate-100">
                              {item.title}
                            </p>
                            <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {item.location}
                            </p>
                            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                              <span
                                className={`font-mono tabular-nums ${
                                  sla.state === 'overdue'
                                    ? 'text-red-700 dark:text-red-400'
                                    : sla.state === 'met'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {sla.label}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                <ThumbsUp className="h-3 w-3" />
                                {item.upvotes}
                              </span>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {canManage && (
                    <th className="w-10 py-3 pl-5 pr-1">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible complaints"
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                    </th>
                  )}
                  <th className={`py-3 pr-3 ${canManage ? 'pl-2' : 'pl-5'}`}>Ticket</th>
                  <th className="px-3 py-3">Issue & Location</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">SLA Target</th>
                  <th className="px-3 py-3 text-right">Votes</th>
                  <th className="py-3 pl-3 pr-5 text-right">Filed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
                {filtered.map((item) => {
                  const sla = getSlaInfo(item);
                  const isChecked = validSelectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectComplaint(item.id)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        isChecked ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      {canManage && (
                        <td
                          className="py-3.5 pl-5 pr-1 align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOne(item.id)}
                            aria-label={`Select ${item.id}`}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                          />
                        </td>
                      )}
                      <td className={`py-3.5 pr-3 align-top ${canManage ? 'pl-2' : 'pl-5'}`}>
                        <div className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {item.id}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.priority}
                        </div>
                      </td>

                      <td className="max-w-md px-3 py-3.5 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getDepartmentName(item.departmentId)}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <span className={`text-xs font-medium ${STATUS_STYLE[item.status]}`}>
                          {item.status}
                        </span>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.assignedTo}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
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
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          ) : sla.state === 'met' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {sla.label}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 text-right align-top">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleUpvote(item.id);
                          }}
                          aria-label={`Upvote ${item.id}`}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            item.upvotedBy.includes(voterId)
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          {item.upvotes}
                        </button>
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right align-top whitespace-nowrap font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(item.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
