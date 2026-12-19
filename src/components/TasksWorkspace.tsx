import {
  AlertTriangle,
  ArrowUpDown,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Kanban,
  List,
  ListTodo,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { type DragEvent, type FormEvent, useMemo, useState } from 'react';
import type {
  Task,
  TaskFilters,
  TaskPriority,
  TaskStats,
  TaskStatus,
  TaskViewMode,
} from '../types';

interface TasksWorkspaceProps {
  tasks: Task[];
  stats: TaskStats | null;
  categories: string[];
  filters: TaskFilters;
  viewMode: TaskViewMode;
  loading: boolean;
  onChangeViewMode: (mode: TaskViewMode) => void;
  onChangeFilters: (next: Partial<TaskFilters>) => void;
  onResetFilters: () => void;
  onCreateTask: (preset?: { status?: TaskStatus; dueDate?: string | null }) => void;
  onQuickCreateTask: (payload: {
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
  }) => Promise<void>;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onUpdateTaskQuick: (
    taskId: string,
    patch: Partial<{ status: TaskStatus; priority: TaskPriority }>
  ) => Promise<void>;
}

const BOARD_COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  barColor: string;
  trackColor: string;
  progress: number;
}> = [
  {
    status: 'Pending',
    title: 'To do List',
    barColor: 'bg-slate-900 dark:bg-slate-200',
    trackColor: 'bg-slate-200 dark:bg-slate-700',
    progress: 25,
  },
  {
    status: 'In Progress',
    title: 'In Progress',
    barColor: 'bg-indigo-600 dark:bg-indigo-500',
    trackColor: 'bg-indigo-100 dark:bg-indigo-950/60',
    progress: 65,
  },
  {
    status: 'Completed',
    title: 'Done',
    barColor: 'bg-emerald-600 dark:bg-emerald-500',
    trackColor: 'bg-emerald-100 dark:bg-emerald-950/60',
    progress: 100,
  },
];

const PAGE_SIZE = 8;

