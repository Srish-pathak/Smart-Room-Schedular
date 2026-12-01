/**
 * Deterministic conflict solver, availability calculator, & time interval validation engine.
 */

export interface TimeSlot {
  startTime: string;
  endTime: string;
}

export interface BookingRecord extends TimeSlot {
  id?: string;
  bookingId?: string;
  roomId?: string;
  room_id?: string;
  status?: string;
  summary?: string;
  title?: string;
  purpose?: string;
  creatorName?: string;
  creator_name?: string;
}

export interface MaintenanceWindowRecord extends TimeSlot {
  id?: string;
  roomId: string;
  reason?: string;
}

export interface RoomRecord {
  id: string;
  name: string;
  capacity: number;
  features?: string[];
  facilities?: string[];
  amenities?: string[];
  equipment?: string[];
  building?: string;
  isActive?: boolean;
  operationalStatus?: string;
  maintenanceStatus?: string;
  bufferMinutes?: number;
}

export interface StructuredConflict {
  isActive: boolean;
  code?: string;
  message?: string;
  overlappingBooking: {
    summary: string;
    startTime: string;
    endTime: string;
    creatorName: string;
  };
  sisterRooms: Array<{ id: string; name: string; capacity: number; building?: string }>;
  advisorVacancyTime: string;
}

/**
 * Checks whether two time intervals overlap using half-open [start, end) semantics.
 * Adjacent intervals (e.g. 10:00-11:00 and 11:00-12:00) do NOT overlap unless bufferMs > 0.
 */
export function checkIntervalOverlap(
  startA: string | Date,
  endA: string | Date,
  startB: string | Date,
  endB: string | Date,
  bufferMinutes: number = 0
): boolean {
  const sA = new Date(startA).getTime();
  const eA = new Date(endA).getTime();
  const sB = new Date(startB).getTime();
  const eB = new Date(endB).getTime();

  if (isNaN(sA) || isNaN(eA) || isNaN(sB) || isNaN(eB)) {
    return false;
  }

  const bufferMs = Math.max(0, bufferMinutes) * 60 * 1000;
  return sA < eB + bufferMs && eA + bufferMs > sB;
}

/**
 * Normalizes legacy & modern booking statuses to check whether a booking blocks room availability.
 */
export function doesStatusBlockAvailability(
  status: string | undefined,
  pendingBlocksAvailability: boolean = false
): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  if (s === 'approved' || s === 'confirmed') return true;
  if (pendingBlocksAvailability && s === 'pending') return true;
  return false;
}

/**
 * Validates requested booking time intervals against institutional bounds.
 */
export function validateBookingInterval(
  startTime: string,
  endTime: string,
  isAdmin: boolean = false,
  minMinutes: number = 10,
  maxMinutes: number = 1440
): { valid: boolean; error?: string } {
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { valid: false, error: 'Invalid start or end time format. Expected ISO-8601 string.' };
  }

  if (start.getTime() >= end.getTime()) {
    return { valid: false, error: 'Invalid time interval: Start time must precede end time.' };
  }

  const durationMinutes = (end.getTime() - start.getTime()) / (60 * 1000);
  if (durationMinutes < minMinutes) {
    return { valid: false, error: `Minimum booking duration is ${minMinutes} minutes.` };
  }

  if (durationMinutes > maxMinutes) {
    return { valid: false, error: `Single reservation duration cannot exceed ${maxMinutes >= 1440 ? '24 hours' : `${maxMinutes} minutes`}.` };
  }

  const nowWithGrace = Date.now() - 5 * 60 * 1000;
  if (start.getTime() < nowWithGrace && !isAdmin) {
    return { valid: false, error: 'Past-time reservations are not permitted for non-administrative users.' };
  }

  return { valid: true };
}

/**
 * Detects collisions against blocking bookings and maintenance windows,
 * computing sister room recommendations and earliest open slot.
 */
