import { Request, Response, NextFunction } from 'express';
import { AuthenticatedUser, UserRole } from '../types.js';
import { verifyFirebaseIdToken } from '../firebaseAuthVerify.js';
import { dbManager } from '../db.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authToken?: string;
    }
  }
}

/**
 * Auth Middleware:
 * - In production & development: Cryptographically verifies Firebase ID Token (RS256 JWT)
 *   and looks up the authoritative user role from the database (`users` table/collection).
 *   Never trusts client-supplied `x-user-role` headers or unsigned base64 tokens.
 * - In test mode (`NODE_ENV === 'test'`): Supports test user headers for unit/integration suites.
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const isTestEnv = process.env.NODE_ENV === 'test';
  const authHeader = req.headers.authorization;

  // Test environment shortcut for deterministic Vitest suites
  if (isTestEnv) {
    if (req.user) return next();
    const testRole = req.headers['x-user-role'] as UserRole | undefined;
    if (testRole) {
      req.user = {
        id: (req.headers['x-user-id'] as string) || 'usr-test-1',
        email: (req.headers['x-user-email'] as string) || 'test@iitbhu.ac.in',
        fullName: (req.headers['x-user-name'] as string) || 'Test User',
        role: testRole
      };
      return next();
    }
  }

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (!token) {
      return next();
    }

    try {
      const verified = await verifyFirebaseIdToken(token);
      req.authToken = token;

      const userProfile = await dbManager.resolveAuthoritativeRole(
        verified.uid,
        verified.email,
        token
      );

      req.user = {
        id: verified.uid,
        email: verified.email,
        fullName: userProfile.fullName || verified.name || verified.email.split('@')[0] || 'Campus Member',
        role: userProfile.role
      };
      return next();
    } catch (err: any) {
      // Attach explicit auth failure reason so protected routes return clear 401
      (req as any).authError = err?.message || 'Invalid or expired authentication token.';
      return next();
    }
  }

  next();
}

/**
 * Strict Auth Guard: Rejects unauthenticated requests or expired/invalid tokens with 401.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: (req as any).authError || 'Authentication is required. Please sign in.'
    });
  }
  next();
}
