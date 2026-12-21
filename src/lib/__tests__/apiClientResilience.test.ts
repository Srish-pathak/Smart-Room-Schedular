import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../firebase/firebase', () => ({ auth: { currentUser: null } }));

import { apiClient, ApiError } from '../apiClient';

const ok = (body: any) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const status = (code: number) =>
  new Response(JSON.stringify({ message: 'upstream' }), { status: code, headers: { 'Content-Type': 'application/json' } });

const booking = {
  roomId: 'r1',
  title: 'Test',
  purpose: 'Test purpose',
  bookingType: 'Academic',
  startTime: '2030-01-01T05:00:00.000Z',
  endTime: '2030-01-01T06:00:00.000Z',
  attendeeCount: 1
};

describe('apiClient network resilience', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { onLine: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries a GET after a network failure and succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(ok({ rooms: [] }));
    vi.stubGlobal('fetch', fetchMock);

    const p = apiClient.listRooms();
    await vi.runAllTimersAsync();
    await expect(p).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a GET on 503 and gives up after 3 attempts with a friendly message', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => status(503));
    vi.stubGlobal('fetch', fetchMock);

    const p = apiClient.listRooms().catch((e) => e);
    await vi.runAllTimersAsync();
    const err = await p;
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(503);
  });

  it('never retries a POST (avoids double booking) and explains a timeout', async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          );
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const p = apiClient.createBooking(booking).catch((e) => e);
    await vi.runAllTimersAsync();
    const err = await p;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(err.code).toBe('TIMEOUT');
    expect(err.message).toMatch(/My Bookings/);
  });

  it('reports offline clearly without retrying', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    const err = await apiClient.listRooms().catch((e) => e);
    expect(err.code).toBe('OFFLINE');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
