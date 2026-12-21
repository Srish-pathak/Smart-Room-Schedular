import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: err.issues[0]?.message || 'Request payload failed validation.',
      details: err.issues.map((e) => ({
        field: e.path.join('.'),
        message: e.message
      }))
    });
  }

  const msg: string = String(err?.message || '');

  if (msg === 'UNAUTHORIZED_CANCEL') {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'You are not authorized to cancel a reservation made by another user.'
    });
  }

  if (msg === 'BOOKING_NOT_FOUND') {
    return res.status(404).json({
      error: 'BOOKING_NOT_FOUND',
      message: 'Booking was not found.'
    });
  }

  if (msg.startsWith('INVALID_STATE:')) {
    return res.status(400).json({
      error: 'INVALID_STATE_TRANSITION',
      message: msg.replace('INVALID_STATE:', '').trim()
    });
  }

  if (
    msg.includes('maintenance') ||
    msg.includes('exceeds room') ||
    msg.includes('Minimum booking duration') ||
    msg.includes('Maximum single booking duration') ||
    msg.includes('Start time must be earlier') ||
    msg.includes('holiday') ||
    msg.includes('not open for bookings') ||
    msg.includes('only available between') ||
    msg.includes('days in advance') ||
    msg.includes('Past-time reservations')
  ) {
    return res.status(400).json({
      error: 'BOOKING_RULE_VIOLATION',
      message: msg
    });
  }

  if (msg.includes('PERMISSION_DENIED') || msg.includes('(403)')) {
    console.error(
      'Firestore permission denied. Configure FIREBASE_SERVICE_ACCOUNT on the server or deploy firestore.rules.',
      msg
    );
    return res.status(403).json({
      error: 'DATABASE_PERMISSION_DENIED',
      message:
        'The database rejected this action for your account. Please contact the room administrator if this keeps happening.'
    });
  }

  if (err?.status === 409) {
    return res.status(409).json({
      error: 'BOOKING_CONFLICT',
      message: msg || 'Time slot conflict detected.'
    });
  }

  console.error('Unhandled API Error:', err);
  const isProduction = process.env.NODE_ENV === 'production';

  return res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: isProduction ? 'An unexpected server error occurred.' : msg || 'Server error'
  });
}
