import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db';
import { AIRecommendSchema } from '../types';
import { handleAiRecommend } from '../aiRecommend';

export const aiController = {
  async recommend(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = AIRecommendSchema.parse(req.body);
      const token = req.authToken;

      // Always fetch real inventory, bookings, maintenance windows, and policy from DB
      const [rooms, bookings, maintenanceBlocks, config] = await Promise.all([
        dbManager.getRooms(undefined, token),
        dbManager.getAllBookings(token),
        dbManager.listMaintenanceBlocks(undefined, token),
        dbManager.getConfig(token)
      ]);

      const result = await handleAiRecommend({
        ...validated,
        rooms,
        bookings,
        maintenanceBlocks,
        pendingBlocksAvailability: config.pendingBlocksAvailability
      });

      return res.json(result);
    } catch (err) {
      next(err);
    }
  }
};