export function findBookingConflicts(
  roomId: string,
  startTime: string,
  endTime: string,
  existingBookings: BookingRecord[],
  allRooms: RoomRecord[] = [],
  ignoreBookingId?: string,
  options?: {
    pendingBlocksAvailability?: boolean;
    maintenanceBlocks?: MaintenanceWindowRecord[];
    attendeeCount?: number;
  }
): StructuredConflict | null {
  const targetStart = new Date(startTime).getTime();
  const targetEnd = new Date(endTime).getTime();
  const durationMs = targetEnd - targetStart;
  const pendingBlocks = options?.pendingBlocksAvailability ?? false;
  const maintenanceBlocks = options?.maintenanceBlocks ?? [];
  const minCap = options?.attendeeCount ?? 1;

  const targetRoom = allRooms.find((r) => r.id === roomId);
  const roomBuffer = targetRoom?.bufferMinutes ?? 0;

  // Check maintenance block conflict first
  const conflictingMaint = maintenanceBlocks.find(
    (m) => m.roomId === roomId && checkIntervalOverlap(startTime, endTime, m.startTime, m.endTime, 0)
  );

  // Filter blocking bookings for this room
  const conflictingBookings = existingBookings.filter((b) => {
    const bId = b.id || b.bookingId;
    if (ignoreBookingId && bId === ignoreBookingId) return false;

    const bRoomId = b.roomId || b.room_id;
    if (bRoomId !== roomId) return false;

    if (!doesStatusBlockAvailability(b.status, pendingBlocks)) return false;

    return checkIntervalOverlap(startTime, endTime, b.startTime, b.endTime, roomBuffer);
  });

  if (!conflictingMaint && conflictingBookings.length === 0) {
    return null;
  }

  const blockingBooking = conflictingBookings[0];

  // Calculate Sister Rooms (operational, sufficient capacity, no overlapping bookings or maintenance)
  const sisterRooms = allRooms
    .filter((room) => {
      if (room.id === roomId) return false;
      if (room.isActive === false) return false;
      if (room.operationalStatus && room.operationalStatus !== 'available') return false;
      if (room.maintenanceStatus && room.maintenanceStatus !== 'operational') return false;
      if (room.capacity < minCap) return false;

      const sisterBuffer = room.bufferMinutes ?? 0;
      const hasMaintConflict = maintenanceBlocks.some(
        (m) => m.roomId === room.id && checkIntervalOverlap(startTime, endTime, m.startTime, m.endTime, 0)
      );
      if (hasMaintConflict) return false;

      const roomConflict = existingBookings.some((b) => {
        const bRoomId = b.roomId || b.room_id;
        if (bRoomId !== room.id) return false;
        if (!doesStatusBlockAvailability(b.status, pendingBlocks)) return false;
        return checkIntervalOverlap(startTime, endTime, b.startTime, b.endTime, sisterBuffer);
      });
      return !roomConflict;
    })
    .slice(0, 3)
    .map((r) => ({ id: r.id, name: r.name, capacity: r.capacity, building: r.building }));

  if (conflictingMaint) {
    return {
      isActive: true,
      code: 'MAINTENANCE_CONFLICT',
      message: `Room is blocked for scheduled maintenance: ${conflictingMaint.reason || 'Facility Maintenance'}.`,
      overlappingBooking: {
        summary: `Maintenance: ${conflictingMaint.reason || 'Scheduled Maintenance'}`,
        startTime: conflictingMaint.startTime,
        endTime: conflictingMaint.endTime,
        creatorName: 'Facilities Admin'
      },
      sisterRooms,
      advisorVacancyTime: conflictingMaint.endTime
    };
  }

  // Postponement advisor vacancy time
  const dateStr = startTime.split('T')[0];
  const sameDayBookings = existingBookings
    .filter((b) => {
      const bRoomId = b.roomId || b.room_id;
      if (bRoomId !== roomId) return false;
      if (!doesStatusBlockAvailability(b.status, pendingBlocks)) return false;
      return b.startTime.split('T')[0] === dateStr;
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  let earliestOpenStart: number | null = null;
  for (let i = 0; i < sameDayBookings.length; i++) {
    const currentEnd = new Date(sameDayBookings[i].endTime).getTime() + roomBuffer * 60 * 1000;
    if (currentEnd >= targetStart) {
      const nextBooking = sameDayBookings[i + 1];
      if (!nextBooking) {
        earliestOpenStart = currentEnd;
        break;
      } else {
        const nextStart = new Date(nextBooking.startTime).getTime() - roomBuffer * 60 * 1000;
        if (nextStart - currentEnd >= durationMs) {
          earliestOpenStart = currentEnd;
          break;
        }
      }
    }
  }

  if (!earliestOpenStart) {
    const lastBooking = sameDayBookings[sameDayBookings.length - 1];
    earliestOpenStart = lastBooking
      ? new Date(lastBooking.endTime).getTime() + roomBuffer * 60 * 1000
      : targetEnd;
  }

  return {
    isActive: true,
    code: 'BOOKING_CONFLICT',
    message: 'Requested slot overlaps with an existing reservation.',
    overlappingBooking: {
      summary: blockingBooking.summary || blockingBooking.title || blockingBooking.purpose || 'Existing Approved Session',
      startTime: blockingBooking.startTime,
      endTime: blockingBooking.endTime,
      creatorName: blockingBooking.creatorName || blockingBooking.creator_name || 'Campus Member'
    },
    sisterRooms,
    advisorVacancyTime: new Date(earliestOpenStart).toISOString()
  };
}
