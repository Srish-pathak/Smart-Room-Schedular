import { describe, it, expect } from 'vitest';
import { roomsController } from '../controllers/roomsController';
import { bookingsController } from '../controllers/bookingsController';
import { aiController } from '../controllers/aiController';
import { adminController } from '../controllers/adminController';
import { requireRole } from '../middleware/rbac';
import { dbManager } from '../db';

// Helper mock functions
function createMockReq(overrides: any = {}) {
  return {
    query: {},
    params: {},
    body: {},
    headers: {},
    user: {
      id: 'usr-student-test',
      email: 'student@university.edu',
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

describe('REST API Controller Suite', () => {
  it('GET /api/v1/rooms returns room directory with filtering', async () => {
    const req = createMockReq({ query: { capacity: '50' } });
    const res = createMockRes();

    await roomsController.listRooms(req, res, () => {});

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.total).toBeGreaterThan(0);
    expect(res.jsonData.data.every((r: any) => r.capacity >= 50)).toBe(true);
  });

  it('GET /api/v1/rooms/availability returns hourly matrix for specified date', async () => {
    const req = createMockReq({ query: { date: '2026-12-10' } });
    const res = createMockRes();

    await roomsController.getAvailability(req, res, () => {});

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.date).toBe('2026-12-10');
    expect(Array.isArray(res.jsonData.matrix)).toBe(true);
    expect(res.jsonData.matrix[0].slots.length).toBe(12); // 8:00 to 19:00
  });

  it('POST /api/v1/bookings returns 201 and calendar links upon successful booking', async () => {
    const req = createMockReq({
      body: {
        roomId: '11111111-1111-1111-1111-111111111111',
        title: 'Department Colloquium',
        purpose: 'Research presentation',
        startTime: '2026-12-11T10:00:00.000Z',
        endTime: '2026-12-11T12:00:00.000Z',
        attendeeCount: 45
      }
    });
    const res = createMockRes();

    await bookingsController.createBooking(req, res, () => {});

    expect(res.statusCode).toBe(201);
    expect(res.jsonData.booking.status).toBe('confirmed');
    expect(res.jsonData.calendarLinks.googleCalendarUrl).toContain('calendar.google.com');
    expect(res.jsonData.calendarLinks.icsDownloadUrl).toContain('.ics');
  });

  it('POST /api/v1/bookings returns 409 Conflict when overlapping slot requested', async () => {
    const req = createMockReq({
      body: {
        roomId: '11111111-1111-1111-1111-111111111111',
        title: 'Conflicting Colloquium',
        purpose: 'Conflict test',
        startTime: '2026-12-11T11:00:00.000Z',
        endTime: '2026-12-11T13:00:00.000Z',
        attendeeCount: 45
      }
    });
    const res = createMockRes();

    await bookingsController.createBooking(req, res, () => {});

    expect(res.statusCode).toBe(409);
    expect(res.jsonData.code).toBe('BOOKING_CONFLICT');
    expect(res.jsonData.sisterRooms).toBeDefined();
  });

  it('POST /api/v1/ai/recommend yields structured recommendations with deterministic fallback', async () => {
    const req = createMockReq({
      body: {
        prompt: 'Need a workshop room for 30 students with projector and workstations',
        attendeeCount: 30,
        requiredFeatures: ['Workstations', 'Projector']
      }
    });
    const res = createMockRes();

    await aiController.recommend(req, res, () => {});

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.recommendedRoomId).toBeTruthy();
    expect(res.jsonData.reasoning).toBeTruthy();
    expect(['gemini_ai', 'algorithmic_fallback']).toContain(res.jsonData.source);
  });

  it('GET /api/v1/admin/analytics aggregates utilization & distribution', async () => {
    const req = createMockReq();
    const res = createMockRes();

    await adminController.getAnalytics(req, res, () => {});

    expect(res.statusCode).toBe(200);
    expect(res.jsonData.totalRooms).toBe(8);
    expect(typeof res.jsonData.utilizationRate).toBe('number');
  });

  it('RBAC middleware blocks non-admin users with 403 Forbidden', () => {
    const req = createMockReq({ user: { role: 'student' } });
    const res = createMockRes();
    let nextCalled = false;

    const rbacGuard = requireRole(['admin']);
    rbacGuard(req, res, () => { nextCalled = true; });

    expect(res.statusCode).toBe(403);
    expect(res.jsonData.error).toBe('FORBIDDEN');
    expect(nextCalled).toBe(false);
  });

  it('RBAC middleware permits admin users to proceed', () => {
    const req = createMockReq({ user: { role: 'admin' } });
    const res = createMockRes();
    let nextCalled = false;

    const rbacGuard = requireRole(['admin']);
    rbacGuard(req, res, () => { nextCalled = true; });

    expect(nextCalled).toBe(true);
  });
});
