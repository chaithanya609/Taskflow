export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface User {
  userId: string;
  name: string;
  email: string;
  categories: string[];
  createdAt: string;
}

export interface Task {
  taskId: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  overdue: number;
  highPriority: number;
  completionRate: number;
  byCategory: Array<{
    category: string;
    total: number;
    completed: number;
    pending: number;
    inProgress: number;
  }>;
  byPriority: Array<{
    priority: string;
    count: number;
    pending: number;
  }>;
  weeklyActivity: Array<{
    day: string;
    date: string;
    created: number;
    completed: number;
  }>;
  upcomingDue: Task[];
}

export interface DevOpsArtifact {
  id: string;
  title: string;
  relativePath: string;
  language: string;
  stage: string;
  description: string;
  content: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  timestamp: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  heapUsedMb: number;
  nodeVersion: string;
  database: {
    ready: boolean;
    driver: string;
    mongoConnected: boolean;
    mongoConfigured: boolean;
    databaseName: string;
    targetHost: string;
  };
}

export interface ReadyStatus {
  ready: boolean;
  timestamp: string;
  checks: {
    api: string;
    database: string;
  };
}

export type AppSection = 'dashboard' | 'tasks' | 'calendar' | 'reminders' | 'profile';
export type TaskViewMode = 'list' | 'board' | 'calendar';

export interface TaskFilters {
  search: string;
  status: string;
  priority: string;
  category: string;
  sortBy: 'createdAt' | 'dueDate' | 'priority';
  sortOrder: 'asc' | 'desc';
}
