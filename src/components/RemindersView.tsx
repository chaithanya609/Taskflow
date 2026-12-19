import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import type { Task, TaskStatus } from '../types';

interface RemindersViewProps {
  tasks: Task[];
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onUpdateStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onCreateTask: (preset?: { dueDate?: string | null }) => void;
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return 'No due date';
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function RemindersView({
  tasks,
  onEditTask,
  onDeleteTask,
  onUpdateStatus,
  onCreateTask,
}: RemindersViewProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const openTasks = tasks.filter((t) => t.status !== 'Completed');
  const overdue = openTasks
    .filter((t) => t.dueDate && t.dueDate < todayStr)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1));
  const dueToday = openTasks.filter((t) => t.dueDate === todayStr);
  const highPriority = openTasks.filter(
    (t) =>
      t.priority === 'High' &&
      !(t.dueDate && t.dueDate <= todayStr)
  );

  function renderGroup(
    title: string,
    subtitle: string,
    items: Task[],
    tone: 'danger' | 'accent' | 'amber',
    emptyText: string
  ) {
    const headingTone =
      tone === 'danger'
        ? 'text-red-600 dark:text-red-400'
        : tone === 'amber'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-indigo-600 dark:text-indigo-400';

    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className={`text-sm font-semibold ${headingTone}`}>
              {title} ({items.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {emptyText}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((task) => (
              <div
                key={task.taskId}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                  >
                    {task.title}
                  </button>
                  {task.description && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {task.description}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{task.category}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        task.priority === 'High'
                          ? 'text-red-600 dark:text-red-400 font-medium'
                          : task.priority === 'Medium'
                            ? 'text-amber-600 dark:text-amber-400 font-medium'
                            : 'text-slate-600 dark:text-slate-400'
                      }
                    >
                      {task.priority} priority
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Due {formatDateLabel(task.dueDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{task.status}</span>
                  </div>
                </div>

                {/* Quick one-click status controls inspired by Reference 2 */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {task.status !== 'Pending' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(task.taskId, 'Pending')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Pending</span>
                    </button>
                  )}
                  {task.status !== 'In Progress' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(task.taskId, 'In Progress')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>In Progress</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(task.taskId, 'Completed')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Complete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label={`Edit ${task.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="rounded-lg border border-red-200 dark:border-red-900/60 p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Stay ahead of overdue items, today&apos;s deadlines, and high-priority open tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onCreateTask({ dueDate: todayStr })}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Schedule for Today
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue</div>
            <div className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {overdue.length}
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shrink-0">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Due Today</div>
            <div className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {dueToday.length}
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 shrink-0">
            <Flag className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">High Priority Open</div>
            <div className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {highPriority.length}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {renderGroup(
          'Overdue Tasks',
          'Tasks past their due date that still need action',
          overdue,
          'danger',
          'No overdue tasks. Great job staying on schedule.'
        )}
        {renderGroup(
          'Due Today',
          'Items scheduled for completion today',
          dueToday,
          'accent',
          'Nothing else due today.'
        )}
        {renderGroup(
          'Upcoming High Priority',
          'High-priority open tasks coming up next',
          highPriority,
          'amber',
          'No upcoming high-priority items.'
        )}
      </div>
    </div>
  );
}
