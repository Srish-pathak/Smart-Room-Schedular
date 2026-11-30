import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db';
import { UpdateRoomStatusSchema } from '../types';

export const adminController = {
  async getAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await dbManager.getAnalytics();
      res.json(stats);
    } catch (err) {
      next(err);
    }
  },

  async updateRoomStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const validated = UpdateRoomStatusSchema.parse(req.body);

      const updated = await dbManager.updateRoomStatus(id, validated);
      if (!updated) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room with ID '${id}' was not found.`
        });
      }

      res.json({
        message: 'Room operational status updated successfully.',
        room: updated
      });
    } catch (err) {
      next(err);
    }
  }
};
