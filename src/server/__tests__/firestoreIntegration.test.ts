/**
 * Firestore production-path integration tests.
 *
 * Runs the real DatabaseManager + firestoreRest code in `firestore` storage mode against an
 * in-process fake of the Firestore REST API and Google OAuth token endpoint (global fetch is
 * stubbed). This proves that once FIREBASE_SERVICE_ACCOUNT is configured, the full booking
 * lifecycle persists correctly, without needing network access or a real Firebase project.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateKeyPairSync, createVerify } from 'node:crypto';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA_JSON = JSON.stringify({
  client_email: 'api@test-project.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
});
const SA_ACCESS_TOKEN = 'sa-access-token';
const USER_TOKEN = 'end-user-id-token';

const d = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
// 10:30–11:30 IST, inside default operational hours.
const slot = (day: number, startUtc = '05:00', endUtc = '06:00') => ({
  startTime: `${d(day)}T${startUtc}:00.000Z`,
  endTime: `${d(day)}T${endUtc}:00.000Z`
});

const INSTANT_ROOM = '11111111-1111-1111-1111-111111111111'; // requiresApproval: false
const APPROVAL_ROOM = '33333333-3333-3333-3333-333333333333'; // requiresApproval: true

interface StoredDoc { fields: Record<string, any>; updateTime: string }

/** Minimal Firestore REST emulator: documents, list, PATCH/DELETE with preconditions, :commit. */
function createFakeFirestore() {
  const store = new Map<string, StoredDoc>(); // key: "collection/docId"
  const authHeaders: string[] = [];
  let tokenExchanges = 0;
  let clock = 0;
  const nextTime = () => new Date(Date.UTC(2030, 0, 1) + ++clock).toISOString();
  const json = (status: number, body: any) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const toDoc = (key: string, doc: StoredDoc) => ({
    name: `projects/p/databases/db/documents/${key}`,
    fields: doc.fields,
    updateTime: doc.updateTime
  });
  const checkPrecondition = (key: string, exists?: string | boolean, updateTime?: string) => {
    const cur = store.get(key);
    if (exists !== undefined && String(exists) === 'false' && cur) return 'ALREADY_EXISTS';
    if (exists !== undefined && String(exists) === 'true' && !cur) return 'NOT_FOUND';
    if (updateTime && cur?.updateTime !== updateTime) return 'FAILED_PRECONDITION';
    return null;
  };

  const fetchImpl = async (input: any, init: any = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const method = (init.method || 'GET').toUpperCase();

    if (url.hostname === 'oauth2.googleapis.com') {
      const assertion = new URLSearchParams(String(init.body)).get('assertion') || '';
      const [h, p, sig] = assertion.split('.');
      const valid = createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(sig, 'base64url'));
      if (!valid) return json(400, { error: 'invalid_grant' });
      tokenExchanges++;
      return json(200, { access_token: SA_ACCESS_TOKEN, expires_in: 3600 });
    }

    authHeaders.push(init.headers?.Authorization || '');
    const path = decodeURIComponent(url.pathname.split('/documents')[1] || '');

    if (path === ':commit' && method === 'POST') {
      const { writes } = JSON.parse(init.body);
      for (const w of writes) {
        const key = w.update.name.split('/documents/')[1];
        const err = checkPrecondition(key, w.currentDocument?.exists, w.currentDocument?.updateTime);
        if (err) return json(err === 'ALREADY_EXISTS' ? 409 : 400, { error: { status: err } });
      }
      for (const w of writes) {
        store.set(w.update.name.split('/documents/')[1], { fields: w.update.fields, updateTime: nextTime() });
      }
      return json(200, { writeResults: [] });
    }

    const parts = path.replace(/^\//, '').split('/');
    if (parts.length === 1 && method === 'GET') {
      const prefix = `${parts[0]}/`;
      const documents = [...store.entries()].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => toDoc(k, v));
      return json(200, { documents });
    }

    const key = parts.join('/');
    if (method === 'GET') {
      const doc = store.get(key);
      return doc ? json(200, toDoc(key, doc)) : json(404, { error: { status: 'NOT_FOUND' } });
    }
    if (method === 'PATCH') {
      const err = checkPrecondition(
        key,
        url.searchParams.get('currentDocument.exists') ?? undefined,
        url.searchParams.get('currentDocument.updateTime') ?? undefined
      );
      if (err) return json(400, { error: { status: err } });
      const doc = { fields: JSON.parse(init.body).fields, updateTime: nextTime() };
      store.set(key, doc);
      return json(200, toDoc(key, doc));
    }
    if (method === 'DELETE') {
      store.delete(key);
      return json(200, {});
    }
    return json(400, { error: { status: 'UNSUPPORTED' } });
  };

  return {
    fetchImpl,
    store,
    authHeaders,
    get tokenExchanges() {
      return tokenExchanges;
    },
    collection: (name: string) => [...store.keys()].filter((k) => k.startsWith(`${name}/`))
  };
}

