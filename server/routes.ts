import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signAccessToken,
  verifyPassword,
} from './auth.ts';
import {
  addCategoryForUser,
  createTaskForUser,
  createUser,
  deleteTaskForUser,
  findUserByEmail,
  findUserById,
  getDbHealth,
  getTaskByIdForUser,
  getTasksByUser,
  removeCategoryForUser,
  seedStarterTasksForUser,
  toSafeUser,
  updateTaskForUser,
  updateUserName,
  updateUserPassword,
} from './db.ts';
import {
  categoryCreateSchema,
  changePasswordSchema,
  DEFAULT_CATEGORIES,
  loginSchema,
  registerSchema,
  sanitizeText,
  taskCreateSchema,
  taskUpdateSchema,
  updateProfileSchema,
} from './validation.ts';

export const apiRouter = express.Router();

const serverStartTime = Date.now();

type AsyncHandler = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => Promise<void>;

function asyncRoute(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

// Public health & readiness checks (used by Docker HEALTHCHECK, Jenkins Stage 9, and Uptime Kuma)
apiRouter.get('/health', (_req: Request, res: Response) => {
  const db = getDbHealth();
  const memory = process.memoryUsage();
  res.status(200).json({
    status: 'ok',
    service: 'taskflow-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - serverStartTime) / 1000),
    memoryRssMb: Math.round((memory.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMb: Math.round((memory.heapUsed / (1024 * 1024)) * 10) / 10,
    nodeVersion: process.version,
    database: {
      ready: db.ready,
      driver: db.driver,
      mongoConnected: db.mongoConnected,
      mongoConfigured: db.mongoConfigured,
      databaseName: db.databaseName,
      targetHost: db.targetHost,
    },
  });
});

apiRouter.get('/ready', (_req: Request, res: Response) => {
  const db = getDbHealth();
  if (!db.ready) {
    res.status(503).json({ ready: false, database: db });
    return;
  }
  res.status(200).json({
    ready: true,
    timestamp: new Date().toISOString(),
    checks: {
      api: 'ok',
      database: db.driver,
    },
  });
});

// Authentication routes
apiRouter.post(
  '/auth/register',
  asyncRoute(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid registration data.',
      });
      return;
    }

    const name = sanitizeText(parsed.data.name);
    const email = sanitizeText(parsed.data.email).toLowerCase();
    const existing = await findUserByEmail(email, false);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await createUser({ name, email, passwordHash });

    if (parsed.data.includeStarterTasks) {
      await seedStarterTasksForUser(user.userId);
    }

    const token = signAccessToken({
      sub: user.userId,
      email: user.email,
      name: user.name,
    });

    res.status(201).json({
      token,
      user: toSafeUser(user),
    });
  })
);

apiRouter.post(
  '/auth/login',
  asyncRoute(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
      });
      return;
    }

    const email = sanitizeText(parsed.data.email).toLowerCase();
    const user = await findUserByEmail(email, true);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const matches = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAccessToken({
      sub: user.userId,
      email: user.email,
      name: user.name,
    });

    res.status(200).json({
      token,
      user: toSafeUser(user),
    });
  })
);

apiRouter.get(
  '/auth/me',
  requireAuth,
  asyncRoute(async (req, res) => {
    const user = req.user ? await findUserById(req.user.userId) : undefined;
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(200).json({ user: toSafeUser(user) });
  })
);

apiRouter.patch(
  '/auth/profile',
  requireAuth,
  asyncRoute(async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile name.' });
      return;
    }
    const updated = await updateUserName(req.user!.userId, sanitizeText(parsed.data.name));
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(200).json({ user: toSafeUser(updated) });
  })
);

apiRouter.post(
  '/auth/change-password',
  requireAuth,
  asyncRoute(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password update.' });
      return;
    }
    const user = await findUserById(req.user!.userId, true);
    if (!user || !user.passwordHash) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const validCurrent = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!validCurrent) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await hashPassword(parsed.data.newPassword);
    await updateUserPassword(user.userId, newHash);
    res.status(200).json({ message: 'Password updated successfully.' });
  })
);

// Category routes
apiRouter.get(
  '/categories',
  requireAuth,
  asyncRoute(async (req, res) => {
    const user = await findUserById(req.user!.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(200).json({
      categories: user.categories,
      defaults: [...DEFAULT_CATEGORIES],
    });
  })
);

apiRouter.post(
  '/categories',
  requireAuth,
  asyncRoute(async (req, res) => {
    const parsed = categoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category name.' });
      return;
    }
    const updated = await addCategoryForUser(req.user!.userId, sanitizeText(parsed.data.name));
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(201).json({ categories: updated });
  })
);

apiRouter.delete(
  '/categories/:name',
  requireAuth,
  asyncRoute(async (req, res) => {
    const name = sanitizeText(decodeURIComponent(req.params.name || ''));
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const isDefault = DEFAULT_CATEGORIES.some((c) => c.toLowerCase() === name.toLowerCase());
    if (isDefault) {
      res.status(400).json({ error: 'Default categories cannot be deleted.' });
      return;
    }
    const updated = await removeCategoryForUser(req.user!.userId, name);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(200).json({ categories: updated });
  })
);

