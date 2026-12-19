import { LogOut, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { User } from '../types';

const DEFAULT_CATEGORIES = new Set(['Personal', 'Academic', 'Professional', 'General']);

interface ProfileViewProps {
  user: User;
  categories: string[];
  darkMode: boolean;
  onToggleTheme: () => void;
  onUpdateName: (name: string) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onDeleteCategory: (name: string) => void;
  onLogout: () => void;
}

export function ProfileView({
  user,
  categories,
  darkMode,
  onToggleTheme,
  onUpdateName,
  onChangePassword,
  onAddCategory,
  onDeleteCategory,
  onLogout,
}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [newCategory, setNewCategory] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingName(true);
    try {
      await onUpdateName(name.trim());
    } finally {
      setSavingName(false);
    }
  }

  async function handleSavePassword(e: FormEvent) {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) return;
    setSavingPassword(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (newCategory.trim().length < 2) return;
    setAddingCategory(true);
    try {
      await onAddCategory(newCategory.trim());
      setNewCategory('');
    } finally {
      setAddingCategory(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your account details, password, custom task categories, and appearance preference.
        </p>
      </div>

      {/* Account overview */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            {!avatarFailed ? (
              <img
                src="/src/assets/images/avatar_default_user_1797665206912.jpg"
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-blue-600 text-white flex items-center justify-center font-display text-lg font-semibold">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {user.name}
              </div>
              <div className="text-sm text-slate-500 dark:text-slate-400">{user.email}</div>
              <div className="mt-0.5 text-xs text-slate-400 tabular-nums">
                Joined {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        <form onSubmit={handleSaveName} className="mt-6 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingName}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {savingName ? 'Saving...' : 'Save Name'}
          </button>
        </form>
      </div>

      {/* Password & Theme */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSavePassword}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Change Password
          </h2>
          <div>
            <label
              htmlFor="current-password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Current password
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              New password (minimum 8 characters)
            </label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Switch between light and dark workspace themes.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>Switch to {darkMode ? 'Light' : 'Dark'} Theme</span>
          </button>
        </div>
      </div>

      {/* Category management */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Task Categories
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Default categories are preserved. Create custom categories for specific courses or projects.
          </p>
        </div>

        <form onSubmit={handleAddCategory} className="flex items-center gap-2.5">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="e.g., Lab Work or DevOps"
            maxLength={32}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingCategory}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {categories.map((cat) => {
            const isDefault = DEFAULT_CATEGORIES.has(cat);
            return (
              <div key={cat} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-800 dark:text-slate-200 font-medium">{cat}</span>
                {isDefault ? (
                  <span className="text-xs text-slate-400">Default</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat)}
                    className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
