import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_CATEGORIES, ALL_PRIORITIES, Complaint } from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';
import { getSlaInfo } from '../utils/storage';

interface AnalyticsViewProps {
  complaints: Complaint[];
  isDark: boolean;
}

const PRIORITY_COLORS: Record<string, string> = {
  Urgent: '#DC2626',
  High: '#D97706',
  Medium: '#1D4ED8',
  Low: '#64748B',
};

function buildMonthlyTrend(complaints: Complaint[]) {
  const buckets = new Map<string, { label: string; sortKey: number; submitted: number; resolved: number }>();

  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    buckets.set(key, {
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      sortKey: d.getTime(),
      submitted: 0,
      resolved: 0,
    });
  }

  for (const c of complaints) {
    const cd = new Date(c.createdAt);
    const cKey = `${cd.getFullYear()}-${cd.getMonth()}`;
    const cb = buckets.get(cKey);
    if (cb) cb.submitted += 1;

    if (c.resolvedAt) {
      const rd = new Date(c.resolvedAt);
      const rKey = `${rd.getFullYear()}-${rd.getMonth()}`;
      const rb = buckets.get(rKey);
      if (rb) rb.resolved += 1;
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .map(({ label, submitted, resolved }) => ({
      month: label,
      submitted,
      resolved,
    }));
}

export function AnalyticsView({ complaints, isDark }: AnalyticsViewProps) {
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F1623' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';
  const tooltipText = isDark ? '#F1F5F9' : '#0F172A';

  const categoryData = ALL_CATEGORIES.map((category) => ({
    name: category.replace(' & ', '/').split(' ')[0],
    fullName: category,
    count: complaints.filter((c) => c.category === category).length,
  }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  const priorityData = ALL_PRIORITIES.map((priority) => ({
    name: priority,
    value: complaints.filter((c) => c.priority === priority).length,
  })).filter((d) => d.value > 0);

  const trendData = buildMonthlyTrend(complaints);

  const departmentMetrics = DEPARTMENTS.map((dept) => {
    const deptItems = complaints.filter((c) => c.departmentId === dept.id);
    const active = deptItems.filter(
      (c) => c.status !== 'Resolved' && c.status !== 'Closed'
    ).length;
    const overdue = deptItems.filter(
      (c) =>
        c.status !== 'Resolved' &&
        c.status !== 'Closed' &&
        getSlaInfo(c).state === 'overdue'
    ).length;
    const resolved = deptItems.filter(
      (c) => c.status === 'Resolved' || c.status === 'Closed'
    );
    const met = resolved.filter((c) => getSlaInfo(c).state === 'met').length;
    const compliance =
      resolved.length > 0 ? `${Math.round((met / resolved.length) * 100)}%` : '—';
    const rated = deptItems.filter((c) => typeof c.rating === 'number');
    const avgRating =
      rated.length > 0
        ? (rated.reduce((acc, c) => acc + (c.rating ?? 0), 0) / rated.length).toFixed(1)
        : '—';

    return {
      ...dept,
      total: deptItems.length,
      active,
      overdue,
      resolvedCount: resolved.length,
      compliance,
      avgRating,
    };
  });

  const ratedAll = complaints.filter((c) => typeof c.rating === 'number');
  const overallSatisfaction =
    ratedAll.length > 0
      ? `${(ratedAll.reduce((acc, c) => acc + (c.rating ?? 0), 0) / ratedAll.length).toFixed(1)} / 5`
      : '—';

  const resolutionRate =
    complaints.length > 0
      ? `${Math.round(
          (complaints.filter((c) => c.status === 'Resolved' || c.status === 'Closed')
            .length /
            complaints.length) *
            100
        )}%`
      : '—';

  const totalVotes = complaints.reduce((acc, c) => acc + c.upvotes, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Analytics & SLA Performance
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Live metrics computed directly from your submitted complaints.
        </p>
      </div>

      <section className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0F1623]">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tickets</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {complaints.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Resolution Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {resolutionRate}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg. Feedback</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {overallSatisfaction}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Student Endorsements</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {totalVotes}
          </p>
        </div>
      </section>

      {complaints.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-[#0F1623]">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No complaint data to visualize yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Submit campus reports to populate monthly trends, priority distribution, and category breakdowns.
          </p>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F1623]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Monthly Submitted vs. Resolved
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Rolling six-month volume from live tickets
              </p>
              <div className="mt-5 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="month" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        color: tooltipText,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="submitted"
                      name="Submitted"
                      stroke="#1D4ED8"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#16A34A"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#0F1623]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Priority Mix
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Share of complaints by urgency tier
              </p>
              <div className="mt-5 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {priorityData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={PRIORITY_COLORS[entry.name] || '#64748B'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        color: tooltipText,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F1623]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Volume by Category
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Distribution of tracked complaints across campus facilities
            </p>
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      color: tooltipText,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Complaints" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Department SLA Scorecard
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-3 pl-6 pr-3">Department</th>
                <th className="px-3 py-3 text-right">SLA Target</th>
                <th className="px-3 py-3 text-right">Active</th>
                <th className="px-3 py-3 text-right">Overdue</th>
                <th className="px-3 py-3 text-right">SLA Met</th>
                <th className="py-3 pl-3 pr-6 text-right">Avg. Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {departmentMetrics.map((dept) => (
                <tr key={dept.id}>
                  <td className="py-3.5 pl-6 pr-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{dept.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{dept.lead}</p>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {dept.slaHours}h
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {dept.active}
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-mono text-xs tabular-nums ${
                      dept.overdue > 0
                        ? 'font-medium text-red-700 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {dept.overdue}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                    {dept.compliance}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {dept.avgRating}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