function prioritySelectStyle(priority: TaskPriority): string {
  if (priority === 'High') {
    return 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60';
  }
  if (priority === 'Medium') {
    return 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

function statusSelectStyle(status: TaskStatus): string {
  if (status === 'Completed') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60';
  }
  if (status === 'In Progress') {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/60';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

function formatDueDate(iso: string | null): string {
  if (!iso) return 'No date';
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function TasksWorkspace({
  tasks,
  stats,
  categories,
  filters,
  viewMode,
  loading,
  onChangeViewMode,
  onChangeFilters,
  onResetFilters,
  onCreateTask,
  onQuickCreateTask,
  onEditTask,
  onDeleteTask,
  onUpdateTaskQuick,
}: TasksWorkspaceProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState(categories[0] || 'General');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('Medium');
  const [quickDueDate, setQuickDueDate] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [page, setPage] = useState(1);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayIso, setSelectedDayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const todayStr = new Date().toISOString().slice(0, 10);

  const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = tasks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ date: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ date: iso, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null, day: null });
    }
    return cells;
  }, [calendarMonth]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const list = map.get(task.dueDate) || [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    return map;
  }, [tasks]);

  const todayTasks = useMemo(() => {
    const scheduledToday = tasks.filter((t) => t.dueDate === todayStr);
    if (scheduledToday.length > 0) return scheduledToday;
    return tasks.filter((t) => t.status !== 'Completed').slice(0, 4);
  }, [tasks, todayStr]);

  const selectedDayTasks = tasksByDate.get(selectedDayIso) || [];

  const activeFilterCount = [
    filters.status !== 'All',
    filters.priority !== 'All',
    filters.category !== 'All',
    filters.search.trim().length > 0,
  ].filter(Boolean).length;

  function handleDragStart(e: DragEvent, taskId: string) {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  }

  async function handleDrop(e: DragEvent, targetStatus: TaskStatus) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDragOverColumn(null);
    setDraggedTaskId(null);
    if (!taskId) return;
    const task = tasks.find((t) => t.taskId === taskId);
    if (!task || task.status === targetStatus) return;
    await onUpdateTaskQuick(taskId, { status: targetStatus });
  }

  async function handleQuickAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setQuickSaving(true);
    try {
      await onQuickCreateTask({
        title: quickTitle.trim(),
        description: '',
        category: quickCategory,
        priority: quickPriority,
        status: 'Pending',
        dueDate: quickDueDate || null,
      });
      setQuickTitle('');
      setQuickDueDate('');
      setShowQuickCreate(false);
    } finally {
      setQuickSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page title row (Taskly style) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            My Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage daily, weekly, and upcoming tasks across list, board, and calendar views.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowQuickCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Quick Add</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              showFilters || activeFilterCount > 0
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateTask()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Create Task panel (inspired by Reference 2) */}
      {showQuickCreate && (
        <form
          onSubmit={handleQuickAddSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Task title
            </label>
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Write a task title..."
              autoFocus
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              value={quickCategory}
              onChange={(e) => setQuickCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Priority
            </label>
            <select
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Due date
            </label>
            <input
              type="date"
              value={quickDueDate}
              onChange={(e) => setQuickDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-indigo-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={quickSaving}
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {quickSaving ? 'Adding...' : 'Add'}
            </button>
            <button
              type="button"
              onClick={() => setShowQuickCreate(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Horizontal KPI Cards with tinted icon squares (Taskly + Reference 2) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0">
              <ListTodo className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</div>
              <div className="mt-0.5 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats?.total ?? tasks.length}
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {categories.length} categories
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</div>
              <div className="mt-0.5 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats?.inProgress ?? tasks.filter((t) => t.status === 'In Progress').length}
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats?.pending ?? tasks.filter((t) => t.status === 'Pending').length} pending in queue
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Tasks</div>
              <div className="mt-0.5 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats?.completed ?? tasks.filter((t) => t.status === 'Completed').length}
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats?.completionRate ?? 0}% completion rate
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue Tasks</div>
              <div
                className={`mt-0.5 font-display text-2xl font-semibold tabular-nums ${
                  (stats?.overdue ?? 0) > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {stats?.overdue ?? 0}
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            {(stats?.overdue ?? 0) > 0 ? 'Needs attention soon' : 'No overdue tasks'}
          </div>
        </div>
      </div>

      {/* View switcher underlined tabs + quick status filter buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-6" role="tablist" aria-label="Task view mode">
          {[
            { id: 'list' as const, label: 'List View', icon: List },
            { id: 'board' as const, label: 'Board', icon: Kanban },
            { id: 'calendar' as const, label: 'Calendar', icon: CalendarIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeViewMode(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Clean segmented status filter pills (interactive buttons) */}
        <div className="pb-2.5 flex items-center gap-1 overflow-x-auto">
          {['All', 'Pending', 'In Progress', 'Completed'].map((st) => {
            const active = filters.status === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  onChangeFilters({ status: st });
                  setPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {st === 'All' ? 'All Tasks' : st}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable Filter Toolbar */}
      {showFilters && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="md:col-span-4 relative">
            <Search className="pointer-events-none h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => {
                onChangeFilters({ search: e.target.value });
                setPage(1);
              }}
              placeholder="Search title, description, or category..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => {
                onChangeFilters({ status: e.target.value });
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by priority"
              value={filters.priority}
              onChange={(e) => {
                onChangeFilters({ priority: e.target.value });
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => {
                onChangeFilters({ category: e.target.value });
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <select
              aria-label="Sort tasks"
              value={filters.sortBy}
              onChange={(e) =>
                onChangeFilters({
                  sortBy: e.target.value as TaskFilters['sortBy'],
                })
              }
              className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:outline-none"
            >
              <option value="createdAt">Created</option>
              <option value="dueDate">Due Date</option>
              <option value="priority">Priority</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc',
                })
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={`Sort direction: ${filters.sortOrder === 'asc' ? 'ascending' : 'descending'}`}
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>

          {activeFilterCount > 0 && (
            <div className="md:col-span-12 flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'} active
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetFilters();
                  setPage(1);
                }}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Reset all filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      {loading && tasks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : viewMode === 'list' ? (
        /* ================= LIST VIEW (Taskly Table Style) ================= */
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {tasks.length === 0 ? (
              <div className="p-12 text-center">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  No tasks match your view
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {activeFilterCount > 0
                    ? 'Clear your active filters or create a new task.'
                    : 'Create your first task to start tracking deadlines and progress.'}
                </p>
                <div className="mt-5 flex items-center justify-center gap-3">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Clear Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onCreateTask()}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    Create Task
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 pl-5 pr-3 w-10">
                        <span className="sr-only">Done</span>
                      </th>
                      <th className="py-3.5 px-3">Task Name</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Category</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Priority</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Due Date</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                      <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {paginatedTasks.map((task) => {
                      const isOverdue =
                        task.status !== 'Completed' &&
                        Boolean(task.dueDate && task.dueDate < todayStr);
                      return (
                        <tr
                          key={task.taskId}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-3 align-middle">
                            <input
                              type="checkbox"
                              checked={task.status === 'Completed'}
                              onChange={() =>
                                onUpdateTaskQuick(task.taskId, {
                                  status: task.status === 'Completed' ? 'Pending' : 'Completed',
                                })
                              }
                              aria-label={`Toggle completion for ${task.title}`}
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-600 cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-3 min-w-[240px]">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              className="text-left group"
                            >
                              <div
                                className={`font-medium transition-colors ${
                                  task.status === 'Completed'
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                                }`}
                              >
                                {task.title}
                              </div>
                              {task.description && (
                                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                  {task.description}
                                </div>
                              )}
                            </button>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {task.category}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <select
                              aria-label={`Priority for ${task.title}`}
                              value={task.priority}
                              onChange={(e) =>
                                onUpdateTaskQuick(task.taskId, {
                                  priority: e.target.value as TaskPriority,
                                })
                              }
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer focus:outline-none ${prioritySelectStyle(
                                task.priority
                              )}`}
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs tabular-nums ${
                                isOverdue
                                  ? 'font-medium text-red-600 dark:text-red-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <CalendarIcon className="h-3.5 w-3.5 shrink-0 opacity-70" />
                              {formatDueDate(task.dueDate)}
                              {isOverdue ? ' · Overdue' : ''}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                onUpdateTaskQuick(task.taskId, {
                                  status: e.target.value as TaskStatus,
                                })
                              }
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer focus:outline-none ${statusSelectStyle(
                                task.status
                              )}`}
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditTask(task)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                aria-label={`Edit ${task.title}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTask(task)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                aria-label={`Delete ${task.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Taskly pagination footer */}
          {tasks.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1} to{' '}
                {Math.min(safePage * PAGE_SIZE, tasks.length)} of {tasks.length} entries
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const p = idx + 1;
                  const active = p === safePage;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`h-7 min-w-[28px] rounded-lg px-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {String(p).padStart(2, '0')}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'board' ? (
        /* ================= BOARD VIEW + Right Mini Calendar & Today's Tasks (Reference 1!) ================= */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            {BOARD_COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col.status);
              const isDropActive = dragOverColumn === col.status;
              return (
                <div
                  key={col.status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverColumn(col.status);
                  }}
                  onDragLeave={() => setDragOverColumn(null)}
                  onDrop={(e) => handleDrop(e, col.status)}
                  className={`rounded-xl border p-3.5 transition-colors min-h-[380px] ${
                    isDropActive
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3.5 px-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {col.title}
                      </h3>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {colTasks.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateTask({ status: col.status })}
                      className="rounded-lg p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                      aria-label={`Add task to ${col.title}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {colTasks.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        Drag a task here or click +
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const isOverdue =
                          task.status !== 'Completed' &&
                          Boolean(task.dueDate && task.dueDate < todayStr);
                        return (
                          <article
                            key={task.taskId}
                            draggable
                            onDragStart={(e) => handleDragStart(e, task.taskId)}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onEditTask(task)}
                                className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                              >
                                {task.title}
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                  aria-label={`Edit ${task.title}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task)}
                                  className="rounded p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                                  aria-label={`Delete ${task.title}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {task.description && (
                              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                                {task.description}
                              </p>
                            )}

                            <div className="mt-4">
                              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                                <span>{task.category}</span>
                                <span className="tabular-nums font-medium">
                                  Progress {col.progress}%
                                </span>
                              </div>
                              <div className={`h-1.5 w-full rounded-full overflow-hidden ${col.trackColor}`}>
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${col.barColor}`}
                                  style={{ width: `${col.progress}%` }}
                                />
                              </div>
                            </div>

                            <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                              <span
                                className={`tabular-nums ${
                                  isOverdue
                                    ? 'text-red-600 dark:text-red-400 font-medium'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {formatDueDate(task.dueDate)}
                              </span>
                              <span
                                className={`font-medium ${
                                  task.priority === 'High'
                                    ? 'text-red-600 dark:text-red-400'
                                    : task.priority === 'Medium'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {task.priority}
                              </span>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Mini Calendar + Today's Tasks Sidebar (Reference 1!) */}
          <aside className="xl:col-span-3 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {calendarMonth.toLocaleDateString('en-US', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                      )
                    }
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                      )
                    }
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 mb-1">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <div key={`${d}-${i}`} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-xs tabular-nums">
                {calendarDays.map((cell, idx) => {
                  if (!cell.date || !cell.day) {
                    return <div key={`mini-empty-${idx}`} className="h-7" />;
                  }
                  const hasTasks = (tasksByDate.get(cell.date)?.length || 0) > 0;
                  const isToday = cell.date === todayStr;
                  return (
                    <button
                      key={`mini-${cell.date}`}
                      type="button"
                      onClick={() => {
                        setSelectedDayIso(cell.date!);
                        onChangeViewMode('calendar');
                      }}
                      className={`h-7 rounded-md flex flex-col items-center justify-center relative transition-colors ${
                        isToday
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {hasTasks && !isToday && (
                        <span className="h-1 w-1 rounded-full bg-indigo-500 absolute bottom-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Today&apos;s Tasks
                </h3>
                <button
                  type="button"
                  onClick={() => onCreateTask({ dueDate: todayStr })}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  + Add
                </button>
              </div>
              {todayTasks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No tasks scheduled today.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {todayTasks.map((t) => (
                    <button
                      key={t.taskId}
                      type="button"
                      onClick={() => onEditTask(t)}
                      className="w-full text-left rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {t.category} · {t.priority} · {t.status}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* ================= CALENDAR VIEW ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {calendarMonth.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                    )
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDayIso(todayStr);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                    )
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.date || !cell.day) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-lg" />;
                }
                const dayTasks = tasksByDate.get(cell.date) || [];
                const isToday = cell.date === todayStr;
                const isSelected = cell.date === selectedDayIso;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDayIso(cell.date!)}
                    className={`h-20 rounded-lg border p-2 text-left flex flex-col transition-colors ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/30'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="mt-auto space-y-0.5 overflow-hidden">
                      {dayTasks.slice(0, 2).map((t) => (
                        <div
                          key={t.taskId}
                          className={`truncate text-[10px] font-medium px-1 py-0.5 rounded ${
                            t.status === 'Completed'
                              ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : t.priority === 'High'
                                ? 'bg-red-100/80 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                                : 'bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          }`}
                        >
                          {t.title}
                        </div>
                      ))}
                      {dayTasks.length > 2 && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          +{dayTasks.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedDayIso === todayStr ? "Today's Tasks" : formatDueDate(selectedDayIso)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {selectedDayTasks.length} scheduled
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCreateTask({ dueDate: selectedDayIso })}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {selectedDayTasks.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No tasks due on this date.
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayTasks.map((task) => (
                  <button
                    key={task.taskId}
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {task.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.priority}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.status}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
