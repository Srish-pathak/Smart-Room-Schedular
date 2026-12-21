import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db.js';
import { CreateBookingSchema, RejectBookingSchema } from '../types.js';
import { validateBookingInterval } from '../../lib/conflictSolver.js';

/** RFC 5545 §3.3.11 TEXT escaping: prevents broken files and injected iCalendar properties. */
export function escapeIcsText(value: unknown): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

export function generateIcsContent(booking: any, room: any): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatUtcDate = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

  const startIso = formatUtcDate(new Date(booking.startTime));
  const endIso = formatUtcDate(new Date(booking.endTime));
  const createdIso = formatUtcDate(new Date(booking.createdAt || new Date()));

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Campus Room Scheduler//IIT BHU Varanasi//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(booking.id)}@campus-room-scheduler`,
    `DTSTAMP:${createdIso}`,
    `DTSTART:${startIso}`,
    `DTEND:${endIso}`,
    `SUMMARY:${escapeIcsText(booking.title)}`,
    `DESCRIPTION:${escapeIcsText(
      `${booking.purpose || 'Campus Room Reservation'} (Type: ${booking.bookingType || 'Academic'}, Attendees: ${booking.attendeeCount || 1}, Booked by ${booking.creatorName})`
    )}`,
    `LOCATION:${escapeIcsText(room ? `${room.name}, ${room.building}` : 'Campus Room')}`,
    `STATUS:${booking.status === 'Approved' ? 'CONFIRMED' : 'TENTATIVE'}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

function buildGoogleCalendarUrl(booking: any, room: any): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatIso = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

  const dates = `${formatIso(new Date(booking.startTime))}/${formatIso(new Date(booking.endTime))}`;
  const text = encodeURIComponent(booking.title);
  const details = encodeURIComponent(`${booking.purpose || 'Campus Room Reservation'} - Reserved by ${booking.creatorName}`);
  const location = encodeURIComponent(room ? `${room.name}, ${room.building}` : 'Campus');

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}&location=${location}`;
}

async function enrichBookings(bookings: any[], token?: string) {
  const rooms = await dbManager.getRooms(undefined, token);
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  return bookings.map((b) => {
    const room = roomMap.get(b.roomId);
    return {
      ...b,
      summary: b.title,
      roomName: room?.name || 'Campus Room',
      roomBuilding: room?.building || 'Campus',
      roomNumber: room?.roomNumber || 'Room',
      googleCalendarUrl: buildGoogleCalendarUrl(b, room),
      icsDownloadUrl: `/api/v1/bookings/export/${b.id}.ics`
    };
  });
}

