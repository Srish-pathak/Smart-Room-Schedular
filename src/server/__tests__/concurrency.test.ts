import { describe, it, expect, beforeEach } from 'vitest';
import { dbManager, SEED_ROOMS } from '../db';

describe('Concurrency Engine & Booking Mutex', () => {
  const targetRoom = SEED_ROOMS[0]; // Seminar Hall A

  it('guarantees serializability under concurrent load: exactly 1 succeeds and 4 receive 409 Conflict', async () => {
    const startTime = '2026-12-05T14:00:00.000Z';
    const endTime = '2026-12-05T15:30:00.000Z';

    const concurrentRequests = Array.from({ length: 5 }, (_, i) => ({
      roomId: targetRoom.id,
      userId: `usr-student-${i + 1}`,
      title: `Concurrent Request #${i + 1}`,
      purpose: 'Simultaneous booking contention test',
      startTime,
      endTime,
      creatorName: `Contender ${i + 1}`,
      creatorEmail: `contender${i + 1}@university.edu`,
      attendeeCount: 30
    }));

    // Fire 5 requests simultaneously in parallel
    const results = await Promise.all(
      concurrentRequests.map(req => dbManager.createBookingAtomic(req))
    );

    const successes = results.filter(r => r.success);
    const conflicts = results.filter(r => !r.success);

    // Concurrency Invariant: Exactly 1 succeeds, 4 are rejected
    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(4);

    const firstConflict = conflicts[0];
    if (firstConflict && 'conflict' in firstConflict) {
      const conflictData = firstConflict.conflict;
      expect(conflictData.code).toBe('BOOKING_CONFLICT');
      expect(conflictData.conflictingBooking.startTime).toBe(startTime);
      expect(conflictData.conflictingBooking.endTime).toBe(endTime);
      expect(Array.isArray(conflictData.sisterRooms)).toBe(true);
      expect(conflictData.nextAvailableSlot?.startTime).toBe(endTime);
    }
  });

  it('permits adjacent back-to-back half-open intervals [start, end) without conflict', async () => {
    const room = SEED_ROOMS[1]; // Seminar Hall B

    const booking1 = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-1',
      title: 'Morning Seminar',
      startTime: '2026-12-06T10:00:00.000Z',
      endTime: '2026-12-06T11:00:00.000Z',
      creatorName: 'Alice',
      creatorEmail: 'alice@university.edu'
    });

    // Exact adjacent slot: starts exactly when booking1 ends
    const booking2 = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-faculty-1',
      title: 'Midday Lecture',
      startTime: '2026-12-06T11:00:00.000Z',
      endTime: '2026-12-06T12:00:00.000Z',
      creatorName: 'Prof. Davis',
      creatorEmail: 'davis@university.edu'
    });

    expect(booking1.success).toBe(true);
    expect(booking2.success).toBe(true);
  });

  it('rejects partial overlap spanning the midpoint of an existing reservation', async () => {
    const room = SEED_ROOMS[2]; // Computer Lab 1

    const primary = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-faculty-1',
      title: 'Lab Session Alpha',
      startTime: '2026-12-07T13:00:00.000Z',
      endTime: '2026-12-07T15:00:00.000Z',
      creatorName: 'Dr. Evans',
      creatorEmail: 'evans@university.edu'
    });
    expect(primary.success).toBe(true);

    // Overlapping interval: 14:00 - 16:00
    const overlapping = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-student-2',
      title: 'Overlapping Session',
      startTime: '2026-12-07T14:00:00.000Z',
      endTime: '2026-12-07T16:00:00.000Z',
      creatorName: 'Bob',
      creatorEmail: 'bob@university.edu'
    });

    expect(overlapping.success).toBe(false);
    if ('conflict' in overlapping) {
      expect(overlapping.conflict.code).toBe('BOOKING_CONFLICT');
      expect(overlapping.conflict.conflictingBooking.title).toBe('Lab Session Alpha');
    }
  });

  it('prevents reservation when room is marked for maintenance', async () => {
    const room = SEED_ROOMS[3];
    await dbManager.updateRoomStatus(room.id, { maintenanceStatus: 'maintenance' });

    await expect(
      dbManager.createBookingAtomic({
        roomId: room.id,
        userId: 'usr-student-1',
        title: 'Emergency Lab Session',
        startTime: '2026-12-08T10:00:00.000Z',
        endTime: '2026-12-08T11:00:00.000Z',
        creatorName: 'Charlie',
        creatorEmail: 'charlie@university.edu'
      })
    ).rejects.toThrow('maintenance');

    // Restore operational status
    await dbManager.updateRoomStatus(room.id, { maintenanceStatus: 'operational' });
  });

  it('allows reservation after cancellation frees up the time slot', async () => {
    const room = SEED_ROOMS[4]; // Executive Conference Room

    const booking = await dbManager.createBookingAtomic({
      roomId: room.id,
      userId: 'usr-faculty-1',
      title: 'Initial Conference',
      startTime: '2026-12-09T09:00:00.000Z',
      endTime: '2026-12-09T10:30:00.000Z',
      creatorName: 'Dr. Jenkins',
      creatorEmail: 'jenkins@university.edu'
    });
    expect(booking.success).toBe(true);

    if (booking.success) {
      // Cancel the booking
      await dbManager.cancelBooking(booking.booking.id, 'usr-faculty-1');

      // Re-booking the same slot should now succeed
      const rebooking = await dbManager.createBookingAtomic({
        roomId: room.id,
        userId: 'usr-student-3',
        title: 'Second Attempt Conference',
        startTime: '2026-12-09T09:00:00.000Z',
        endTime: '2026-12-09T10:30:00.000Z',
        creatorName: 'Diana',
        creatorEmail: 'diana@university.edu'
      });
      expect(rebooking.success).toBe(true);
    }
  });
});
