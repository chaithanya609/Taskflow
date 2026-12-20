
import crypto from 'crypto';
import mongoose from 'mongoose';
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

let usingMongo = false;
let activeTargetHost = 'Not connected';
let activeDbName = 'taskflow';

function parseSafeMongoTarget(uri: string): {
  host: string;
  dbName: string;
} {
  try {
    const normalized = uri.replace(
      /^mongodb(\+srv)?:\/\//,
      'http://'
    );

    const parsed = new URL(normalized);

    return {
      host: parsed.port
        ? `${parsed.hostname}:${parsed.port}`
        : parsed.hostname,
      dbName: parsed.pathname.replace(/^\//, '') || 'taskflow',
    };
  } catch {
    return {
      host: 'Unknown',
      dbName: 'taskflow',
    };
  }
}

export async function initDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing. Configure your local MongoDB connection.'
    );
  }

  const target = parseSafeMongoTarget(uri);

  activeTargetHost = target.host;
  activeDbName = target.dbName;

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
      maxPoolSize: 10,
    });

    usingMongo = true;

    console.log('Connected to local MongoDB successfully.');
    console.log(`Database: ${activeDbName}`);
    console.log(`MongoDB host: ${activeTargetHost}`);
    console.log('TaskFlow database is ready.');

  } catch (error) {
    usingMongo = false;

    const mongoError = error as Error & {
      code?: string;
    };

    const safeMessage = String(
      mongoError.message || error
    ).replace(
      /mongodb(\+srv)?:\/\/\S+/gi,
      '[REDACTED_URI]'
    );

    console.error(
      `Local MongoDB connection failed: ${mongoError.name || 'Error'} | Code: ${mongoError.code || 'N/A'} | ${safeMessage}`
    );

    throw new Error(
      `TaskFlow startup failed because local MongoDB is unavailable: ${safeMessage}`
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
    categories:
      Array.isArray(doc.categories) && doc.categories.length > 0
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
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const query = UserModel.findOne({
    email: String(email).trim().toLowerCase(),
  });

  if (includePassword) query.select('+passwordHash');

  const doc = await query.lean();

  return doc ? mapMongoUser(doc) : undefined;
}

export async function findUserById(
  userId: string,
  includePassword = false
): Promise<UserRecord | undefined> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const query = UserModel.findOne({
    userId: String(userId),
  });

  if (includePassword) query.select('+passwordHash');

  const doc = await query.lean();

  return doc ? mapMongoUser(doc) : undefined;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<UserRecord> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const email = input.email.trim().toLowerCase();

  const doc = await UserModel.create({
    userId: `usr_${crypto.randomUUID()}`,
    name: input.name,
    email,
    passwordHash: input.passwordHash,
    categories: [...DEFAULT_CATEGORIES],
  });

  console.log(`User registered in local MongoDB: ${email}`);

  return mapMongoUser(doc.toObject());
}

export async function updateUserName(
  userId: string,
  name: string
): Promise<UserRecord | null> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const doc = await UserModel.findOneAndUpdate(
    { userId: String(userId) },
    { $set: { name } },
    { new: true }
  ).lean();

  return doc ? mapMongoUser(doc) : null;
}

export async function updateUserPassword(
  userId: string,
  passwordHash: string
): Promise<boolean> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const result = await UserModel.updateOne(
    { userId: String(userId) },
    { $set: { passwordHash } }
  );

  return result.matchedCount > 0;
}

export async function addCategoryForUser(
  userId: string,
  categoryName: string
): Promise<string[] | null> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const user = await UserModel.findOne({
    userId: String(userId),
  });

  if (!user) return null;

  if (!user.categories.some(
    c => c.toLowerCase() === categoryName.toLowerCase()
  )) {
    user.categories.push(categoryName);
    await user.save();
  }

  return user.categories;
}

export async function removeCategoryForUser(
  userId: string,
  categoryName: string
): Promise<string[] | null> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const user = await UserModel.findOne({
    userId: String(userId),
  });

  if (!user) return null;

  const isDefault = DEFAULT_CATEGORIES.some(
    c => c.toLowerCase() === categoryName.toLowerCase()
  );

  if (isDefault) return user.categories;

  user.categories = user.categories.filter(
    c => c.toLowerCase() !== categoryName.toLowerCase()
  );

  await user.save();

  return user.categories;
}

export async function getTasksByUser(
  userId: string
): Promise<TaskRecord[]> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const docs = await TaskModel.find({
    userId: String(userId),
  }).lean();

  return docs.map(mapMongoTask);
}

export async function getTaskByIdForUser(
  taskId: string,
  userId: string
): Promise<TaskRecord | undefined> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const doc = await TaskModel.findOne({
    taskId: String(taskId),
    userId: String(userId),
  }).lean();

  return doc ? mapMongoTask(doc) : undefined;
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
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const safeUserId = String(userId);

  const doc = await TaskModel.create({
    taskId: `tsk_${crypto.randomUUID()}`,
    userId: safeUserId,
    title: input.title,
    description: input.description,
    category: input.category,
    priority: input.priority,
    status: input.status,
    dueDate: input.dueDate,
  });

  await addCategoryForUser(safeUserId, input.category);

  console.log(`Task saved in local MongoDB: ${doc.taskId}`);

  return mapMongoTask(doc.toObject());
}

