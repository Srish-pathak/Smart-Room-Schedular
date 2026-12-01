import { describe, it, expect, beforeEach } from 'vitest';
import { roomsController } from '../controllers/roomsController';
import { bookingsController } from '../controllers/bookingsController';
import { aiController } from '../controllers/aiController';
import { adminController } from '../controllers/adminController';
import { requireRole } from '../middleware/rbac';
import { requireAuth } from '../middleware/auth';
import { errorHandler } from '../middleware/errorHandler';
import { dbManager } from '../db';

function createMockReq(overrides: any = {}) {
  return {
    query: {},
    params: {},
    body: {},
    headers: {},
    user: {
      id: 'usr-student-test',
      email: 'student@iitbhu.ac.in',
      fullName: 'Test Student',
      role: 'student'
    },
    ...overrides
  } as any;
}

function createMockRes() {
  const res: any = {
    statusCode: 200,
    headers: {},
    jsonData: null,
    sentData: null,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(data: any) {
      res.jsonData = data;
      return res;
    },
    send(data: any) {
      res.sentData = data;
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value;
      return res;
    }
  };
  return res;
}

async function runHandler(handler: any, req: any, res: any) {
  let caughtErr: any = null;
  await handler(req, res, (err: any) => {
    caughtErr = err;
  });
  if (caughtErr) {
    errorHandler(caughtErr, req, res, () => {});
  }
}