async function loadDb() {
  vi.resetModules();
  return (await import('../db')).dbManager;
}

const student = { id: 'uid-student', email: 'student@example.edu', name: 'Student One' };
const admin = { id: 'uid-admin', email: 'admin@example.edu' };

function bookingParams(roomId: string, s: { startTime: string; endTime: string }, who = student) {
  return {
    roomId,
    userId: who.id,
    title: 'Integration Review',
    purpose: 'Verifying production persistence',
    startTime: s.startTime,
    endTime: s.endTime,
    creatorName: 'Student One',
    creatorEmail: who.email,
    attendeeCount: 10
  };
}

describe('Firestore mode with FIREBASE_SERVICE_ACCOUNT (production path)', () => {
  let fake: ReturnType<typeof createFakeFirestore>;

  beforeEach(() => {
    fake = createFakeFirestore();
    vi.stubGlobal('fetch', vi.fn(fake.fetchImpl));
    vi.stubEnv('STORAGE_MODE', 'firestore');
    vi.stubEnv('FIREBASE_SERVICE_ACCOUNT', SA_JSON);
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('ADMIN_EMAILS', admin.email);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('selects firestore storage with service-account auth', async () => {
    const db = await loadDb();
    expect(db.getStorageMode()).toBe('firestore');
    expect(db.getFirestoreAuthMode()).toBe('service-account');
  });

  it('accepts base64-encoded service account JSON', async () => {
    vi.stubEnv('FIREBASE_SERVICE_ACCOUNT', Buffer.from(SA_JSON).toString('base64'));
    const db = await loadDb();
    expect(db.getFirestoreAuthMode()).toBe('service-account');
  });

  it('confirms an instant-confirm booking (the original DATABASE_PERMISSION_DENIED case) and persists it', async () => {
    const db = await loadDb();
    const result = await db.createBookingAtomic(bookingParams(INSTANT_ROOM, slot(2)), USER_TOKEN);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.booking.status).toBe('Approved');
    expect(fake.collection('bookings')).toEqual([`bookings/${result.booking.id}`]);
    expect(fake.collection('room_schedules')).toHaveLength(1);

    const reread = await db.getBookingById(result.booking.id, USER_TOKEN);
    expect(reread?.status).toBe('Approved');
    expect(reread?.userId).toBe(student.id);
  });

  it('authenticates every Firestore call with the service-account token, never the user token', async () => {
    const db = await loadDb();
    await db.createBookingAtomic(bookingParams(INSTANT_ROOM, slot(2)), USER_TOKEN);

    expect(fake.authHeaders.length).toBeGreaterThan(0);
    expect(new Set(fake.authHeaders)).toEqual(new Set([`Bearer ${SA_ACCESS_TOKEN}`]));
    expect(fake.tokenExchanges).toBe(1); // access token is cached
  });

  it('rejects an overlapping booking from Firestore-persisted state', async () => {
    const db = await loadDb();
    const first = await db.createBookingAtomic(bookingParams(INSTANT_ROOM, slot(3)), USER_TOKEN);
    expect(first.success).toBe(true);

    // Fresh instance: proves the conflict comes from Firestore, not process memory.
    const db2 = await loadDb();
    const second = await db2.createBookingAtomic(
      bookingParams(INSTANT_ROOM, slot(3, '05:30', '06:30'), { ...student, id: 'uid-other' }),
      USER_TOKEN
    );
    expect(second.success).toBe(false);
    if (second.success === false) expect(second.conflict.code).toBe('BOOKING_CONFLICT');
    expect(fake.collection('bookings')).toHaveLength(1);
  });

  it('runs the approval lifecycle: pending -> admin approve', async () => {
    const db = await loadDb();
    const created = await db.createBookingAtomic(bookingParams(APPROVAL_ROOM, slot(4)), USER_TOKEN);
    expect(created.success).toBe(true);
    if (!created.success) return;
    expect(created.booking.status).toBe('Pending');

    const approved = await db.approveBookingAtomic(created.booking.id, admin, USER_TOKEN);
    expect(approved.success).toBe(true);
    expect((await db.getBookingById(created.booking.id, USER_TOKEN))?.status).toBe('Approved');
  });

  it('lets the owner cancel, which frees the slot for someone else', async () => {
    const db = await loadDb();
    const s = slot(5);
    const created = await db.createBookingAtomic(bookingParams(INSTANT_ROOM, s), USER_TOKEN);
    if (!created.success) throw new Error('setup failed');

    const cancelled = await db.cancelBooking(created.booking.id, student.id, false, student.email, USER_TOKEN);
    expect(cancelled?.status).toBe('Cancelled');

    const rebook = await db.createBookingAtomic(
      bookingParams(INSTANT_ROOM, s, { ...student, id: 'uid-other' }),
      USER_TOKEN
    );
    expect(rebook.success).toBe(true);
  });

  it('persists ADMIN_EMAILS users as admin and new users as student', async () => {
    const db = await loadDb();
    const a = await db.syncUserProfile({ id: admin.id, email: admin.email, fullName: 'Admin' }, USER_TOKEN);
    const s = await db.syncUserProfile({ id: student.id, email: student.email, fullName: 'Student' }, USER_TOKEN);
    expect(a.role).toBe('admin');
    expect(s.role).toBe('student');
    expect((await db.resolveAuthoritativeRole(admin.id, admin.email, USER_TOKEN)).role).toBe('admin');
    expect(fake.collection('users').sort()).toEqual([`users/${admin.id}`, `users/${student.id}`].sort());
  });

  it('writes an audit log entry for each booking', async () => {
    const db = await loadDb();
    await db.createBookingAtomic(bookingParams(INSTANT_ROOM, slot(6)), USER_TOKEN);
    expect(fake.collection('audit_logs')).toHaveLength(1);
  });
});

describe('Firestore mode without a service account (fallback)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('forwards the end-user token and reports user-token auth', async () => {
    const fake = createFakeFirestore();
    vi.stubGlobal('fetch', vi.fn(fake.fetchImpl));
    vi.stubEnv('STORAGE_MODE', 'firestore');
    vi.stubEnv('FIREBASE_SERVICE_ACCOUNT', '');
    vi.stubEnv('SUPABASE_URL', '');

    const db = await loadDb();
    expect(db.getFirestoreAuthMode()).toBe('user-token');
    await db.createBookingAtomic(bookingParams(INSTANT_ROOM, slot(2)), USER_TOKEN);
    expect(new Set(fake.authHeaders)).toEqual(new Set([`Bearer ${USER_TOKEN}`]));
    expect(fake.tokenExchanges).toBe(0);
  });

  it('falls back to user tokens when FIREBASE_SERVICE_ACCOUNT is malformed', async () => {
    vi.stubEnv('STORAGE_MODE', 'firestore');
    vi.stubEnv('FIREBASE_SERVICE_ACCOUNT', 'not-json');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await loadDb();
    expect(db.getFirestoreAuthMode()).toBe('user-token');
  });
});