// Task statistics route (must come before /tasks/:taskId)
apiRouter.get(
  '/tasks/stats',
  requireAuth,
  asyncRoute(async (req, res) => {
    const tasks = await getTasksByUser(req.user!.userId);
    const todayStr = new Date().toISOString().slice(0, 10);

    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const pending = tasks.filter((t) => t.status === 'Pending').length;
    const overdue = tasks.filter(
      (t) => t.status !== 'Completed' && t.dueDate !== null && t.dueDate < todayStr
    ).length;
    const highPriority = tasks.filter(
      (t) => t.status !== 'Completed' && t.priority === 'High'
    ).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const categoryCounts = new Map<
      string,
      { category: string; total: number; completed: number; pending: number; inProgress: number }
    >();
    for (const t of tasks) {
      const entry = categoryCounts.get(t.category) || {
        category: t.category,
        total: 0,
        completed: 0,
        pending: 0,
        inProgress: 0,
      };
      entry.total += 1;
      if (t.status === 'Completed') entry.completed += 1;
      else if (t.status === 'In Progress') entry.inProgress += 1;
      else entry.pending += 1;
      categoryCounts.set(t.category, entry);
    }

    const byPriority = [
      {
        priority: 'High',
        count: tasks.filter((t) => t.priority === 'High').length,
        pending: tasks.filter((t) => t.priority === 'High' && t.status !== 'Completed').length,
      },
      {
        priority: 'Medium',
        count: tasks.filter((t) => t.priority === 'Medium').length,
        pending: tasks.filter((t) => t.priority === 'Medium' && t.status !== 'Completed').length,
      },
      {
        priority: 'Low',
        count: tasks.filter((t) => t.priority === 'Low').length,
        pending: tasks.filter((t) => t.priority === 'Low' && t.status !== 'Completed').length,
      },
    ];

    const weeklyActivity: Array<{ day: string; date: string; created: number; completed: number }> =
      [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const isoDate = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      weeklyActivity.push({
        day: dayLabel,
        date: isoDate,
        created: tasks.filter((t) => t.createdAt.slice(0, 10) === isoDate).length,
        completed: tasks.filter(
          (t) => t.status === 'Completed' && t.updatedAt.slice(0, 10) === isoDate
        ).length,
      });
    }

    const upcomingDue = tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate !== null)
      .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : 0))
      .slice(0, 5);

    res.status(200).json({
      total,
      pending,
      inProgress,
      completed,
      overdue,
      highPriority,
      completionRate,
      byCategory: Array.from(categoryCounts.values()).sort((a, b) => b.total - a.total),
      byPriority,
      weeklyActivity,
      upcomingDue,
    });
  })
);

// Task CRUD routes
apiRouter.get(
  '/tasks',
  requireAuth,
  asyncRoute(async (req, res) => {
    let tasks = await getTasksByUser(req.user!.userId);

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';

    if (search) {
      tasks = tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search)
      );
    }
    if (status === 'Pending' || status === 'In Progress' || status === 'Completed') {
      tasks = tasks.filter((t) => t.status === status);
    } else if (status === 'Overdue') {
      const todayStr = new Date().toISOString().slice(0, 10);
      tasks = tasks.filter(
        (t) => t.status !== 'Completed' && t.dueDate !== null && t.dueDate < todayStr
      );
    }
    if (priority === 'High' || priority === 'Medium' || priority === 'Low') {
      tasks = tasks.filter((t) => t.priority === priority);
    }
    if (category && category !== 'All') {
      tasks = tasks.filter((t) => t.category.toLowerCase() === category.toLowerCase());
    }

    const priorityRank: Record<string, number> = { High: 3, Medium: 2, Low: 1 };
    const direction = sortOrder === 'asc' ? 1 : -1;

    tasks = [...tasks].sort((a, b) => {
      if (sortBy === 'dueDate') {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate) * direction;
      }
      if (sortBy === 'priority') {
        return ((priorityRank[a.priority] || 0) - (priorityRank[b.priority] || 0)) * direction;
      }
      return a.createdAt.localeCompare(b.createdAt) * direction;
    });

    res.status(200).json({ tasks });
  })
);

apiRouter.post(
  '/tasks',
  requireAuth,
  asyncRoute(async (req, res) => {
    const parsed = taskCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task details.' });
      return;
    }

    const task = await createTaskForUser(req.user!.userId, {
      title: sanitizeText(parsed.data.title),
      description: sanitizeText(parsed.data.description),
      category: sanitizeText(parsed.data.category),
      priority: parsed.data.priority,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate ?? null,
    });

    res.status(201).json({ task });
  })
);

apiRouter.get(
  '/tasks/:taskId',
  requireAuth,
  asyncRoute(async (req, res) => {
    const task = await getTaskByIdForUser(req.params.taskId, req.user!.userId);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.status(200).json({ task });
  })
);

apiRouter.patch(
  '/tasks/:taskId',
  requireAuth,
  asyncRoute(async (req, res) => {
    const parsed = taskUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task update.' });
      return;
    }

    const updated = await updateTaskForUser(req.params.taskId, req.user!.userId, {
      title: parsed.data.title !== undefined ? sanitizeText(parsed.data.title) : undefined,
      description:
        parsed.data.description !== undefined ? sanitizeText(parsed.data.description) : undefined,
      category:
        parsed.data.category !== undefined ? sanitizeText(parsed.data.category) : undefined,
      priority: parsed.data.priority,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate,
    });

    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.status(200).json({ task: updated });
  })
);

apiRouter.delete(
  '/tasks/:taskId',
  requireAuth,
  asyncRoute(async (req, res) => {
    const removed = await deleteTaskForUser(req.params.taskId, req.user!.userId);
    if (!removed) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.status(200).json({ deleted: true, taskId: req.params.taskId });
  })
);
