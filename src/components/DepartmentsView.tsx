import { ChangeEvent, useState } from 'react';
import { ArrowRight, Download, Trash2, Upload } from 'lucide-react';
import { Complaint } from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';
import { exportComplaintsJson, getSlaInfo } from '../utils/storage';

interface DepartmentsViewProps {
  complaints: Complaint[];
  onFilterByDepartment: (departmentId: string) => void;
  onImportComplaints: (imported: Complaint[]) => void;
  onClearAllData: () => void;
}

export function DepartmentsView({
  complaints,
  onFilterByDepartment,
  onImportComplaints,
  onClearAllData,
}: DepartmentsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed) && parsed.every((item) => item && item.id && item.title)) {
          onImportComplaints(parsed as Complaint[]);
        }
      } catch {
        // Ignore malformed files
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Departments & Data Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Campus units responsible for resolving complaints, SLA targets, and local backup controls.
        </p>
      </div>

      <section className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]">
        {DEPARTMENTS.map((dept) => {
          const items = complaints.filter((c) => c.departmentId === dept.id);
          const active = items.filter(
            (c) => c.status !== 'Resolved' && c.status !== 'Closed'
          ).length;
          const overdue = items.filter(
            (c) =>
              c.status !== 'Resolved' &&
              c.status !== 'Closed' &&
              getSlaInfo(c).state === 'overdue'
          ).length;
          const resolved = items.filter(
            (c) => c.status === 'Resolved' || c.status === 'Closed'
          ).length;

          return (
            <div
              key={dept.id}
              className="flex flex-col justify-between gap-4 p-6 md:flex-row md:items-center"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {dept.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>Lead: {dept.lead}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dept.building}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{dept.email}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Handles: {dept.categories.join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-5 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Active</p>
                    <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {active}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Overdue</p>
                    <p
                      className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                        overdue > 0
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {overdue}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Resolved</p>
                    <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {resolved}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">SLA</p>
                    <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {dept.slaHours}h
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onFilterByDepartment(dept.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  View queue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F1623]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Server Storage & Real-Time Backup
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          All complaints, comments, ratings, and photo evidence are saved on the live CampusDesk server and synced across every connected browser tab in real time. Export a JSON backup anytime or clear all records to start fresh.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportComplaintsJson(complaints)}
            disabled={complaints.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON backup
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5" />
            Restore JSON backup
            <input
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="sr-only"
            />
          </label>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={complaints.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500"
              >
                Confirm clear ({complaints.length})
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
