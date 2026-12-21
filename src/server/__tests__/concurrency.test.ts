import { describe, it, expect, beforeEach } from 'vitest';
import { dbManager, SEED_ROOMS } from '../db';

// Dates relative to today so the suite never drifts into the past.
const d = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

describe('Concurrency Engine, Availability Policy & Booking Mutex', () => {
  beforeEach(() => {
    dbManager.resetMemoryStore();
  });

  it('guarantees serializability under concurrent load: exactly 1 succeeds and 4 receive BOOKING_CONFLICT', async () => {
    const targetRoom = SEED_ROOMS[0]; // requiresApproval: false
    const startTime = `${d(1)}T14:00:00.000Z`;
    const endTime = `${d(1)}T15:30:00.000Z`;

    const concurrentRequests = Array.from({ length: 5 }, (_, i) => ({
      roomId: targetRoom.id,
      userId: `usr-student-${i + 1}`,
      title: `Concurrent Request #${i + 1}`,
      purpose: 'Simultaneous booking contention test',
      startTime,
      endTime,
      creatorName: `Contender ${i + 1}`,
      creatorEmail: `contender${i + 1}@iitbhu.ac.in`,
      attendeeCount: 30
    }));

    const results = await Promise.all(
      concurrentRequests.map((req) => dbManager.createBookingAtomic(req))
    );

    const successes = results.filter((r) => r.success);
    const conflicts = results.filter((r) => !r.success);

    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(4);

    const firstConflict = conflicts[0];
    if (firstConflict && 'conflict' in firstConflict) {
      expect(firstConflict.conflict.code).toBe('BOOKING_CONFLICT');
      expect(firstConflict.conflict.conflictingBooking.startTime).toBe(startTime);
      expect(firstConflict.conflict.conflictingBooking.endTime).toBe(endTime);
      expect(Array.isArray(firstConflict.conflict.sisterRooms)).toBe(true);
      expect(firstConflict.conflict.nextAvailableSlot?.startTime).toBe(endTime);
    }
  });

  it('permits adjacent back-to-back half-open intervals [start, end) without conflict', async () => {
    const room = SEED_ROOMS[1]; // S-201, bufferMinutes: 0

    const booking1 = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-1',
      title: 'Morning Seminar',
      startTime: `${d(2)}T10:00:00.000Z`,
      endTime: `${d(2)}T11:00:00.000Z`,
      creatorName: 'Alice',
      creatorEmail: 'alice@iitbhu.ac.in'
    });

    const booking2 = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-faculty-1',
      title: 'Midday Lecture',
      startTime: `${d(2)}T11:00:00.000Z`,
      endTime: `${d(2)}T12:00:00.000Z`,
      creatorName: 'Prof. Davis',
      creatorEmail: 'davis@iitbhu.ac.in'
    });

    expect(booking1.success).toBe(true);
    expect(booking2.success).toBe(true);
  });

  it('enforces explicit turnover bufferMinutes when configured on a room', async () => {
    const room = SEED_ROOMS[1];
    await dbManager.updateRoom(
      room.id,
      { bufferMinutes: 15 },
      { id: 'usr-admin', email: 'admin@iitbhu.ac.in' }
    );

    const booking1 = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-1',
      title: 'Session With Buffer',
      startTime: `${d(3)}T10:00:00.000Z`,
      endTime: `${d(3)}T11:00:00.000Z`,
      creatorName: 'Alice',
      creatorEmail: 'alice@iitbhu.ac.in'
    });
    expect(booking1.success).toBe(true);

    // 11:00 violates 15-minute turnover buffer
    const immediateNext = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-2',
      title: 'Too Close Session',
      startTime: `${d(3)}T11:00:00.000Z`,
      endTime: `${d(3)}T12:00:00.000Z`,
      creatorName: 'Bob',
      creatorEmail: 'bob@iitbhu.ac.in'
    });
    expect(immediateNext.success).toBe(false);

    // 11:15 respects 15-minute buffer -> succeeds
    const afterBuffer = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-2',
      title: 'After Buffer Session',
      startTime: `${d(3)}T11:15:00.000Z`,
      endTime: `${d(3)}T12:15:00.000Z`,
      creatorName: 'Bob',
      creatorEmail: 'bob@iitbhu.ac.in'
    });
    expect(afterBuffer.success).toBe(true);
  });

  it('rejects bookings overlapping a scheduled maintenance block', async () => {
    const room = SEED_ROOMS[0];
    await dbManager.createMaintenanceBlock(
      {
        roomId: room.id,
        startTime: `${d(4)}T09:00:00.000Z`,
        endTime: `${d(4)}T12:00:00.000Z`,
        reason: 'Acoustic panel calibration'
      },
      { id: 'usr-admin', email: 'admin@iitbhu.ac.in' }
    );

    const res = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-1',
      title: 'Guest Lecture',
      startTime: `${d(4)}T10:00:00.000Z`,
      endTime: `${d(4)}T11:00:00.000Z`,
      creatorName: 'Student',
      creatorEmail: 'student@iitbhu.ac.in'
    });

    expect(res.success).toBe(false);
    if ('conflict' in res) {
      expect(res.conflict.code).toBe('MAINTENANCE_CONFLICT');
    }
  });

  it('prevents reservation when room operationalStatus is maintenance', async () => {
    const room = SEED_ROOMS[3];
    await dbManager.updateRoomStatus(room.id, { maintenanceStatus: 'maintenance' });

    await expect(
      dbManager.createBookingAtomic({
        roomId: room.id,
        userId: 'usr-student-1',
        title: 'Emergency Lab Session',
        startTime: `${d(5)}T10:00:00.000Z`,
        endTime: `${d(5)}T11:00:00.000Z`,
        creatorName: 'Charlie',
        creatorEmail: 'charlie@iitbhu.ac.in'
      })
    ).rejects.toThrow('maintenance');
  });

  it('allows reservation after cancellation frees up the time slot', async () => {
    const room = SEED_ROOMS[5]; // requiresApproval: false

    const booking = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-faculty-1',
      title: 'Initial Conference',
      startTime: `${d(6)}T09:00:00.000Z`,
      endTime: `${d(6)}T10:30:00.000Z`,
      creatorName: 'Dr. Jenkins',
      creatorEmail: 'jenkins@iitbhu.ac.in'
    });
    expect(booking.success).toBe(true);

    if (booking.success) {
      await dbManager.cancelBooking(booking.booking.id, 'usr-faculty-1', false, 'jenkins@iitbhu.ac.in');

      const rebooking = await dbManager.createBookingAtomic({
        roomId: room.id,
        userId: 'usr-student-3',
        title: 'Second Attempt Session',
        startTime: `${d(6)}T09:00:00.000Z`,
        endTime: `${d(6)}T10:30:00.000Z`,
        creatorName: 'Diana',
        creatorEmail: 'diana@iitbhu.ac.in'
      });
      expect(rebooking.success).toBe(true);
    }
  });

  it('blocks non-admin bookings on configured institutional holidays', async () => {
    const room = SEED_ROOMS[0];
    await dbManager.updateConfig(
      { holidays: [{ id: 'hol-1', date: d(7), name: 'Campus Foundation Day' }] },
      { id: 'usr-admin', email: 'admin@iitbhu.ac.in' }
    );

    await expect(
      dbManager.createBookingAtomic({
        roomId: room.id,
        userId: 'usr-student-1',
        title: 'Holiday Meeting',
        startTime: `${d(7)}T10:00:00.000Z`,
        endTime: `${d(7)}T11:00:00.000Z`,
        creatorName: 'Student',
        creatorEmail: 'student@iitbhu.ac.in',
        isAdmin: false
      })
    ).rejects.toThrow('holiday');
  });
});