export const bookingsController = {
  async createBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateBookingSchema.parse(req.body);
      const user = req.user!;
      const token = req.authToken;
      const isAdmin = user.role === 'admin';

      const config = await dbManager.getConfig(token);
      const intervalCheck = validateBookingInterval(
        validated.startTime,
        validated.endTime,
        isAdmin,
        config.minBookingMinutes,
        config.maxBookingMinutes
      );
      if (!intervalCheck.valid) {
        return res.status(400).json({
          error: 'INVALID_TIME_INTERVAL',
          message: intervalCheck.error
        });
      }

      const room = await dbManager.getRoomById(validated.roomId, token);
      if (!room) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room '${validated.roomId}' does not exist.`
        });
      }

      if (!room.isActive || room.operationalStatus !== 'available') {
        return res.status(400).json({
          error: 'ROOM_UNAVAILABLE',
          message: `Room '${room.name}' is currently ${room.operationalStatus} and cannot be booked.`
        });
      }

      if (validated.attendeeCount > room.capacity) {
        return res.status(400).json({
          error: 'CAPACITY_EXCEEDED',
          message: `Attendee count (${validated.attendeeCount}) exceeds capacity of '${room.name}' (${room.capacity} seats).`
        });
      }

      const result = await dbManager.createBookingAtomic(
        {
          roomId: validated.roomId,
          userId: user.id,
          title: validated.title,
          purpose: validated.purpose,
          bookingType: validated.bookingType,
          startTime: validated.startTime,
          endTime: validated.endTime,
          creatorName: user.fullName,
          creatorEmail: user.email,
          attendeeCount: validated.attendeeCount,
          isAdmin
        },
        token
      );

      if ('conflict' in result) {
        return res.status(409).json(result.conflict);
      }

      const booking = {
        ...result.booking,
        summary: result.booking.title,
        roomName: room.name,
        roomBuilding: room.building,
        roomNumber: room.roomNumber
      };

      const gcalUrl = buildGoogleCalendarUrl(booking, room);

      return res.status(201).json({
        message:
          booking.status === 'Approved'
            ? 'Room reservation confirmed successfully.'
            : 'Booking request submitted and pending administrator approval.',
        booking,
        calendarLinks: {
          googleCalendarUrl: gcalUrl,
          icsDownloadUrl: `/api/v1/bookings/export/${booking.id}.ics`
        }
      });
    } catch (err) {
      next(err);
    }
  },

  async getMyBookings(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const token = req.authToken;
      const { status, page = '1', limit = '50' } = req.query;

      let bookings = await dbManager.getBookingsByUser(user.id, user.email, token);
      if (status && status !== 'all') {
        const st = String(status).toLowerCase();
        bookings = bookings.filter((b) => b.status.toLowerCase() === st);
      }

      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
      const total = bookings.length;
      const paged = bookings.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      const enhanced = await enrichBookings(paged, token);
      return res.json({
        total,
        page: pageNum,
        limit: limitNum,
        bookings: enhanced
      });
    } catch (err) {
      next(err);
    }
  },

  async getSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.authToken;
      const { date, startDate, endDate, roomId } = req.query;

      const [allBookings, maintenanceBlocks] = await Promise.all([
        dbManager.getAllBookings(token),
        dbManager.listMaintenanceBlocks(roomId ? String(roomId) : undefined, token)
      ]);

      let bookings = allBookings.filter(
        (b) => b.status === 'Approved' || b.status === 'Pending' || b.status === 'Completed'
      );

      if (roomId && roomId !== 'all') {
        bookings = bookings.filter((b) => b.roomId === String(roomId));
      }
      if (date) {
        bookings = bookings.filter((b) => b.date === String(date));
      } else if (startDate && endDate) {
        bookings = bookings.filter(
          (b) => b.date >= String(startDate) && b.date <= String(endDate)
        );
      }

      const enhanced = await enrichBookings(bookings, token);
      return res.json({
        total: enhanced.length,
        bookings: enhanced,
        maintenanceBlocks
      });
    } catch (err) {
      next(err);
    }
  },

  async listAllBookingsAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.authToken;
      const { status, roomId, date, search, page = '1', limit = '50' } = req.query;

      let bookings = await dbManager.getAllBookings(token);

      if (status && status !== 'all') {
        bookings = bookings.filter((b) => b.status.toLowerCase() === String(status).toLowerCase());
      }
      if (roomId && roomId !== 'all') {
        bookings = bookings.filter((b) => b.roomId === String(roomId));
      }
      if (date) {
        bookings = bookings.filter((b) => b.date === String(date));
      }

      let enhanced = await enrichBookings(bookings, token);

      if (search && String(search).trim() !== '') {
        const q = String(search).trim().toLowerCase();
        enhanced = enhanced.filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.roomName.toLowerCase().includes(q) ||
            b.creatorName.toLowerCase().includes(q) ||
            b.creatorEmail.toLowerCase().includes(q)
        );
      }

      // Most urgent (Pending first, then newest)
      enhanced.sort((a, b) => {
        if (a.status === 'Pending' && b.status !== 'Pending') return -1;
        if (b.status === 'Pending' && a.status !== 'Pending') return 1;
        return (b.startTime || '').localeCompare(a.startTime || '');
      });

      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
      const total = enhanced.length;
      const paged = enhanced.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      return res.json({
        total,
        page: pageNum,
        limit: limitNum,
        bookings: paged
      });
    } catch (err) {
      next(err);
    }
  },

  async approveBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const actor = { id: req.user!.id, email: req.user!.email };
      const result = await dbManager.approveBookingAtomic(id, actor, req.authToken);

      if ('conflict' in result) {
        return res.status(409).json(result.conflict);
      }

      const [enhanced] = await enrichBookings([result.booking], req.authToken);
      return res.json({
        message: 'Booking approved and slot confirmed.',
        booking: enhanced
      });
    } catch (err) {
      next(err);
    }
  },

  async rejectBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const validated = RejectBookingSchema.parse(req.body);
      const actor = { id: req.user!.id, email: req.user!.email };

      const rejected = await dbManager.rejectBooking(id, validated.reason, actor, req.authToken);
      if (!rejected) {
        return res.status(404).json({
          error: 'BOOKING_NOT_FOUND',
          message: `Booking '${id}' was not found.`
        });
      }

      const [enhanced] = await enrichBookings([rejected], req.authToken);
      return res.json({
        message: 'Booking request rejected.',
        booking: enhanced
      });
    } catch (err) {
      next(err);
    }
  },

  async cancelBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const user = req.user!;
      const isAdmin = user.role === 'admin';

      const cancelled = await dbManager.cancelBooking(id, user.id, isAdmin, user.email, req.authToken);

      if (!cancelled) {
        return res.status(404).json({
          error: 'BOOKING_NOT_FOUND',
          message: `Booking with ID '${id}' was not found.`
        });
      }

      return res.json({
        message: 'Reservation has been cancelled and the room slot is now free.',
        booking: cancelled
      });
    } catch (err) {
      next(err);
    }
  },

  async exportIcs(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id.replace(/\.ics$/, '');
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) {
        return res.status(404).send('Booking not found');
      }
      const booking = await dbManager.getBookingById(id, req.authToken);

      if (!booking) {
        return res.status(404).send('Booking not found');
      }

      const room = await dbManager.getRoomById(booking.roomId, req.authToken);
      const ics = generateIcsContent(booking, room);

      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="reservation-${booking.id}.ics"`);
      return res.send(ics);
    } catch (err) {
      next(err);
    }
  }
};
