import { Request, Response, NextFunction } from 'express';
import { AuthenticatedUser, UserRole } from '../types';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Auth Middleware
 * Inspects Authorization Bearer token, custom headers (for testing/development),
 * or session tokens to inject `req.user`.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const devRoleHeader = req.headers['x-user-role'] as UserRole;
  const devIdHeader = req.headers['x-user-id'] as string;
  const devEmailHeader = req.headers['x-user-email'] as string;

  // 1. Support developer / test override headers
  if (devRoleHeader) {
    req.user = {
      id: devIdHeader || 'usr-test-1',
      email: devEmailHeader || 'test@university.edu',
      fullName: 'Test User',
      role: devRoleHeader
    };
    return next();
  }

  // 2. Decode standard Bearer Token
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      // Decode Base64 token payload if passed from client session
      const decodedStr = Buffer.from(token, 'base64').toString('utf-8');
      const parsed = JSON.parse(decodedStr);
      req.user = {
        id: parsed.uid || parsed.id || 'usr-anon',
        email: parsed.email || 'user@university.edu',
        fullName: parsed.name || parsed.fullName || 'University Member',
        role: parsed.role || 'student'
      };
      return next();
    } catch {
      // If it's a Supabase JWT or opaque token, extract fallback or proceed
      req.user = {
        id: 'usr-authenticated',
        email: 'user@university.edu',
        fullName: 'Campus Member',
        role: 'student'
      };
      return next();
    }
  }

  // Default anonymous guest identity with student role for public exploration
  req.user = {
    id: 'usr-guest-default',
    email: 'guest@university.edu',
    fullName: 'Guest Visitor',
    role: 'student'
  };

  next();
}