export async function updateTaskForUser(
  taskId: string,
  userId: string,
  updates: Partial<
    Pick<
      TaskRecord,
      'title' | 'description' | 'category' | 'priority' | 'status' | 'dueDate'
    >
  >
): Promise<TaskRecord | null> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const setFields: Record<string, string | null> = {};

  if (updates.title !== undefined) setFields.title = updates.title;
  if (updates.description !== undefined) setFields.description = updates.description;
  if (updates.category !== undefined) setFields.category = updates.category;
  if (updates.priority !== undefined) setFields.priority = updates.priority;
  if (updates.status !== undefined) setFields.status = updates.status;
  if (updates.dueDate !== undefined) setFields.dueDate = updates.dueDate;

  const doc = await TaskModel.findOneAndUpdate(
    {
      taskId: String(taskId),
      userId: String(userId),
    },
    { $set: setFields },
    { new: true }
  ).lean();

  if (!doc) return null;

  if (updates.category !== undefined) {
    await addCategoryForUser(String(userId), updates.category);
  }

  return mapMongoTask(doc);
}

export async function deleteTaskForUser(
  taskId: string,
  userId: string
): Promise<boolean> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const result = await TaskModel.deleteOne({
    taskId: String(taskId),
    userId: String(userId),
  });

  return result.deletedCount > 0;
}

function offsetDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedStarterTasksForUser(
  userId: string
): Promise<void> {
  if (!usingMongo) throw new Error('MongoDB is not connected.');

  const now = Date.now();

  const starter = [
    {
      title: 'Finalize mobile app UI wireframes',
      description: 'Review color contrast, spacing tokens, and onboarding flow screens before handoff.',
      category: 'Professional',
      priority: 'High' as TaskPriority,
      status: 'In Progress' as TaskStatus,
      dueDate: offsetDate(2),
      daysAgo: 5,
    },
    {
      title: 'Submit database systems lab report',
      description: 'Include ER diagram, normalization steps, and sample aggregation queries.',
      category: 'Academic',
      priority: 'High' as TaskPriority,
      status: 'Pending' as TaskStatus,
      dueDate: offsetDate(-1),
      daysAgo: 6,
    },
    {
      title: 'Review operating systems lecture notes',
      description: 'Summarize scheduling algorithms and deadlock avoidance examples for the quiz.',
      category: 'Academic',
      priority: 'Medium' as TaskPriority,
      status: 'Completed' as TaskStatus,
      dueDate: offsetDate(-2),
      daysAgo: 4,
    },
    {
      title: 'Update portfolio project screenshots',
      description: 'Capture crisp light and dark mode previews of the latest web app.',
      category: 'Professional',
      priority: 'High' as TaskPriority,
      status: 'Completed' as TaskStatus,
      dueDate: offsetDate(-3),
      daysAgo: 3,
    },
    {
      title: 'Prepare weekly team progress slides',
      description: 'Highlight completed milestones, open blockers, and next sprint goals.',
      category: 'Professional',
      priority: 'Medium' as TaskPriority,
      status: 'In Progress' as TaskStatus,
      dueDate: offsetDate(5),
      daysAgo: 2,
    },
    {
      title: 'Complete data structures practice set',
      description: 'Solve binary tree traversal and dynamic programming exercises.',
      category: 'Academic',
      priority: 'Medium' as TaskPriority,
      status: 'Pending' as TaskStatus,
      dueDate: offsetDate(0),
      daysAgo: 1,
    },
    {
      title: 'Book dental checkup appointment',
      description: 'Prefer a morning slot early next week.',
      category: 'Personal',
      priority: 'Low' as TaskPriority,
      status: 'Completed' as TaskStatus,
      dueDate: offsetDate(-1),
      daysAgo: 2,
    },
    {
      title: 'Organize study desk and backup files',
      description: 'Archive completed semester PDFs and clear download folder.',
      category: 'General',
      priority: 'Low' as TaskPriority,
      status: 'Pending' as TaskStatus,
      dueDate: offsetDate(7),
      daysAgo: 0,
    },
  ];

  const docs = starter.map(item => {
    const createdAt = new Date(now - item.daysAgo * 86400000);

    return {
      taskId: `tsk_${crypto.randomUUID()}`,
      userId: String(userId),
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

  console.log(`Starter tasks saved for user: ${userId}`);
}

export function getDbHealth(): {
  ready: boolean;
  driver: string;
  mongoConnected: boolean;
  mongoConfigured: boolean;
  databaseName: string;
  targetHost: string;
} {
  const mongoReady =
    usingMongo && mongoose.connection.readyState === 1;

  return {
    ready: mongoReady,
    driver: 'mongodb-mongoose',
    mongoConnected: mongoReady,
    mongoConfigured: Boolean(process.env.MONGODB_URI),
    databaseName: activeDbName,
    targetHost: activeTargetHost,
  };
}
