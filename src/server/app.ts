import express from 'express';
import { v1Router } from './routes/v1.js';
import { errorHandler } from './middleware/errorHandler.js';
import { handleAiRecommend } from './aiRecommend.js';
import { dbManager } from './db.js';
import { authMiddleware, requireAuth } from './middleware/auth.js';

export function createApiApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const allowedOrigin = process.env.CORS_ORIGIN;
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api/v1', v1Router);

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      version: '2.0.0',
      storageMode: dbManager.getStorageMode(),
      firestoreAuth: dbManager.getFirestoreAuthMode(),
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development'
    });
  });

  app.post('/api/ai/recommend', authMiddleware, requireAuth, async (req, res, next) => {
    try {
      const [rooms, bookings, maintenanceBlocks, config] = await Promise.all([
        dbManager.getRooms(undefined, req.authToken),
        dbManager.getAllBookings(req.authToken),
        dbManager.listMaintenanceBlocks(undefined, req.authToken),
        dbManager.getConfig(req.authToken)
      ]);
      const result = await handleAiRecommend({
        ...req.body,
        rooms,
        bookings,
        maintenanceBlocks,
        pendingBlocksAvailability: config.pendingBlocksAvailability
      });
      return res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.use(errorHandler);
  return app;
}
