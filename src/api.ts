
import type {
  HealthStatus,
  ReadyStatus,
  Task,
  TaskFilters,
  TaskPriority,
  TaskStats,
  TaskStatus,
  User,
  DevOpsArtifact,
} from './types';

// Access token is kept strictly in JS memory (never written to localStorage/sessionStorage).
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`);
  }
  return data;
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    includeStarterTasks: boolean;
  }) {
    return apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return apiRequest<{ user: User }>('/api/auth/me');
  },

  updateProfile(name: string) {
    return apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
  },

  changePassword(currentPassword: string, newPassword: string) {
    return apiRequest<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  getCategories() {
    return apiRequest<{ categories: string[]; defaults: string[] }>('/api/categories');
  },

  createCategory(name: string) {
    return apiRequest<{ categories: string[] }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  deleteCategory(name: string) {
    return apiRequest<{ categories: string[] }>(
      `/api/categories/${encodeURIComponent(name)}`,
      { method: 'DELETE' }
    );
  },

  getTasks(filters: Partial<TaskFilters> = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters.priority && filters.priority !== 'All') params.set('priority', filters.priority);
    if (filters.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);
    const query = params.toString();
    return apiRequest<{ tasks: Task[] }>(`/api/tasks${query ? `?${query}` : ''}`);
  },

  getTaskStats() {
    return apiRequest<TaskStats>('/api/tasks/stats');
  },

  createTask(payload: {
    title: string;
    description?: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate?: string | null;
  }) {
    return apiRequest<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTask(
    taskId: string,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | null;
    }>
  ) {
    return apiRequest<{ task: Task }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteTask(taskId: string) {
    return apiRequest<{ deleted: boolean; taskId: string }>(
      `/api/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' }
    );
  },

  getDevOpsArtifacts() {
    return apiRequest<{ artifacts: DevOpsArtifact[] }>('/api/devops/artifacts');
  },

  async checkHealth() {
    const started = performance.now();
    const data = await apiRequest<HealthStatus>('/api/health');
    const latencyMs = Math.round(performance.now() - started);
    return { data, latencyMs };
  },

  async checkReady() {
    const started = performance.now();
    const data = await apiRequest<ReadyStatus>('/api/ready');
    const latencyMs = Math.round(performance.now() - started);
    return { data, latencyMs };
  },
};
