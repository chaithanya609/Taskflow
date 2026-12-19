import { CheckSquare, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../api';
import type { User } from '../types';

interface AuthScreenProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthScreen({
  darkMode,
  onToggleTheme,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [includeStarterTasks, setIncludeStarterTasks] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const result = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          includeStarterTasks,
        });
        onAuthenticated(result.token, result.user);
      } else {
        const result = await api.login({
          email: email.trim(),
          password,
        });
        onAuthenticated(result.token, result.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Left editorial showcase panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-900">
        {!imageFailed ? (
          <img
            src="/src/assets/images/auth_workspace_hero_1797665209906.jpg"
            alt="Minimal desk workspace"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/20" />

        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-2.5 text-white">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <CheckSquare className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">TaskFlow</span>
          </div>

          <div className="max-w-lg">
            <h1 className="font-display text-4xl font-semibold leading-tight text-white [text-wrap:balance]">
              Plan every day clearly from list to done.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200/90">
              Organize personal, academic, and work tasks across clean table, Kanban board, calendar, and reminder views with private account isolation.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
              <div>
                <div className="font-display text-2xl font-semibold text-white">List</div>
                <div className="mt-1 text-xs text-slate-300">Inline status &amp; sort</div>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold text-white">Board</div>
                <div className="mt-1 text-xs text-slate-300">Drag &amp; drop progress</div>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold text-white">Calendar</div>
                <div className="mt-1 text-xs text-slate-300">Deadlines at a glance</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="lg:col-span-6 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <CheckSquare className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-semibold tracking-tight">TaskFlow</span>
          </div>
          <div className="hidden lg:block text-sm text-slate-500 dark:text-slate-400">
            Personal Task Workspace
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle color theme"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        <div className="mx-auto w-full max-w-md py-10">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === 'register' ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'register'
              ? 'Create a private workspace to organize your tasks, priorities, and deadlines.'
              : 'Sign in to continue managing your tasks.'}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  autoComplete="name"
                  required
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={mode === 'register' ? 8 : 1}
                  required
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeStarterTasks}
                  onChange={(e) => setIncludeStarterTasks(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-600"
                />
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Add sample tasks so I can explore the board, list, and calendar right away
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting
                ? mode === 'register'
                  ? 'Creating account...'
                  : 'Signing in...'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Your tasks and categories are private to your account.
        </div>
      </div>
    </div>
  );
}
