import crypto from 'crypto';
import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import { TaskModel } from './models/Task.ts';
import { UserModel } from './models/User.ts';
import { DEFAULT_CATEGORIES } from './validation.ts';

export interface UserRecord {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  categories: string[];
  createdAt: string;
}

export interface SafeUser {
  userId: string;
  name: string;
  email: string;
  categories: string[];
  createdAt: string;
}

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface TaskRecord {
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

interface StoreData {
  users: UserRecord[];
  tasks: TaskRecord[];
}

const DEFAULT_LOCAL_MONGO_URI = 'mongodb://127.0.0.1:27017/taskflow';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

let usingMongo = false;
let activeTargetHost = '127.0.0.1:27017';
let activeDbName = 'taskflow';

// Local JSON fallback store used ONLY when local MongoDB daemon is unreachable (e.g., cloud preview sandbox)
let store: StoreData = { users: [], tasks: [] };

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadFallbackStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    return { users: [], tasks: [] };
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return { users: [], tasks: [] };
  }
}

function persistFallbackStore(): void {
  ensureDataDir();
  const tempPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, STORE_PATH);
}

function parseSafeMongoTarget(uri: string): { host: string; dbName: string } {
  try {
    const normalized = uri.replace(/^mongodb(\+srv)?:\/\//, 'http://');
    const parsed = new URL(normalized);
    const dbName = parsed.pathname.replace(/^\//, '') || 'taskflow';
    const host = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
    return { host, dbName };
  } catch {
    return { host: '127.0.0.1:27017', dbName: 'taskflow' };
  }
}

export async function initDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim() || DEFAULT_LOCAL_MONGO_URI;
  const target = parseSafeMongoTarget(uri);
  activeTargetHost = target.host;
  activeDbName = target.dbName;

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500,
      maxPoolSize: 10,
    });
    usingMongo = true;
    process.stdout.write(
      `Connected to MongoDB (${activeTargetHost}/${activeDbName}) — collections ready for MongoDB Compass.\n`
    );
   } catch (error) {
    usingMongo = false;

    const mongoError = error as Error & { code?: string };

    const safeMessage = String(mongoError.message || error)
      .replace(/mongodb(\+srv)?:\/\/\S+/gi, '[REDACTED_URI]');

    console.error(
      `MongoDB connection failed: ${mongoError.name || 'Error'} | Code: ${mongoError.code || 'N/A'} | ${safeMessage}`
    );

    store = loadFallbackStore();

    process.stdout.write(
      `Using local JSON fallback store. Target: ${activeTargetHost}\n`
    );
  }
}

function mapMongoUser(doc: {
  userId: string;
  name: string;
  email: string;
  passwordHash?: string | null;
  categories?: string[];
  createdAt?: Date | string;
}): UserRecord {
  return {
    userId: doc.userId,
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash || '',
    categories: Array.isArray(doc.categories) && doc.categories.length > 0
      ? doc.categories
      : [...DEFAULT_CATEGORIES],
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt || new Date().toISOString()),
  };
}

function mapMongoTask(doc: {
  taskId: string;
  userId: string;
  title: string;
  description?: string | null;
  category: string;
  priority: string;
  status: string;
  dueDate?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}): TaskRecord {
  return {
    taskId: doc.taskId,
    userId: doc.userId,
    title: doc.title,
    description: doc.description || '',
    category: doc.category,
    priority: doc.priority as TaskPriority,
    status: doc.status as TaskStatus,
    dueDate: doc.dueDate || null,
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt || new Date().toISOString()),
    updatedAt:
      doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : String(doc.updatedAt || new Date().toISOString()),
  };
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    userId: user.userId,
    name: user.name,
    email: user.email,
    categories: user.categories,
    createdAt: user.createdAt,
  };
}

export async function findUserByEmail(
  email: string,
  includePassword = false
): Promise<UserRecord | undefined> {
  const normalized = String(email).trim().toLowerCase();
  if (usingMongo) {
    const query = UserModel.findOne({ email: normalized });
    if (includePassword) query.select('+passwordHash');
    const doc = await query.lean();
    return doc ? mapMongoUser(doc) : undefined;
  }
  return store.users.find((u) => u.email === normalized);
}

