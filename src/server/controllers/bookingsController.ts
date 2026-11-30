import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db';
import { CreateBookingSchema } from '../types';

function generateIcsContent(booking: any, room: any): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatUtcDate = (d: Date) => {
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  };

  const startIso = formatUtcDate(new Date(booking.startTime));
  const endIso = formatUtcDate(new Date(booking.endTime));
  const createdIso = formatUtcDate(new Date(booking.createdAt));

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Smart Room Scheduler//Campus System//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@smartroomscheduler.edu`,
    `DTSTAMP:${createdIso}`,
    `DTSTART:${startIso}`,
    `DTEND:${endIso}`,
    `SUMMARY:${booking.title}`,
    `DESCRIPTION:${booking.purpose || 'Campus Room Reservation'} (Booked by ${booking.creatorName})`,
    `LOCATION:${room ? `${room.name}, ${room.building}` : 'Campus Room'}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

function buildGoogleCalendarUrl(booking: any, room: any): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatIso = (d: Date) => {
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  };

  const dates = `${formatIso(new Date(booking.startTime))}/${formatIso(new Date(booking.endTime))}`;
  const text = encodeURIComponent(booking.title);
  const details = encodeURIComponent(`${booking.purpose || 'Smart Room Reservation'} - Reserved for ${booking.creatorName}`);
  const location = encodeURIComponent(room ? `${room.name}, ${room.building}` : 'Campus');

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}&location=${location}`;
}

export const bookingsController = {
  async createBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateBookingSchema.parse(req.body);
      const user = req.user || {
        id: 'usr-guest-1',
        email: 'guest@university.edu',
        fullName: 'Campus Member',
        role: 'student'
      };

      const start = new Date(validated.startTime).getTime();
      const end = new Date(validated.endTime).getTime();
      const durationMin = (end - start) / (60 * 1000);

      if (durationMin < 10) {
        return res.status(400).json({
          error: 'INVALID_DURATION',
          message: 'Booking duration must be at least 10 minutes.'
        });
      }

      if (durationMin > 1440) {
        return res.status(400).json({
          error: 'INVALID_DURATION',
          message: 'Single booking duration cannot exceed 24 hours.'
        });
      }

      // Check room existence first
      const room = await dbManager.getRoomById(validated.roomId);
      if (!room) {
        return res.status(404).json({
          error: 'ROOM_NOT_FOUND',
          message: `Room '${validated.roomId}' does not exist.`
        });
      }

      if (!room.isActive || room.maintenanceStatus !== 'operational') {
        return res.status(400).json({
          error: 'ROOM_UNAVAILABLE',
          message: `Room '${room.name}' is currently offline for maintenance.`
        });
      }

      // Concurrency Atomic Reservation
      const result = await dbManager.createBookingAtomic({
        roomId: validated.roomId,
        userId: user.id,
        title: validated.title,
        purpose: validated.purpose,
        startTime: validated.startTime,
        endTime: validated.endTime,
        creatorName: user.fullName,
        creatorEmail: user.email,
        attendeeCount: validated.attendeeCount
      });

      if (result.success === false) {
        return res.status(409).json(result.conflict);
      }

      const booking = result.booking;
      const gcalUrl = buildGoogleCalendarUrl(booking, room);

      return res.status(201).json({
        message: 'Room reservation confirmed successfully.',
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
      const userId = req.user?.id || 'usr-student-1';
      const bookings = await dbManager.getBookingsByUser(userId);

      // Enhance with room information
      const enhanced = await Promise.all(
        bookings.map(async b => {
          const room = await dbManager.getRoomById(b.roomId);
          return {
            ...b,
            roomName: room?.name || 'Campus Room',
            roomBuilding: room?.building || 'Main Campus',
            roomNumber: room?.roomNumber || 'Room',
            googleCalendarUrl: buildGoogleCalendarUrl(b, room),
            icsDownloadUrl: `/api/v1/bookings/export/${b.id}.ics`
          };
        })
      );

      res.json({
        total: enhanced.length,
        bookings: enhanced
      });
    } catch (err) {
      next(err);
    }
  },

  async cancelBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = req.user?.id || 'usr-student-1';
      const isAdmin = req.user?.role === 'admin';

      const cancelled = await dbManager.cancelBooking(id, userId, isAdmin);

      if (!cancelled) {
        return res.status(404).json({
          error: 'BOOKING_NOT_FOUND',
          message: `Booking with ID '${id}' was not found.`
        });
      }

      res.json({
        message: 'Reservation has been successfully cancelled.',
        booking: cancelled
      });
    } catch (err) {
      next(err);
    }
  },

  async exportIcs(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id.replace('.ics', '');
      const booking = await dbManager.getBookingById(id);

      if (!booking) {
        return res.status(404).send('Booking not found');
      }

      const room = await dbManager.getRoomById(booking.roomId);
      const ics = generateIcsContent(booking, room);

      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="reservation-${booking.id}.ics"`);
      return res.send(ics);
    } catch (err) {
      next(err);
    }
  }
};
