import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db.js';
import { CreateRoomSchema, QueryAvailabilitySchema, UpdateRoomSchema } from '../types.js';
import { findBookingConflicts, checkIntervalOverlap, doesStatusBlockAvailability } from '../../lib/conflictSolver.js';

function parseSlotWindow(date?: string, startTime?: string, endTime?: string): { startIso?: string; endIso?: string } {
  if (!startTime || !endTime) return {};
  if (startTime.includes('T') && endTime.includes('T')) {
    return { startIso: new Date(startTime).toISOString(), endIso: new Date(endTime).toISOString() };
  }
  if (date) {
    return {
      startIso: new Date(`${date}T${startTime}:00+05:30`).toISOString(),
      endIso: new Date(`${date}T${endTime}:00+05:30`).toISOString()
    };
  }
  return {};
}

export const roomsController = {
  async listRooms(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        capacity,
        building,
        department,
        floor,
        roomType,
        amenity,
        equipment,
        operationalStatus,
        isActive,
        search,
        date,
        startTime,
        endTime,
        availableOnly
      } = req.query;

      const token = req.authToken;

      const equipmentList =
        typeof equipment === 'string' && equipment.trim()
          ? equipment.split(',').map((s) => s.trim()).filter(Boolean)
          : Array.isArray(equipment)
          ? equipment.map((s) => String(s).trim()).filter(Boolean)
          : undefined;

      const filters: any = {};
      if (capacity) filters.capacity = Number(capacity);
      if (building) filters.building = String(building);
      if (department) filters.department = String(department);
      if (floor !== undefined && floor !== '') filters.floor = Number(floor);
      if (roomType) filters.roomType = String(roomType);
      if (amenity) filters.amenity = String(amenity);
      if (equipmentList) filters.equipment = equipmentList;
      if (operationalStatus) filters.operationalStatus = String(operationalStatus);
      if (isActive !== undefined) filters.isActive = isActive === 'true';
      if (search) filters.search = String(search);

      const rooms = await dbManager.getRooms(filters, token);

      const slot = parseSlotWindow(
        date ? String(date) : undefined,
        startTime ? String(startTime) : undefined,
        endTime ? String(endTime) : undefined
      );

      let enriched = rooms.map((r) => ({
        ...r,
        isAvailableForSlot: r.isActive && r.operationalStatus === 'available',
        slotConflictReason:
          !r.isActive || r.operationalStatus !== 'available'
            ? `Room status is ${r.operationalStatus}`
            : null
      }));

      if (slot.startIso && slot.endIso) {
        const [bookings, maintenanceBlocks, config] = await Promise.all([
          dbManager.getAllBookings(token),
          dbManager.listMaintenanceBlocks(undefined, token),
          dbManager.getConfig(token)
        ]);

        const holiday = config.holidays.find((h) => h.date === String(date));

        enriched = enriched.map((room) => {
          if (!room.isActive || room.operationalStatus !== 'available') {
            return room;
          }
          if (holiday) {
            return {
              ...room,
              isAvailableForSlot: false,
              slotConflictReason: `Campus holiday: ${holiday.name}`
            };
          }
          const conflict = findBookingConflicts(
            room.id,
            slot.startIso!,
            slot.endIso!,
            bookings,
            rooms as any,
            undefined,
            {
              pendingBlocksAvailability: config.pendingBlocksAvailability,
              maintenanceBlocks,
              attendeeCount: filters.capacity || 1
            }
          );
          if (conflict) {
            return {
              ...room,
              isAvailableForSlot: false,
              slotConflictReason: conflict.overlappingBooking.summary
            };
          }
          return {
            ...room,
            isAvailableForSlot: true,
            slotConflictReason: null
          };
        });
      }

      if (availableOnly === 'true') {
        enriched = enriched.filter((r) => r.isAvailableForSlot);
      }

      return res.json({
        total: enriched.length,
        data: enriched
      });
    } catch (err) {
      next(err);
    }
  },

  async getRoomById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const token = req.authToken;
      const room = await dbManager.getRoomById(id, token);

      if (!room) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room with ID '${id}' was not found.`
        });
      }

      const [activeBookings, maintenanceBlocks] = await Promise.all([
        dbManager.getBookingsForRoom(id, false, token),
        dbManager.listMaintenanceBlocks(id, token)
      ]);

      return res.json({
        room,
        upcomingBookings: activeBookings.filter((b) => b.status === 'Approved' || b.status === 'Pending'),
        maintenanceBlocks
      });
    } catch (err) {
      next(err);
    }
  },

  async getAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = QueryAvailabilitySchema.parse(req.query);
      const token = req.authToken;
      const targetDate = validated.date || new Date().toISOString().split('T')[0];

      const [rooms, allBookings, maintenanceBlocks, config] = await Promise.all([
        dbManager.getRooms(
          { isActive: true, building: validated.building },
          token
        ),
        dbManager.getAllBookings(token),
        dbManager.listMaintenanceBlocks(undefined, token),
        dbManager.getConfig(token)
      ]);

      const filteredRooms = validated.roomId ? rooms.filter((r) => r.id === validated.roomId) : rooms;
      const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

      const availabilityMatrix = filteredRooms.map((room) => {
        const roomBookings = allBookings.filter(
          (b) =>
            b.roomId === room.id &&
            doesStatusBlockAvailability(b.status, config.pendingBlocksAvailability)
        );
        const roomMaint = maintenanceBlocks.filter((m) => m.roomId === room.id);

        const slots = hours.map((h) => {
          const slotStart = `${targetDate}T${String(h).padStart(2, '0')}:00:00+05:30`;
          const slotEnd = `${targetDate}T${String(h + 1).padStart(2, '0')}:00:00+05:30`;

          const matchingBooking = roomBookings.find((b) =>
            checkIntervalOverlap(slotStart, slotEnd, b.startTime, b.endTime, room.bufferMinutes)
          );
          const matchingMaint = roomMaint.find((m) =>
            checkIntervalOverlap(slotStart, slotEnd, m.startTime, m.endTime, 0)
          );

          return {
            hour: `${String(h).padStart(2, '0')}:00`,
            isAvailable:
              room.operationalStatus === 'available' &&
              !matchingBooking &&
              !matchingMaint,
            conflictType: matchingMaint ? 'maintenance' : matchingBooking ? 'booking' : null,
            bookingTitle: matchingBooking?.title || matchingMaint?.reason || null
          };
        });

        return {
          roomId: room.id,
          roomName: room.name,
          roomNumber: room.roomNumber,
          building: room.building,
          capacity: room.capacity,
          operationalStatus: room.operationalStatus,
          maintenanceStatus: room.maintenanceStatus,
          slots
        };
      });

      return res.json({
        date: targetDate,
        matrix: availabilityMatrix
      });
    } catch (err) {
      next(err);
    }
  },

  async createRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateRoomSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };
      const created = await dbManager.createRoom(validated as any, actor, req.authToken);

      return res.status(201).json({
        message: 'Room created successfully.',
        room: created
      });
    } catch (err) {
      next(err);
    }
  },

  async updateRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const validated = UpdateRoomSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };
      const updated = await dbManager.updateRoom(id, validated as any, actor, req.authToken);

      if (!updated) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room '${id}' was not found.`
        });
      }

      return res.json({
        message: 'Room updated successfully.',
        room: updated
      });
    } catch (err) {
      next(err);
    }
  },

  async deleteRoom(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const actor = { id: req.user!.id, email: req.user!.email };
      const ok = await dbManager.deleteRoom(id, actor, req.authToken);
      if (!ok) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room '${id}' was not found.`
        });
      }
      return res.json({
        message: 'Room deactivated or deleted safely.'
      });
    } catch (err) {
      next(err);
    }
  }
};