describe('REST API Controller Suite', () => {
  beforeEach(() => {
    dbManager.resetMemoryStore();
  });

  it('GET /api/v1/rooms returns room directory with capacity & equipment filtering', async () => {
    const req = createMockReq({ query: { capacity: '50', equipment: 'Projector' } });
    const res = createMockRes();

    await runHandler(roomsController.listRooms, req, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.total).toBeGreaterThan(0);
    expect(res.jsonData.data.every((r: any) => r.capacity >= 50)).toBe(true);
  });

  it('GET /api/v1/rooms/availability returns hourly matrix for specified date', async () => {
    const req = createMockReq({ query: { date: '2027-02-10' } });
    const res = createMockRes();

    await runHandler(roomsController.getAvailability, req, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.date).toBe('2027-02-10');
    expect(Array.isArray(res.jsonData.matrix)).toBe(true);
    expect(res.jsonData.matrix[0].slots.length).toBe(13); // 08:00 to 20:00
  });

  it('POST /api/v1/bookings returns 201 Approved for instant-confirm room and calendar links', async () => {
    const req = createMockReq({
      body: {
        roomId: '11111111-1111-1111-1111-111111111111', // requiresApproval: false
        title: 'Department Colloquium',
        purpose: 'Research presentation on distributed consensus',
        bookingType: 'Seminar',
        startTime: '2027-02-11T10:00:00.000Z',
        endTime: '2027-02-11T12:00:00.000Z',
        attendeeCount: 45
      }
    });
    const res = createMockRes();

    await runHandler(bookingsController.createBooking, req, res);

    expect(res.statusCode).toBe(201);
    expect(res.jsonData.booking.status).toBe('Approved');
    expect(res.jsonData.calendarLinks.googleCalendarUrl).toContain('calendar.google.com');
    expect(res.jsonData.calendarLinks.icsDownloadUrl).toContain('.ics');
  });

  it('POST /api/v1/bookings enforces Pending status for approval-required room and Admin revalidates conflict on approve', async () => {
    // 1. Two students request overlapping pending bookings on approval-required lab (C-201)
    const req1 = createMockReq({
      user: { id: 'usr-s1', email: 's1@iitbhu.ac.in', fullName: 'Student 1', role: 'student' },
      body: {
        roomId: '33333333-3333-3333-3333-333333333333',
        title: 'Pending Session A',
        purpose: 'Algorithms Lab Prep',
        bookingType: 'Workshop',
        startTime: '2027-02-12T10:00:00.000Z',
        endTime: '2027-02-12T12:00:00.000Z',
        attendeeCount: 25
      }
    });
    const res1 = createMockRes();
    await runHandler(bookingsController.createBooking, req1, res1);
    expect(res1.statusCode).toBe(201);
    expect(res1.jsonData.booking.status).toBe('Pending');

    const req2 = createMockReq({
      user: { id: 'usr-s2', email: 's2@iitbhu.ac.in', fullName: 'Student 2', role: 'student' },
      body: {
        roomId: '33333333-3333-3333-3333-333333333333',
        title: 'Pending Session B',
        purpose: 'Competing Workshop',
        bookingType: 'Workshop',
        startTime: '2027-02-12T11:00:00.000Z',
        endTime: '2027-02-12T13:00:00.000Z',
        attendeeCount: 20
      }
    });
    const res2 = createMockRes();
    await runHandler(bookingsController.createBooking, req2, res2);
    expect(res2.statusCode).toBe(201);
    expect(res2.jsonData.booking.status).toBe('Pending');

    // 2. Admin approves first booking -> succeeds
    const appReq1 = createMockReq({
      user: { id: 'usr-admin', email: 'admin@iitbhu.ac.in', fullName: 'Admin', role: 'admin' },
      params: { id: res1.jsonData.booking.id }
    });
    const appRes1 = createMockRes();
    await runHandler(bookingsController.approveBooking, appReq1, appRes1);
    expect(appRes1.statusCode).toBe(200);
    expect(appRes1.jsonData.booking.status).toBe('Approved');

    // 3. Admin tries to approve overlapping second pending booking -> MUST fail with 409 Conflict!
    const appReq2 = createMockReq({
      user: { id: 'usr-admin', email: 'admin@iitbhu.ac.in', fullName: 'Admin', role: 'admin' },
      params: { id: res2.jsonData.booking.id }
    });
    const appRes2 = createMockRes();
    await runHandler(bookingsController.approveBooking, appReq2, appRes2);
    expect(appRes2.statusCode).toBe(409);
    expect(appRes2.jsonData.code).toBe('BOOKING_CONFLICT');
  });

  it('POST /api/v1/bookings rejects attendeeCount exceeding room capacity with 400', async () => {
    const req = createMockReq({
      body: {
        roomId: '77777777-7777-7777-7777-777777777777', // capacity 12
        title: 'Oversized Meeting',
        purpose: 'Too many people for meeting room',
        bookingType: 'Meeting',
        startTime: '2027-02-14T10:00:00.000Z',
        endTime: '2027-02-14T11:00:00.000Z',
        attendeeCount: 50
      }
    });
    const res = createMockRes();
    await runHandler(bookingsController.createBooking, req, res);
    expect(res.statusCode).toBe(400);
    expect(res.jsonData.error).toBe('CAPACITY_EXCEEDED');
  });

  it('POST /api/v1/bookings returns 409 Conflict when overlapping slot requested', async () => {
    const req1 = createMockReq({
      body: {
        roomId: '11111111-1111-1111-1111-111111111111',
        title: 'Primary Colloquium',
        purpose: 'Primary session',
        startTime: '2027-02-15T10:00:00.000Z',
        endTime: '2027-02-15T12:00:00.000Z',
        attendeeCount: 45
      }
    });
    await runHandler(bookingsController.createBooking, req1, createMockRes());

    const req2 = createMockReq({
      body: {
        roomId: '11111111-1111-1111-1111-111111111111',
        title: 'Conflicting Colloquium',
        purpose: 'Overlap check',
        startTime: '2027-02-15T11:00:00.000Z',
        endTime: '2027-02-15T13:00:00.000Z',
        attendeeCount: 45
      }
    });
    const res2 = createMockRes();
    await runHandler(bookingsController.createBooking, req2, res2);

    expect(res2.statusCode).toBe(409);
    expect(res2.jsonData.code).toBe('BOOKING_CONFLICT');
    expect(res2.jsonData.sisterRooms).toBeDefined();
  });

  it('PATCH /api/v1/bookings/:id/cancel blocks third-party users with 403 Forbidden', async () => {
    const req1 = createMockReq({
      user: { id: 'usr-owner', email: 'owner@iitbhu.ac.in', fullName: 'Owner', role: 'student' },
      body: {
        roomId: '11111111-1111-1111-1111-111111111111',
        title: 'Owner Meeting',
        purpose: 'Private group review',
        startTime: '2027-02-16T10:00:00.000Z',
        endTime: '2027-02-16T11:00:00.000Z',
        attendeeCount: 10
      }
    });
    const res1 = createMockRes();
    await runHandler(bookingsController.createBooking, req1, res1);

    const cancelReq = createMockReq({
      user: { id: 'usr-attacker', email: 'attacker@iitbhu.ac.in', fullName: 'Other', role: 'student' },
      params: { id: res1.jsonData.booking.id }
    });
    const cancelRes = createMockRes();
    await runHandler(bookingsController.cancelBooking, cancelReq, cancelRes);
    expect(cancelRes.statusCode).toBe(403);
  });

  it('POST /api/v1/ai/recommend recommends real available rooms and checks slot availability', async () => {
    const req = createMockReq({
      body: {
        prompt: 'Need a workshop room for 30 students with projector and workstations',
        attendeeCount: 30,
        requiredFeatures: ['Workstations', 'Projector'],
        date: '2027-02-18',
        startTime: '2027-02-18T10:00:00.000Z',
        endTime: '2027-02-18T12:00:00.000Z'
      }
    });
    const res = createMockRes();

    await runHandler(aiController.recommend, req, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.recommendedRoomId).toBeTruthy();
    expect(res.jsonData.availabilityChecked).toBe(true);
    expect(res.jsonData.disclaimer).toContain('not reserve');
  });

  it('GET /api/v1/admin/analytics aggregates real utilization & counts', async () => {
    const req = createMockReq({
      user: { id: 'usr-admin', email: 'admin@iitbhu.ac.in', fullName: 'Admin', role: 'admin' }
    });
    const res = createMockRes();

    await runHandler(adminController.getAnalytics, req, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.totalRooms).toBe(8);
    expect(typeof res.jsonData.availableRoomsNow).toBe('number');
    expect(typeof res.jsonData.utilizationRate).toBe('number');
  });

  it('Auth & RBAC middlewares enforce 401 Unauthenticated and 403 Forbidden', () => {
    const unauthReq = createMockReq({ user: undefined });
    const unauthRes = createMockRes();
    let nextUnauth = false;
    requireAuth(unauthReq, unauthRes, () => { nextUnauth = true; });
    expect(unauthRes.statusCode).toBe(401);
    expect(nextUnauth).toBe(false);

    const studentReq = createMockReq({ user: { role: 'student' } });
    const studentRes = createMockRes();
    let nextStudent = false;
    requireRole(['admin'])(studentReq, studentRes, () => { nextStudent = true; });
    expect(studentRes.statusCode).toBe(403);
    expect(studentRes.jsonData.error).toBe('FORBIDDEN');
    expect(nextStudent).toBe(false);

    const adminReq = createMockReq({ user: { role: 'admin' } });
    const adminRes = createMockRes();
    let nextAdmin = false;
    requireRole(['admin'])(adminReq, adminRes, () => { nextAdmin = true; });
    expect(nextAdmin).toBe(true);
  });
});
