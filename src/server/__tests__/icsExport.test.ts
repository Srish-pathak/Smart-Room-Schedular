import { describe, it, expect } from 'vitest';
import { escapeIcsText, generateIcsContent } from '../controllers/bookingsController';
import { dbManager, SEED_ROOMS } from '../db';

describe('iCalendar export', () => {
  it('escapes RFC 5545 special characters', () => {
    expect(escapeIcsText('a,b;c\\d')).toBe('a\\,b\\;c\\\\d');
    expect(escapeIcsText('line1\r\nline2\nline3')).toBe('line1\\nline2\\nline3');
    expect(escapeIcsText(undefined)).toBe('');
  });

  it('does not allow a booking title to inject extra iCalendar properties', () => {
    const ics = generateIcsContent(
      {
        id: 'bk-1',
        title: 'Review\r\nATTENDEE:mailto:attacker@example.com',
        purpose: 'Demo, phase 1; final',
        creatorName: 'A',
        startTime: '2030-01-01T10:00:00.000Z',
        endTime: '2030-01-01T11:00:00.000Z',
        status: 'Approved'
      },
      SEED_ROOMS[0]
    );
    const lines = ics.split('\r\n');
    expect(lines.some((l) => l.startsWith('ATTENDEE:'))).toBe(false);
    expect(lines).toContain('SUMMARY:Review\\nATTENDEE:mailto:attacker@example.com');
    expect(lines.find((l) => l.startsWith('LOCATION:'))).toContain('\\,');
  });
});

describe('booking ids', () => {
  it('are random UUID-based and not derived from the clock', async () => {
    dbManager.resetMemoryStore();
    const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const res = await dbManager.createBookingAtomic({
      roomId: SEED_ROOMS[0].id,
      userId: 'u1',
      title: 'Id format check',
      startTime: `${day}T05:00:00.000Z`,
      endTime: `${day}T06:00:00.000Z`,
      creatorName: 'U',
      creatorEmail: 'u@example.edu'
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.booking.id).toMatch(/^bk-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
});
