import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { findUserById } from './db.ts';

const BCRYPT_ROUNDS = 10;

// Uses process.env.JWT_SECRET when provided; falls back to an ephemeral in-memory secret
// so no signing secret is ever hardcoded in source code.
const runtimeJwtSecret =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN?.trim() || '7d';

export interface AuthPayload {
  sub: string;
  email: string;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    name: string;
  };
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, runtimeJwtSecret, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: 'taskflow-api',
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, runtimeJwtSecret, {
      algorithms: ['HS256'],
      issuer: 'taskflow-api',
    }) as jwt.JwtPayload;

    const userId = typeof decoded.sub === 'string' ? decoded.sub : '';
    const user = userId ? await findUserById(userId) : undefined;
    if (!user) {
      res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
      return;
    }

    req.user = {
      userId: user.userId,
      email: user.email,
      name: user.name,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
  }
}
