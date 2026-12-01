import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db.js';
import {
  CreateMaintenanceSchema,
  UpdateInstitutionalConfigSchema,
  UpdateRoomStatusSchema
} from '../types.js';
import { z } from 'zod';

const UpdateUserRoleSchema = z.object({
  role: z.enum(['student', 'faculty', 'admin'])
});

export const adminController = {
  async getAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const [stats, recentAuditLogs] = await Promise.all([
        dbManager.getAnalytics(req.authToken),
        dbManager.listAuditLogs(20, req.authToken)
      ]);
      return res.json({
        ...stats,
        recentAuditLogs
      });
    } catch (err) {
      next(err);
    }
  },

  async updateRoomStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const validated = UpdateRoomStatusSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };

      const updated = await dbManager.updateRoomStatus(id, validated, actor, req.authToken);
      if (!updated) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room with ID '${id}' was not found.`
        });
      }

      return res.json({
        message: 'Room operational status updated successfully.',
        room: updated
      });
    } catch (err) {
      next(err);
    }
  },

  async getConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const config = await dbManager.getConfig(req.authToken);
      return res.json(config);
    } catch (err) {
      next(err);
    }
  },

  async updateConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UpdateInstitutionalConfigSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };
      const updated = await dbManager.updateConfig(validated as any, actor, req.authToken);
      return res.json({
        message: 'Institutional configuration saved successfully.',
        config: updated
      });
    } catch (err) {
      next(err);
    }
  },

  async listMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      const { roomId } = req.query;
      const blocks = await dbManager.listMaintenanceBlocks(
        roomId ? String(roomId) : undefined,
        req.authToken
      );
      return res.json({ total: blocks.length, blocks });
    } catch (err) {
      next(err);
    }
  },

  async createMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateMaintenanceSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };
      const room = await dbManager.getRoomById(validated.roomId, req.authToken);
      if (!room) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room '${validated.roomId}' was not found.`
        });
      }

      const block = await dbManager.createMaintenanceBlock(
        {
          roomId: validated.roomId,
          startTime: validated.startTime,
          endTime: validated.endTime,
          reason: validated.reason
        },
        actor,
        req.authToken
      );

      return res.status(201).json({
        message: 'Maintenance period scheduled.',
        block
      });
    } catch (err) {
      next(err);
    }
  },

  async deleteMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const actor = { id: req.user!.id, email: req.user!.email };
      await dbManager.deleteMaintenanceBlock(id, actor, req.authToken);
      return res.json({ message: 'Maintenance period removed.' });
    } catch (err) {
      next(err);
    }
  },

  async listUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await dbManager.listUsers(req.authToken);
      return res.json({ total: users.length, users });
    } catch (err) {
      next(err);
    }
  },

  async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const validated = UpdateUserRoleSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };
      const updated = await dbManager.updateUserRole(id, validated.role, actor, req.authToken);
      if (!updated) {
        return res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: `User '${id}' was not found.`
        });
      }
      return res.json({
        message: `Role updated to ${validated.role}.`,
        user: updated
      });
    } catch (err) {
      next(err);
    }
  },

  async listAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
      const logs = await dbManager.listAuditLogs(limit, req.authToken);
      return res.json({ total: logs.length, logs });
    } catch (err) {
      next(err);
    }
  }
};
