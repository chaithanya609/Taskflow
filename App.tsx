import {
  Bell,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, setAuthToken } from './api';
import { AuthScreen } from './src/components/AuthScreen';
import { ConfirmDialog } from './src/components/ConfirmDialog';
import { DashboardView } from './src/components/DashboardView';
import { ProfileView } from './src/components/ProfileView';
import { RemindersView } from './src/components/RemindersView';
import { TaskModal } from './src/components/TaskModal';
import { TasksWorkspace } from './src/components/TasksWorkspace';
import type {
  AppSection,
  Task,
  TaskFilters,
  TaskPriority,
  TaskStats,
  TaskStatus,
  TaskViewMode,
  User,
} from './types';

const DEFAULT_FILTERS: TaskFilters = {
  search: '',
  status: 'All',
  priority: 'All',
  category: 'All',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('taskflow-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<AppSection>('tasks');
  const [viewMode, setViewMode] = useState<TaskViewMode>('list');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [allTasksForReminders, setAllTasksForReminders] = useState<Task[]>([]);
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [categories, setCategories] = useState<string[]>([
    'Personal',
    'Academic',
    'Professional',
    'General',
  ]);
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [modalInitialStatus, setModalInitialStatus] = useState<TaskStatus>('Pending');
  const [modalInitialDueDate, setModalInitialDueDate] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('taskflow-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Wire keyboard shortcut (Cmd/Ctrl + K) to focus top search bar
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refreshStatsAndCategories = useCallback(async () => {
    const [statsRes, catRes, allRes] = await Promise.all([
      api.getTaskStats(),
      api.getCategories(),
      api.getTasks({}),
    ]);
    setStats(statsRes);
    setCategories(catRes.categories);
    setAllTasksForReminders(allRes.tasks);
  }, []);

  const loadTasks = useCallback(
    async (activeFilters: TaskFilters) => {
      setLoadingTasks(true);
      try {
        const res = await api.getTasks(activeFilters);
        setTasks(res.tasks);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to load tasks.', 'error');
      } finally {
        setLoadingTasks(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!user) return;
    loadTasks(filters);
  }, [user, filters, loadTasks]);

  useEffect(() => {
    if (!user) return;
    refreshStatsAndCategories().catch(() => {
      // handled per action
    });
  }, [user, refreshStatsAndCategories]);

  function handleAuthenticated(token: string, nextUser: User) {
    setAuthToken(token);
    setUser(nextUser);
    setCategories(nextUser.categories);
    setSection('tasks');
    setViewMode('list');
    showToast(`Welcome, ${nextUser.name}.`);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setTasks([]);
    setAllTasksForReminders([]);
    setStats(null);
    setFilters(DEFAULT_FILTERS);
    showToast('Signed out.');
  }

  function openCreateTask(preset?: { status?: TaskStatus; dueDate?: string | null }) {
    setEditingTask(null);
    setModalInitialStatus(preset?.status || 'Pending');
    setModalInitialDueDate(preset?.dueDate || null);
    setTaskModalOpen(true);
  }

  function openEditTask(task: Task) {
    setEditingTask(task);
    setTaskModalOpen(true);
  }

  async function handleSaveTask(payload: {
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
  }) {
    if (editingTask) {
      await api.updateTask(editingTask.taskId, payload);
      showToast('Task updated.');
    } else {
      await api.createTask(payload);
      showToast('Task created.');
    }
    await Promise.all([loadTasks(filters), refreshStatsAndCategories()]);
  }

  async function handleQuickCreateTask(payload: {
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
  }) {
    await api.createTask(payload);
    showToast('Task added.');
    await Promise.all([loadTasks(filters), refreshStatsAndCategories()]);
  }

  async function handleUpdateTaskQuick(
    taskId: string,
    patch: Partial<{ status: TaskStatus; priority: TaskPriority }>
  ) {
    try {
      await api.updateTask(taskId, patch);
      await Promise.all([loadTasks(filters), refreshStatsAndCategories()]);
      showToast('Task updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  async function handleConfirmDeleteTask() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteTask(deleteTarget.taskId);
      setDeleteTarget(null);
      await Promise.all([loadTasks(filters), refreshStatsAndCategories()]);
      showToast('Task deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddCategory(name: string) {
    const res = await api.createCategory(name);
    setCategories(res.categories);
    showToast(`Category "${name}" added.`);
  }

  async function handleConfirmDeleteCategory() {
    if (!deleteCategoryTarget) return;
    setDeleting(true);
    try {
      const res = await api.deleteCategory(deleteCategoryTarget);
      setCategories(res.categories);
      if (filters.category.toLowerCase() === deleteCategoryTarget.toLowerCase()) {
        setFilters((prev) => ({ ...prev, category: 'All' }));
      }
      setDeleteCategoryTarget(null);
      showToast('Category removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove category.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleUpdateName(name: string) {
    const res = await api.updateProfile(name);
    setUser(res.user);
    showToast('Profile name updated.');
  }

  async function handleChangePassword(currentPassword: string, newPassword: string) {
    await api.changePassword(currentPassword, newPassword);
    showToast('Password updated.');
  }

  if (!user) {
    return (
      <AuthScreen
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const reminderCount = allTasksForReminders.filter(
    (t) => t.status !== 'Completed' && t.dueDate && t.dueDate <= todayStr
  ).length;

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'tasks', label: 'My Tasks', icon: ListTodo },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: Bell,
      badge: reminderCount > 0 ? reminderCount : undefined,
    },
  ];

  function handleNavClick(id: AppSection) {
    if (id === 'calendar') {
      setSection('tasks');
      setViewMode('calendar');
    } else if (id === 'tasks') {
      setSection('tasks');
      if (viewMode === 'calendar') setViewMode('list');
    } else {
      setSection(id);
    }
    setSidebarOpen(false);
  }

  const activeNavId: AppSection =
    section === 'tasks' && viewMode === 'calendar' ? 'calendar' : section;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left sidebar navigation (Taskly style) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shrink-0">
              <CheckSquare className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-semibold tracking-tight whitespace-nowrap">
              TaskFlow
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-5 pb-1.5 px-3 text-xs font-medium text-slate-400 dark:text-slate-500">
            Categories
          </div>
          <div className="space-y-0.5">
            {categories.map((cat) => {
              const active = section === 'tasks' && filters.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSection('tasks');
                    setFilters((prev) => ({
                      ...prev,
                      category: prev.category === cat ? 'All' : cat,
                    }));
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              section === 'profile'
                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
          >
            {darkMode ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar (Taskly style: Search left, Bell + Profile right) */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={filters.search}
                onChange={(e) => {
                  const val = e.target.value;
                  setFilters((prev) => ({ ...prev, search: val }));
                  if (section !== 'tasks' && val.trim()) {
                    setSection('tasks');
                  }
                }}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-12 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
              <kbd className="hidden sm:inline-block pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                ⌘K
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('reminders')}
              className="relative rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={`Open reminders (${reminderCount} due or overdue)`}
              title="Due & overdue reminders"
            >
              <Bell className="h-4 w-4" />
              {reminderCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                  {reminderCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Open profile settings"
            >
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_default_user_1797665206912.jpg"
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block text-left">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight truncate max-w-[140px]">
                  {user.email}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Main viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              stats={stats}
              loading={loadingTasks}
              darkMode={darkMode}
              onCreateTask={() => openCreateTask()}
              onOpenTasks={(presetStatus) => {
                if (presetStatus) {
                  setFilters((prev) => ({ ...prev, status: presetStatus }));
                }
                setSection('tasks');
                setViewMode('list');
              }}
              onToggleTaskComplete={(task) =>
                handleUpdateTaskQuick(task.taskId, {
                  status: task.status === 'Completed' ? 'Pending' : 'Completed',
                })
              }
              onEditTask={openEditTask}
            />
          )}

          {section === 'tasks' && (
            <TasksWorkspace
              tasks={tasks}
              stats={stats}
              categories={categories}
              filters={filters}
              viewMode={viewMode}
              loading={loadingTasks}
              onChangeViewMode={setViewMode}
              onChangeFilters={(next) => setFilters((prev) => ({ ...prev, ...next }))}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
              onCreateTask={openCreateTask}
              onQuickCreateTask={handleQuickCreateTask}
              onEditTask={openEditTask}
              onDeleteTask={(task) => setDeleteTarget(task)}
              onUpdateTaskQuick={handleUpdateTaskQuick}
            />
          )}

          {section === 'reminders' && (
            <RemindersView
              tasks={allTasksForReminders}
              onEditTask={openEditTask}
              onDeleteTask={(task) => setDeleteTarget(task)}
              onUpdateStatus={(taskId, status) => handleUpdateTaskQuick(taskId, { status })}
              onCreateTask={openCreateTask}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              user={user}
              categories={categories}
              darkMode={darkMode}
              onToggleTheme={() => setDarkMode((prev) => !prev)}
              onUpdateName={handleUpdateName}
              onChangePassword={handleChangePassword}
              onAddCategory={handleAddCategory}
              onDeleteCategory={(cat) => setDeleteCategoryTarget(cat)}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Create / Edit Task Modal */}
      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        categories={categories}
        initialStatus={modalInitialStatus}
        initialDueDate={modalInitialDueDate}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
        onAddCategory={handleAddCategory}
      />

      {/* Delete Task Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete task"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title || ''}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        loading={deleting}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Delete Category Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteCategoryTarget)}
        title="Remove custom category"
        description={`Remove "${deleteCategoryTarget || ''}" from your category selector? Existing tasks keep their label.`}
        confirmLabel="Remove Category"
        loading={deleting}
        onConfirm={handleConfirmDeleteCategory}
        onCancel={() => setDeleteCategoryTarget(null)}
      />

      {/* Mobile quick create button */}
      <button
        type="button"
        onClick={() => openCreateTask()}
        className="sm:hidden fixed bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700"
        aria-label="Create new task"
      >
        <Plus className="h-5 w-5" />
      </button>

      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'border-red-200 dark:border-red-800 bg-red-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
