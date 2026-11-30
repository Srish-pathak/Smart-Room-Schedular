import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db';
import { QueryAvailabilitySchema } from '../types';

export const roomsController = {
  async listRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const { capacity, building, floor, roomType, amenity, isActive } = req.query;

      const filters: any = {};
      if (capacity) filters.capacity = Number(capacity);
      if (building) filters.building = String(building);
      if (floor) filters.floor = Number(floor);
      if (roomType) filters.roomType = String(roomType);
      if (amenity) filters.amenity = String(amenity);
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const rooms = await dbManager.getRooms(filters);
      res.json({
        total: rooms.length,
        data: rooms
      });
    } catch (err) {
      next(err);
    }
  },

  async getRoomById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const room = await dbManager.getRoomById(id);

      if (!room) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room with ID '${id}' was not found.`
        });
      }

      const activeBookings = await dbManager.getBookingsForRoom(id, true);

      res.json({
        room,
        upcomingBookings: activeBookings
      });
    } catch (err) {
      next(err);
    }
  },

  async getAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = QueryAvailabilitySchema.parse(req.query);
      const targetDate = validated.date || new Date().toISOString().split('T')[0];

      const rooms = await dbManager.getRooms({ isActive: true });
      const allActiveBookings = await dbManager.getAllActiveBookings();

      // Filter bookings on target date
      const dateBookings = allActiveBookings.filter(b => b.startTime.startsWith(targetDate));

      // Generate 1-hour time slots from 08:00 to 20:00
      const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
      const availabilityMatrix = rooms.map(room => {
        const roomBookings = dateBookings.filter(b => b.roomId === room.id);

        const slots = hours.map(h => {
          const slotStart = new Date(`${targetDate}T${String(h).padStart(2, '0')}:00:00.000Z`).getTime();
          const slotEnd = new Date(`${targetDate}T${String(h + 1).padStart(2, '0')}:00:00.000Z`).getTime();

          const isOccupied = roomBookings.some(b => {
            const bStart = new Date(b.startTime).getTime();
            const bEnd = new Date(b.endTime).getTime();
            return slotStart < bEnd && slotEnd > bStart;
          });

          return {
            hour: `${String(h).padStart(2, '0')}:00`,
            isAvailable: !isOccupied && room.maintenanceStatus === 'operational'
          };
        });

        return {
          roomId: room.id,
          roomName: room.name,
          capacity: room.capacity,
          maintenanceStatus: room.maintenanceStatus,
          slots
        };
      });

      res.json({
        date: targetDate,
        matrix: availabilityMatrix
      });
    } catch (err) {
      next(err);
    }
  }
};
