import { describe, it, expect, beforeEach } from 'vitest';
import { IncomingMessage } from 'http';
import { Socket } from 'net';
import { createApiApp } from '../app';
import { dbManager } from '../db';

const app = createApiApp();

/**
 * Executes a full HTTP request directly through the Express middleware pipeline
 * (routing, raw-body stream parsing, authMiddleware, requireAuth, requireRole, controllers, errorHandler)
 * without requiring OS TCP socket binding.
 */
async function dispatchExpress(
  method: string,
  url: string,
  options?: { headers?: Record<string, string>; body?: any }
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const bodyString = options?.body !== undefined ? JSON.stringify(options.body) : '';
    const socket = new Socket();
    const req: any = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(bodyString)),
      ...(options?.headers || {})
    };

    const chunks: Buffer[] = [];
    const resHeaders: Record<string, string> = {};
    let finished = false;

    const res: any = {
      statusCode: 200,
      locals: {},
      setHeader(k: string, v: string) {
        resHeaders[k.toLowerCase()] = String(v);
      },
      getHeader(k: string) {
        return resHeaders[k.toLowerCase()];
      },
      removeHeader(k: string) {
        delete resHeaders[k.toLowerCase()];
      },
      hasHeader(k: string) {
        return k.toLowerCase() in resHeaders;
      },
      writeHead(code: number, hdrs?: Record<string, string>) {
        res.statusCode = code;
        if (hdrs) {
          for (const [k, v] of Object.entries(hdrs)) res.setHeader(k, v);
        }
        return res;
      },
      write(chunk: any) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        return true;
      },
      end(chunk?: any) {
        if (finished) return res;
        finished = true;
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const raw = Buffer.concat(chunks).toString('utf-8');
        let parsed: any = raw;
        try {
          parsed = raw ? JSON.parse(raw) : {};
        } catch {
          // leave text
        }
        resolve({ status: res.statusCode, body: parsed });
        return res;
      },
      status(code: number) {
        res.statusCode = code;
        return res;
      },
      json(obj: any) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify(obj));
      },
      send(val: any) {
        if (typeof val === 'object' && !Buffer.isBuffer(val)) return res.json(val);
        return res.end(val);
      },
      on() { return res; },
      once() { return res; },
      emit() { return false; }
    };

    app(req, res, (err: any) => {
      if (err) reject(err);
    });

    if (bodyString) {
      req.push(Buffer.from(bodyString, 'utf-8'));
    }
    req.push(null);
  });
}

