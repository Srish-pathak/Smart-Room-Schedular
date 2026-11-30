import { Router } from 'express';
import { roomsController } from '../controllers/roomsController';
import { bookingsController } from '../controllers/bookingsController';
import { aiController } from '../controllers/aiController';
import { adminController } from '../controllers/adminController';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';

export const v1Router = Router();

// Apply auth middleware to all /api/v1 routes
v1Router.use(authMiddleware);

// Health Endpoint
v1Router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    service: 'Smart Room Scheduler API',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Rooms Routes
v1Router.get('/rooms', roomsController.listRooms);
v1Router.get('/rooms/availability', roomsController.getAvailability);
v1Router.get('/rooms/:id', roomsController.getRoomById);

// Bookings Routes
v1Router.post('/bookings', bookingsController.createBooking);
v1Router.get('/bookings/my', bookingsController.getMyBookings);
v1Router.patch('/bookings/:id/cancel', bookingsController.cancelBooking);
v1Router.get('/bookings/export/:id', bookingsController.exportIcs);

// AI Recommendation Route
v1Router.post('/ai/recommend', aiController.recommend);

// Admin Routes (Strict RBAC: Admin only)
v1Router.get('/admin/analytics', requireRole(['admin']), adminController.getAnalytics);
v1Router.patch('/admin/rooms/:id/status', requireRole(['admin']), adminController.updateRoomStatus);
