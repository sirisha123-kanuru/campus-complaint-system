import { useState } from 'react';
import { ArrowRight, MapPin, Plus } from 'lucide-react';
import { Complaint, ComplaintCategory } from '../types/complaint';
import { computeZoneStats } from '../utils/campusZones';
import { formatRelativeTime, getSlaInfo } from '../utils/storage';

interface CampusMapViewProps {
  complaints: Complaint[];
  onSelectComplaint: (id: string) => void;
  onReportInZone: (location: string, category: ComplaintCategory) => void;
  onFilterByZone: (keyword: string) => void;
}

export function CampusMapView({
  complaints,
  onSelectComplaint,
  onReportInZone,
  onFilterByZone,
}: CampusMapViewProps) {
  const zoneStats = computeZoneStats(complaints);
  const [selectedZoneId, setSelectedZoneId] = useState<string>(zoneStats[0].zone.id);
  const activeStats =
    zoneStats.find((s) => s.zone.id === selectedZoneId) ?? zoneStats[0];

  const getZoneFill = (openCount: number, overdueCount: number, isSelected: boolean) => {
    if (overdueCount > 0) {
      return isSelected
        ? 'fill-red-100 stroke-red-600 dark:fill-red-950/70 dark:stroke-red-400'
        : 'fill-red-50 stroke-red-300 dark:fill-red-950/40 dark:stroke-red-800';
    }
    if (openCount > 0) {
      return isSelected
        ? 'fill-blue-100 stroke-blue-700 dark:fill-blue-950/70 dark:stroke-blue-400'
        : 'fill-blue-50 stroke-blue-300 dark:fill-blue-950/40 dark:stroke-blue-800';
    }
    return isSelected
      ? 'fill-slate-100 stroke-slate-900 dark:fill-slate-800 dark:stroke-slate-300'
      : 'fill-white stroke-slate-300 dark:fill-[#0F1623] dark:stroke-slate-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Campus Zone Map
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select any building to inspect live tickets or file a location-tagged complaint.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900" />
            Clear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-blue-400 bg-blue-100 dark:border-blue-500 dark:bg-blue-950" />
            Active issues
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-red-400 bg-red-100 dark:border-red-500 dark:bg-red-950" />
            Overdue / Escalated
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 lg:col-span-8 dark:border-slate-800 dark:bg-[#0D1320]">
          <svg
            viewBox="0 0 800 440"
            className="h-auto w-full select-none"
            role="group"
            aria-label="Interactive campus building schematic map"
          >
            {/* Walkways */}
            <line
              x1="217"
              y1="100"
              x2="295"
              y2="100"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="10"
            />
            <line
              x1="505"
              y1="100"
              x2="583"
              y2="100"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="10"
            />
            <line
              x1="217"
              y1="194"
              x2="295"
              y2="194"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="10"
            />
            <line
              x1="505"
              y1="194"
              x2="583"
              y2="194"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="10"
            />
            <line
              x1="400"
              y1="108"
              x2="400"
              y2="382"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="12"
            />
            <line
              x1="130"
              y1="156"
              x2="130"
              y2="205"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="8"
            />
            <line
              x1="670"
              y1="156"
              x2="670"
              y2="205"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="8"
            />

            {zoneStats.map(({ zone, openCount, overdueCount }) => {
              const isSelected = zone.id === selectedZoneId;
              const cx = zone.x + zone.w / 2;
              const cy = zone.y + zone.h / 2;
              return (
                <g
                  key={zone.id}
                  onClick={() => setSelectedZoneId(zone.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedZoneId(zone.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${zone.name}: ${openCount} open, ${overdueCount} overdue`}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx="10"
                    strokeWidth={isSelected ? '2.5' : '1.5'}
                    className={`transition-colors ${getZoneFill(
                      openCount,
                      overdueCount,
                      isSelected
                    )}`}
                  />
                  <text
                    x={cx}
                    y={cy - (zone.h > 50 ? 4 : -4)}
                    textAnchor="middle"
                    className="fill-slate-900 text-[13px] font-semibold dark:fill-slate-100"
                  >
                    {zone.shortLabel}
                  </text>
                  {zone.h > 50 && (
                    <text
                      x={cx}
                      y={cy + 16}
                      textAnchor="middle"
                      className={`text-[11px] font-medium ${
                        overdueCount > 0
                          ? 'fill-red-700 dark:fill-red-300'
                          : openCount > 0
                          ? 'fill-blue-700 dark:fill-blue-300'
                          : 'fill-slate-500 dark:fill-slate-400'
                      }`}
                    >
                      {openCount === 0
                        ? '0 active'
                        : overdueCount > 0
                        ? `${openCount} active · ${overdueCount} overdue`
                        : `${openCount} active`}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <aside className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-[#0F1623]">
          <div className="space-y-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                Selected building
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                {activeStats.zone.name}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 border-y border-slate-200 py-4 text-xs dark:border-slate-800">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Active</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {activeStats.openCount}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Overdue</p>
                <p
                  className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                    activeStats.overdueCount > 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {activeStats.overdueCount}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Resolved</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {activeStats.resolvedCount}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Zone Tickets ({activeStats.tickets.length})
              </h3>
              {activeStats.tickets.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                  No complaints logged for {activeStats.zone.name} yet.
                </p>
              ) : (
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {activeStats.tickets.slice(0, 5).map((ticket) => {
                    const sla = getSlaInfo(ticket);
                    return (
                      <button
                        key={ticket.id}
                        type="button"
                        onClick={() => onSelectComplaint(ticket.id)}
                        className="block w-full py-2.5 text-left transition-colors hover:opacity-80"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{ticket.id} · {ticket.status}</span>
                          <span className="font-mono tabular-nums">
                            {formatRelativeTime(ticket.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {ticket.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {sla.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={() =>
                onReportInZone(
                  activeStats.zone.defaultLocation,
                  activeStats.zone.defaultCategory
                )
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Report issue here
            </button>
            {activeStats.tickets.length > 0 && (
              <button
                type="button"
                onClick={() => onFilterByZone(activeStats.zone.keywords[0])}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Open in queue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
