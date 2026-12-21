import { Router } from 'express';
import { roomsController } from '../controllers/roomsController.js';
import { bookingsController } from '../controllers/bookingsController.js';
import { aiController } from '../controllers/aiController.js';
import { adminController } from '../controllers/adminController.js';
import { authMiddleware, requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { dbManager } from '../db.js';
import { z } from 'zod';

export const v1Router = Router();

// Attach verified user context when Authorization header is provided
v1Router.use(authMiddleware);

// Health & System Status (Public)
v1Router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '2.0.0',
    service: 'Campus Room Scheduler API',
    storageMode: dbManager.getStorageMode(),
    firestoreAuth: dbManager.getFirestoreAuthMode(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== ''),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Institutional Config & Catalog (Public Read)
v1Router.get('/config', adminController.getConfig);
v1Router.get('/rooms', roomsController.listRooms);
v1Router.get('/rooms/availability', roomsController.getAvailability);
v1Router.get('/rooms/:id', roomsController.getRoomById);
v1Router.get('/bookings/export/:id', bookingsController.exportIcs);

// Auth Session Endpoints
v1Router.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

const SyncProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  requestedRole: z.enum(['student', 'faculty']).optional(),
  department: z.string().trim().max(120).optional()
});

v1Router.post('/auth/sync', requireAuth, async (req, res, next) => {
  try {
    const parsed = SyncProfileSchema.parse(req.body || {});
    const profile = await dbManager.syncUserProfile(
      {
        id: req.user!.id,
        email: req.user!.email,
        fullName: parsed.fullName || req.user!.fullName,
        requestedRole: parsed.requestedRole,
        department: parsed.department
      },
      req.authToken
    );
    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});

// Schedule Visibility & Dashboard Feed (Authenticated Users)
v1Router.get('/bookings/schedule', requireAuth, bookingsController.getSchedule);
v1Router.get('/bookings/my', requireAuth, bookingsController.getMyBookings);
v1Router.post('/bookings', requireAuth, bookingsController.createBooking);
v1Router.patch('/bookings/:id/cancel', requireAuth, bookingsController.cancelBooking);

// AI / Algorithmic Room Allocator (Authenticated or catalog evaluation)
v1Router.post('/ai/recommend', requireAuth, aiController.recommend);

// Admin Endpoints (Strict Server-Authoritative RBAC)
v1Router.get('/admin/analytics', requireAuth, requireRole(['admin']), adminController.getAnalytics);
v1Router.get('/admin/audit-logs', requireAuth, requireRole(['admin']), adminController.listAuditLogs);
v1Router.patch('/admin/config', requireAuth, requireRole(['admin']), adminController.updateConfig);

v1Router.post('/admin/rooms', requireAuth, requireRole(['admin']), roomsController.createRoom);
v1Router.patch('/admin/rooms/:id', requireAuth, requireRole(['admin']), roomsController.updateRoom);
v1Router.patch('/admin/rooms/:id/status', requireAuth, requireRole(['admin']), adminController.updateRoomStatus);
v1Router.delete('/admin/rooms/:id', requireAuth, requireRole(['admin']), roomsController.deleteRoom);

v1Router.get('/admin/bookings', requireAuth, requireRole(['admin']), bookingsController.listAllBookingsAdmin);
v1Router.patch('/admin/bookings/:id/approve', requireAuth, requireRole(['admin']), bookingsController.approveBooking);
v1Router.patch('/admin/bookings/:id/reject', requireAuth, requireRole(['admin']), bookingsController.rejectBooking);

v1Router.get('/admin/maintenance', requireAuth, requireRole(['admin']), adminController.listMaintenance);
v1Router.post('/admin/maintenance', requireAuth, requireRole(['admin']), adminController.createMaintenance);
v1Router.delete('/admin/maintenance/:id', requireAuth, requireRole(['admin']), adminController.deleteMaintenance);

v1Router.get('/admin/users', requireAuth, requireRole(['admin']), adminController.listUsers);
v1Router.patch('/admin/users/:id/role', requireAuth, requireRole(['admin']), adminController.updateUserRole);
