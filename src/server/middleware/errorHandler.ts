import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  // 1. Zod Validation Errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Request payload failed schema validation.',
      details: err.issues.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }))
    });
  }

  // 2. Cancellation Unauthorized
  if (err.message === 'UNAUTHORIZED_CANCEL') {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'You are not authorized to cancel a reservation made by another user.'
    });
  }

  // 3. Inactive or Maintenance Room
  if (err.message && err.message.includes('maintenance')) {
    return res.status(400).json({
      error: 'ROOM_UNAVAILABLE',
      message: err.message
    });
  }

  console.error('Unhandled API Error:', err);
  const isProduction = process.env.NODE_ENV === 'production';

  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: isProduction ? 'An unexpected server error occurred.' : err.message
  });
}
