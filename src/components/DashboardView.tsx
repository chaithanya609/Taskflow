import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  ListTodo,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Task, TaskStats } from '../types';

interface DashboardViewProps {
  stats: TaskStats | null;
  loading: boolean;
  darkMode: boolean;
  onCreateTask: () => void;
  onOpenTasks: (presetStatus?: string) => void;
  onToggleTaskComplete: (task: Task) => void;
  onEditTask: (task: Task) => void;
}

const STATUS_COLORS = {
  Pending: '#64748B',
  'In Progress': '#2563EB',
  Completed: '#16A34A',
};

const PRIORITY_COLORS: Record<string, string> = {
  High: '#DC2626',
  Medium: '#D97706',
  Low: '#2563EB',
};

function formatShortDate(iso: string | null): string {
  if (!iso) return 'No due date';
  const today = new Date().toISOString().slice(0, 10);
  if (iso === today) return 'Today';
  const parsed = new Date(`${iso}T00:00:00`);
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function DashboardView({
  stats,
  loading,
  darkMode,
  onCreateTask,
  onOpenTasks,
  onToggleTaskComplete,
  onEditTask,
}: DashboardViewProps) {
  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          <div className="lg:col-span-4 h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      </div>
    );
  }

  const data: TaskStats = stats || {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    highPriority: 0,
    completionRate: 0,
    byCategory: [],
    byPriority: [
      { priority: 'High', count: 0, pending: 0 },
      { priority: 'Medium', count: 0, pending: 0 },
      { priority: 'Low', count: 0, pending: 0 },
    ],
    weeklyActivity: [],
    upcomingDue: [],
  };

  const statusDistribution = [
    { name: 'Pending', value: data.pending, color: STATUS_COLORS.Pending },
    { name: 'In Progress', value: data.inProgress, color: STATUS_COLORS['In Progress'] },
    { name: 'Completed', value: data.completed, color: STATUS_COLORS.Completed },
  ].filter((d) => d.value > 0);

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F1F5F9' : '#0F172A';
  const todayStr = new Date().toISOString().slice(0, 10);

  const kpis = [
    {
      label: 'Total Tasks',
      value: data.total,
      icon: ListTodo,
      tone: 'text-slate-900 dark:text-slate-100',
      sub: 'All categories',
      filter: 'All',
    },
    {
      label: 'Pending',
      value: data.pending,
      icon: Clock,
      tone: 'text-slate-900 dark:text-slate-100',
      sub: 'Ready to start',
      filter: 'Pending',
    },
    {
      label: 'In Progress',
      value: data.inProgress,
      icon: TrendingUp,
      tone: 'text-blue-600 dark:text-blue-400',
      sub: 'Active work',
      filter: 'In Progress',
    },
    {
      label: 'Completed',
      value: data.completed,
      icon: CheckCircle2,
      tone: 'text-emerald-600 dark:text-emerald-400',
      sub: `${data.completionRate}% done`,
      filter: 'Completed',
    },
    {
      label: 'Overdue',
      value: data.overdue,
      icon: AlertTriangle,
      tone: data.overdue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100',
      sub: data.overdue > 0 ? 'Needs attention' : 'On schedule',
      filter: 'Overdue',
    },
    {
      label: 'High Priority',
      value: data.highPriority,
      icon: Flag,
      tone: data.highPriority > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100',
      sub: 'Open urgent items',
      filter: 'All',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live progress, category balance, and upcoming deadlines across your workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenTasks('All')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Open task workspace</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onOpenTasks(item.filter)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{item.label}</span>
                <Icon className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
              </div>
              <div className={`mt-3 font-display text-2xl font-semibold tabular-nums ${item.tone}`}>
                {item.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {item.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Completion progress strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Overall Completion Rate
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {data.completed} of {data.total} tasks completed · {data.inProgress} in progress · {data.pending} pending
            </p>
          </div>
          <span className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {data.completionRate}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
          {data.total > 0 && (
            <>
              <div
                style={{ width: `${(data.completed / data.total) * 100}%` }}
                className="h-full bg-emerald-600 transition-all duration-300"
              />
              <div
                style={{ width: `${(data.inProgress / data.total) * 100}%` }}
                className="h-full bg-blue-600 transition-all duration-300"
              />
            </>
          )}
        </div>
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                7-Day Task Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tasks created versus completed each day
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-blue-600" />
                Created
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-emerald-600" />
                Completed
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisColor, fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisColor, fontSize: 12 }}
                  width={28}
                />
                <Tooltip
                  cursor={{ fill: darkMode ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 8,
                    color: tooltipText,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="created" name="Created" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="completed" name="Completed" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Status Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Distribution of current tasks
          </p>

          {statusDistribution.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No tasks recorded yet.
              </p>
              <button
                type="button"
                onClick={onCreateTask}
                className="mt-3 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Create First Task
              </button>
            </div>
          ) : (
            <>
              <div className="h-48 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: 8,
                        color: tooltipText,
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-auto pt-3 space-y-2 border-t border-slate-100 dark:border-slate-800">
                {[
                  { name: 'Pending', value: data.pending, color: STATUS_COLORS.Pending },
                  { name: 'In Progress', value: data.inProgress, color: STATUS_COLORS['In Progress'] },
                  { name: 'Completed', value: data.completed, color: STATUS_COLORS.Completed },
                ].map((row) => (
                  <div key={row.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400">
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom row: Categories, Priority & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            By Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Task volume and completion by area
          </p>
          {data.byCategory.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Categories appear once tasks are added.
            </p>
          ) : (
            <div className="space-y-4">
              {data.byCategory.map((cat) => {
                const pct = cat.total > 0 ? Math.round((cat.completed / cat.total) * 100) : 0;
                return (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cat.category}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {cat.completed}/{cat.total} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Priority Load
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Open versus total per priority
          </p>
          <div className="space-y-4">
            {data.byPriority.map((item) => {
              const color = PRIORITY_COLORS[item.priority] || '#64748B';
              const ratio = data.total > 0 ? Math.round((item.count / data.total) * 100) : 0;
              return (
                <div key={item.priority}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.priority} Priority
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.pending} open / {item.count}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${ratio}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upcoming &amp; Overdue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Next open deadlines sorted by date
              </p>
            </div>
          </div>
          {data.upcomingDue.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No upcoming due dates. You are all caught up.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingDue.map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayStr);
                return (
                  <div
                    key={task.taskId}
                    className="py-3 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <input
                      type="checkbox"
                      checked={task.status === 'Completed'}
                      onChange={() => onToggleTaskComplete(task)}
                      aria-label={`Mark "${task.title}" as completed`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="min-w-0 flex-1 text-left group"
                    >
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {task.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span className={isOverdue ? 'text-red-600 dark:text-red-400 font-medium tabular-nums' : 'tabular-nums'}>
                          {isOverdue ? `Overdue (${formatShortDate(task.dueDate)})` : `Due ${formatShortDate(task.dueDate)}`}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