export async function findUserById(
  userId: string,
  includePassword = false
): Promise<UserRecord | undefined> {
  const safeId = String(userId);
  if (usingMongo) {
    const query = UserModel.findOne({ userId: safeId });
    if (includePassword) query.select('+passwordHash');
    const doc = await query.lean();
    return doc ? mapMongoUser(doc) : undefined;
  }
  return store.users.find((u) => u.userId === safeId);
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<UserRecord> {
  const userId = `usr_${crypto.randomUUID()}`;
  const email = input.email.trim().toLowerCase();
  const categories = [...DEFAULT_CATEGORIES];

  if (usingMongo) {
    const doc = await UserModel.create({
      userId,
      name: input.name,
      email,
      passwordHash: input.passwordHash,
      categories,
    });
    return mapMongoUser(doc.toObject());
  }

  const user: UserRecord = {
    userId,
    name: input.name,
    email,
    passwordHash: input.passwordHash,
    categories,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  persistFallbackStore();
  return user;
}

export async function updateUserName(userId: string, name: string): Promise<UserRecord | null> {
  const safeId = String(userId);
  if (usingMongo) {
    const doc = await UserModel.findOneAndUpdate(
      { userId: safeId },
      { $set: { name } },
      { new: true }
    ).lean();
    return doc ? mapMongoUser(doc) : null;
  }
  const user = store.users.find((u) => u.userId === safeId);
  if (!user) return null;
  user.name = name;
  persistFallbackStore();
  return user;
}

export async function updateUserPassword(userId: string, passwordHash: string): Promise<boolean> {
  const safeId = String(userId);
  if (usingMongo) {
    const result = await UserModel.updateOne(
      { userId: safeId },
      { $set: { passwordHash } }
    );
    return result.matchedCount > 0;
  }
  const user = store.users.find((u) => u.userId === safeId);
  if (!user) return false;
  user.passwordHash = passwordHash;
  persistFallbackStore();
  return true;
}

export async function addCategoryForUser(
  userId: string,
  categoryName: string
): Promise<string[] | null> {
  const safeId = String(userId);
  if (usingMongo) {
    const user = await UserModel.findOne({ userId: safeId });
    if (!user) return null;
    const exists = user.categories.some(
      (c) => c.toLowerCase() === categoryName.toLowerCase()
    );
    if (!exists) {
      user.categories.push(categoryName);
      await user.save();
    }
    return user.categories;
  }

  const user = store.users.find((u) => u.userId === safeId);
  if (!user) return null;
  const exists = user.categories.some(
    (c) => c.toLowerCase() === categoryName.toLowerCase()
  );
  if (!exists) {
    user.categories.push(categoryName);
    persistFallbackStore();
  }
  return user.categories;
}

export async function removeCategoryForUser(
  userId: string,
  categoryName: string
): Promise<string[] | null> {
  const safeId = String(userId);
  const isDefault = DEFAULT_CATEGORIES.some(
    (c) => c.toLowerCase() === categoryName.toLowerCase()
  );

  if (usingMongo) {
    const user = await UserModel.findOne({ userId: safeId });
    if (!user) return null;
    if (isDefault) return user.categories;
    user.categories = user.categories.filter(
      (c) => c.toLowerCase() !== categoryName.toLowerCase()
    );
    await user.save();
    return user.categories;
  }

  const user = store.users.find((u) => u.userId === safeId);
  if (!user) return null;
  if (isDefault) return user.categories;
  user.categories = user.categories.filter(
    (c) => c.toLowerCase() !== categoryName.toLowerCase()
  );
  persistFallbackStore();
  return user.categories;
}

export async function getTasksByUser(userId: string): Promise<TaskRecord[]> {
  const safeId = String(userId);
  if (usingMongo) {
    const docs = await TaskModel.find({ userId: safeId }).lean();
    return docs.map(mapMongoTask);
  }
  return store.tasks.filter((t) => t.userId === safeId);
}

export async function getTaskByIdForUser(
  taskId: string,
  userId: string
): Promise<TaskRecord | undefined> {
  const safeTaskId = String(taskId);
  const safeUserId = String(userId);
  if (usingMongo) {
    const doc = await TaskModel.findOne({ taskId: safeTaskId, userId: safeUserId }).lean();
    return doc ? mapMongoTask(doc) : undefined;
  }
  return store.tasks.find((t) => t.taskId === safeTaskId && t.userId === safeUserId);
}

export async function createTaskForUser(
  userId: string,
  input: {
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
  }
): Promise<TaskRecord> {
  const safeUserId = String(userId);
  const taskId = `tsk_${crypto.randomUUID()}`;

  if (usingMongo) {
    const doc = await TaskModel.create({
      taskId,
      userId: safeUserId,
      title: input.title,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: input.status,
      dueDate: input.dueDate,
    });
    await addCategoryForUser(safeUserId, input.category);
    return mapMongoTask(doc.toObject());
  }

  const now = new Date().toISOString();
  const task: TaskRecord = {
    taskId,
    userId: safeUserId,
    title: input.title,
    description: input.description,
    category: input.category,
    priority: input.priority,
    status: input.status,
    dueDate: input.dueDate,
    createdAt: now,
    updatedAt: now,
  };
  const user = store.users.find((u) => u.userId === safeUserId);
  if (user && !user.categories.some((c) => c.toLowerCase() === input.category.toLowerCase())) {
    user.categories.push(input.category);
  }
  store.tasks.push(task);
  persistFallbackStore();
  return task;
}

export async function updateTaskForUser(
  taskId: string,
  userId: string,
  updates: Partial<
    Pick<TaskRecord, 'title' | 'description' | 'category' | 'priority' | 'status' | 'dueDate'>
  >
): Promise<TaskRecord | null> {
  const safeTaskId = String(taskId);
  const safeUserId = String(userId);

  if (usingMongo) {
    const setFields: Record<string, string | null> = {};
    if (updates.title !== undefined) setFields.title = updates.title;
    if (updates.description !== undefined) setFields.description = updates.description;
    if (updates.category !== undefined) setFields.category = updates.category;
    if (updates.priority !== undefined) setFields.priority = updates.priority;
    if (updates.status !== undefined) setFields.status = updates.status;
    if (updates.dueDate !== undefined) setFields.dueDate = updates.dueDate;

    const doc = await TaskModel.findOneAndUpdate(
      { taskId: safeTaskId, userId: safeUserId },
      { $set: setFields },
      { new: true }
    ).lean();
    if (!doc) return null;
    if (updates.category !== undefined) {
      await addCategoryForUser(safeUserId, updates.category);
    }
    return mapMongoTask(doc);
  }

  const task = store.tasks.find((t) => t.taskId === safeTaskId && t.userId === safeUserId);
  if (!task) return null;

  if (updates.title !== undefined) task.title = updates.title;
  if (updates.description !== undefined) task.description = updates.description;
  if (updates.category !== undefined) {
    task.category = updates.category;
    const user = store.users.find((u) => u.userId === safeUserId);
    if (user && !user.categories.some((c) => c.toLowerCase() === updates.category!.toLowerCase())) {
      user.categories.push(updates.category);
    }
  }
  if (updates.priority !== undefined) task.priority = updates.priority;
  if (updates.status !== undefined) task.status = updates.status;
  if (updates.dueDate !== undefined) task.dueDate = updates.dueDate;
  task.updatedAt = new Date().toISOString();

  persistFallbackStore();
  return task;
}

export async function deleteTaskForUser(taskId: string, userId: string): Promise<boolean> {
  const safeTaskId = String(taskId);
  const safeUserId = String(userId);
  if (usingMongo) {
    const result = await TaskModel.deleteOne({ taskId: safeTaskId, userId: safeUserId });
    return result.deletedCount > 0;
  }
  const idx = store.tasks.findIndex((t) => t.taskId === safeTaskId && t.userId === safeUserId);
  if (idx === -1) return false;
  store.tasks.splice(idx, 1);
  persistFallbackStore();
  return true;
}

function offsetDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedStarterTasksForUser(userId: string): Promise<void> {
  const now = Date.now();
  const starter: Array<{
    title: string;
    description: string;
    category: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null;
    daysAgo: number;
  }> = [
    {
      title: 'Finalize mobile app UI wireframes',
      description: 'Review color contrast, spacing tokens, and onboarding flow screens before handoff.',
      category: 'Professional',
      priority: 'High',
      status: 'In Progress',
      dueDate: offsetDate(2),
      daysAgo: 5,
    },
    {
      title: 'Submit database systems lab report',
      description: 'Include ER diagram, normalization steps, and sample aggregation queries.',
      category: 'Academic',
      priority: 'High',
      status: 'Pending',
      dueDate: offsetDate(-1),
      daysAgo: 6,
    },
    {
      title: 'Review operating systems lecture notes',
      description: 'Summarize scheduling algorithms and deadlock avoidance examples for the quiz.',
      category: 'Academic',
      priority: 'Medium',
      status: 'Completed',
      dueDate: offsetDate(-2),
      daysAgo: 4,
    },
    {
      title: 'Update portfolio project screenshots',
      description: 'Capture crisp light and dark mode previews of the latest web app.',
      category: 'Professional',
      priority: 'High',
      status: 'Completed',
      dueDate: offsetDate(-3),
      daysAgo: 3,
    },
    {
      title: 'Prepare weekly team progress slides',
      description: 'Highlight completed milestones, open blockers, and next sprint goals.',
      category: 'Professional',
      priority: 'Medium',
      status: 'In Progress',
      dueDate: offsetDate(5),
      daysAgo: 2,
    },
    {
      title: 'Complete data structures practice set',
      description: 'Solve binary tree traversal and dynamic programming exercises.',
      category: 'Academic',
      priority: 'Medium',
      status: 'Pending',
      dueDate: offsetDate(0),
      daysAgo: 1,
    },
    {
      title: 'Book dental checkup appointment',
      description: 'Prefer a morning slot early next week.',
      category: 'Personal',
      priority: 'Low',
      status: 'Completed',
      dueDate: offsetDate(-1),
      daysAgo: 2,
    },
    {
      title: 'Organize study desk and backup files',
      description: 'Archive completed semester PDFs and clear download folder.',
      category: 'General',
      priority: 'Low',
      status: 'Pending',
      dueDate: offsetDate(7),
      daysAgo: 0,
    },
  ];

  if (usingMongo) {
    const docs = starter.map((item) => {
      const createdAt = new Date(now - item.daysAgo * 86400000);
      return {
        taskId: `tsk_${crypto.randomUUID()}`,
        userId,
        title: item.title,
        description: item.description,
        category: item.category,
        priority: item.priority,
        status: item.status,
        dueDate: item.dueDate,
        createdAt,
        updatedAt: createdAt,
      };
    });
    await TaskModel.insertMany(docs);
    return;
  }

  for (const item of starter) {
    const createdAt = new Date(now - item.daysAgo * 86400000).toISOString();
    store.tasks.push({
      taskId: `tsk_${crypto.randomUUID()}`,
      userId,
      title: item.title,
      description: item.description,
      category: item.category,
      priority: item.priority,
      status: item.status,
      dueDate: item.dueDate,
      createdAt,
      updatedAt: createdAt,
    });
  }
  persistFallbackStore();
}

export function getDbHealth(): {
  ready: boolean;
  driver: string;
  mongoConnected: boolean;
  mongoConfigured: boolean;
  databaseName: string;
  targetHost: string;
} {
  const mongoReady = usingMongo && mongoose.connection.readyState === 1;
  return {
    ready: usingMongo ? mongoReady : true,
    driver: mongoReady ? 'mongodb-mongoose' : 'local-json-fallback',
    mongoConnected: mongoReady,
    mongoConfigured: Boolean(process.env.MONGODB_URI),
    databaseName: activeDbName,
    targetHost: activeTargetHost,
  };
}