describe('End-to-End Express API Flow', () => {
  const studentHeaders = {
    'x-user-role': 'student',
    'x-user-id': 'e2e-student-1',
    'x-user-email': 'e2e.student@iitbhu.ac.in',
    'x-user-name': 'E2E Student'
  };

  const otherStudentHeaders = {
    'x-user-role': 'student',
    'x-user-id': 'e2e-student-2',
    'x-user-email': 'other.student@iitbhu.ac.in',
    'x-user-name': 'Other Student'
  };

  const adminHeaders = {
    'x-user-role': 'admin',
    'x-user-id': 'e2e-admin-1',
    'x-user-email': 'admin@iitbhu.ac.in',
    'x-user-name': 'Campus Admin'
  };

  beforeEach(() => {
    dbManager.resetMemoryStore();
  });

  it('executes complete user -> admin approval -> conflict rejection -> cancellation -> availability restoration lifecycle', async () => {
    // 1. Health check
    const healthRes = await dispatchExpress('GET', '/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    // 2. Unauthenticated booking is rejected with 401
    const unauthBook = await dispatchExpress('POST', '/api/v1/bookings', {
      body: { roomId: '33333333-3333-3333-3333-333333333333' }
    });
    expect(unauthBook.status).toBe(401);

    // 3. Browse rooms and search availability for target slot (within 90-day advance window)
    const targetRoomId = '33333333-3333-3333-3333-333333333333'; // C-201 (capacity 45, requiresApproval: true)
    const startIso = '2026-12-27T10:00:00.000Z';
    const endIso = '2026-12-27T12:00:00.000Z';

    const browseRes = await dispatchExpress(
      'GET',
      `/api/v1/rooms?date=2026-12-27&startTime=${encodeURIComponent(startIso)}&endTime=${encodeURIComponent(endIso)}&availableOnly=true`
    );
    expect(browseRes.status).toBe(200);
    expect(browseRes.body.data.some((r: any) => r.id === targetRoomId)).toBe(true);

    // 4. Student creates Pending booking request
    const createRes = await dispatchExpress('POST', '/api/v1/bookings', {
      headers: studentHeaders,
      body: {
        roomId: targetRoomId,
        title: 'Compilers Lab Workshop',
        purpose: 'Student systems workshop',
        bookingType: 'Workshop',
        startTime: startIso,
        endTime: endIso,
        attendeeCount: 30
      }
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.booking.status).toBe('Pending');
    const bookingId = createRes.body.booking.id;

    // 5. Appears in My Bookings
    const myRes = await dispatchExpress('GET', '/api/v1/bookings/my', { headers: studentHeaders });
    expect(myRes.status).toBe(200);
    expect(myRes.body.bookings.some((b: any) => b.id === bookingId && b.status === 'Pending')).toBe(true);

    // 6. Student cannot self-approve -> 403 Forbidden
    const selfApprove = await dispatchExpress('PATCH', `/api/v1/admin/bookings/${bookingId}/approve`, {
      headers: studentHeaders
    });
    expect(selfApprove.status).toBe(403);

    // 7. Admin approves booking -> status becomes Approved
    const approveRes = await dispatchExpress('PATCH', `/api/v1/admin/bookings/${bookingId}/approve`, {
      headers: adminHeaders
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.booking.status).toBe('Approved');

    // 8. Overlapping reservation by another user -> 409 Conflict
    const overlapRes = await dispatchExpress('POST', '/api/v1/bookings', {
      headers: otherStudentHeaders,
      body: {
        roomId: targetRoomId,
        title: 'Conflicting Study Jam',
        purpose: 'Should fail due to overlap',
        bookingType: 'Academic',
        startTime: '2026-12-27T11:00:00.000Z',
        endTime: '2026-12-27T13:00:00.000Z',
        attendeeCount: 20
      }
    });
    expect(overlapRes.status).toBe(409);

    // 9. Availability search excludes occupied room when availableOnly=true
    const availCheckRes = await dispatchExpress(
      'GET',
      `/api/v1/rooms?date=2026-12-27&startTime=${encodeURIComponent(startIso)}&endTime=${encodeURIComponent(endIso)}&availableOnly=true`
    );
    expect(availCheckRes.body.data.some((r: any) => r.id === targetRoomId)).toBe(false);

    // 10. AI Allocator skips the occupied C-201 room during that slot!
    const aiRes = await dispatchExpress('POST', '/api/v1/ai/recommend', {
      headers: otherStudentHeaders,
      body: {
        prompt: 'Need computer lab with workstations for 30 attendees',
        attendeeCount: 30,
        requiredFeatures: ['Workstations'],
        date: '2026-12-27',
        startTime: startIso,
        endTime: endIso
      }
    });
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.recommendedRoomId).not.toBe(targetRoomId);

    // 11. Original student cancels booking -> status becomes Cancelled
    const cancelRes = await dispatchExpress('PATCH', `/api/v1/bookings/${bookingId}/cancel`, {
      headers: studentHeaders
    });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('Cancelled');

    // 12. Room becomes available again for the second user
    const rebookRes = await dispatchExpress('POST', '/api/v1/bookings', {
      headers: otherStudentHeaders,
      body: {
        roomId: targetRoomId,
        title: 'Rebooked Workshop',
        purpose: 'Now open after cancellation',
        bookingType: 'Workshop',
        startTime: startIso,
        endTime: endIso,
        attendeeCount: 20
      }
    });
    expect(rebookRes.status).toBe(201);
  });
});
