import { z } from 'zod';

export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export const STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export const DEFAULT_CATEGORIES = ['Personal', 'Academic', 'Professional', 'General'] as const;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email must be 160 characters or fewer.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
  includeStarterTasks: z.boolean().optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(128, 'New password must be 128 characters or fewer.'),
});

export const categoryCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters.')
    .max(32, 'Category name must be 32 characters or fewer.')
    .regex(/^[a-zA-Z0-9\s\-&]+$/, 'Use letters, numbers, spaces, hyphens, or & only.'),
});

const optionalDateString = z
  .union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must use YYYY-MM-DD format.'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const taskCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required.')
    .max(140, 'Title must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be 1000 characters or fewer.')
    .optional()
    .default(''),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required.')
    .max(32, 'Category must be 32 characters or fewer.')
    .default('General'),
  priority: z.enum(PRIORITIES).default('Medium'),
  status: z.enum(STATUSES).default('Pending'),
  dueDate: optionalDateString,
});

export const taskUpdateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Task title cannot be empty.')
      .max(140, 'Title must be 140 characters or fewer.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must be 1000 characters or fewer.')
      .optional(),
    category: z
      .string()
      .trim()
      .min(1, 'Category cannot be empty.')
      .max(32, 'Category must be 32 characters or fewer.')
      .optional(),
    priority: z.enum(PRIORITIES).optional(),
    status: z.enum(STATUSES).optional(),
    dueDate: optionalDateString,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export function sanitizeText(value: string): string {
  return value.replace(/\0/g, '').trim();
}
