import { auth } from '../firebase/firebase';
import {
  Room,
  Booking,
  InstitutionalConfig,
  MaintenanceBlock,
  User
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  conflict?: any;
  details?: any;

  constructor(message: string, status: number, extra?: { code?: string; conflict?: any; details?: any }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extra?.code;
    this.conflict = extra?.conflict;
    this.details = extra?.details;
  }
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken(forceRefresh);
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    } catch {
      // ignore if token fetch fails; backend will return explicit 401
    }
  }
  return headers;
}

const OFFLINE_MESSAGE = 'You appear to be offline. Check your internet connection and try again.';
const NETWORK_MESSAGE = 'We couldn’t reach the server. Please try again in a moment.';
const READ_TIMEOUT_MESSAGE = 'The server is taking too long to respond. Please try again.';
// A write may still have gone through, so tell the user to check before repeating it.
const WRITE_TIMEOUT_MESSAGE =
  'This is taking longer than expected. Please check My Bookings before trying again, so you don’t book twice.';

const READ_TIMEOUT_MS = 15000;
const WRITE_TIMEOUT_MS = 25000;
const READ_RETRIES = 2; // GET only: safe to repeat
const RETRYABLE_STATUS = new Set([502, 503, 504]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch with a timeout, automatic retry with backoff for idempotent GETs on network
 * errors / timeouts / 502-504, and friendly ApiErrors instead of raw TypeErrors.
 */
async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const isRead = method === 'GET';
  const timeoutMs = isRead ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS;
  const maxAttempts = isRead ? READ_RETRIES + 1 : 1;

  for (let attempt = 1; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (isRead && RETRYABLE_STATUS.has(res.status) && attempt < maxAttempts) {
        await sleep(400 * 2 ** (attempt - 1));
        continue;
      }
      return res;
    } catch (err: any) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (offline) throw new ApiError(OFFLINE_MESSAGE, 0, { code: 'OFFLINE' });
      if (attempt < maxAttempts) {
        await sleep(400 * 2 ** (attempt - 1));
        continue;
      }
      if (err?.name === 'AbortError') {
        throw new ApiError(isRead ? READ_TIMEOUT_MESSAGE : WRITE_TIMEOUT_MESSAGE, 0, { code: 'TIMEOUT' });
      }
      throw new ApiError(NETWORK_MESSAGE, 0, { code: 'NETWORK_ERROR' });
    } finally {
      clearTimeout(timer);
    }
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}, retryAuth = true): Promise<T> {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const authHeaders = await getAuthHeaders(false);

  const response = await safeFetch(url, {
    ...options,
    headers: {
      ...authHeaders,
      ...(options.headers || {})
    }
  });

  if (response.status === 401 && retryAuth && auth.currentUser) {
    // Refresh Firebase ID token once on expiry and retry
    const freshHeaders = await getAuthHeaders(true);
    const retryRes = await safeFetch(url, {
      ...options,
      headers: {
        ...freshHeaders,
        ...(options.headers || {})
      }
    });
    return parseJsonResponse<T>(retryRes, url);
  }

  return parseJsonResponse<T>(response, url);
}

async function parseJsonResponse<T>(response: Response, url: string): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();

  if (!contentType.includes('application/json')) {
    if (rawText.trim().startsWith('<!doctype') || rawText.trim().startsWith('<html')) {
      console.error(`[api] ${url} returned HTML instead of JSON. Check serverless routing (vercel.json / api/v1.ts).`);
      throw new ApiError(
        'The server is temporarily unavailable. Please try again shortly.',
        response.status || 502,
        { code: 'API_ROUTING_ERROR' }
      );
    }
  }

  let data: any = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new ApiError('The server sent an unexpected response. Please try again.', response.status || 500);
  }

  if (!response.ok) {
    if (response.status === 409) {
      throw new ApiError(
        data.message || 'Room reservation conflict detected.',
        409,
        { code: data.code || 'BOOKING_CONFLICT', conflict: data }
      );
    }
    const fallback =
      response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : response.status >= 500
          ? 'Something went wrong on our side. Please try again.'
          : `Request failed (${response.status})`;
    throw new ApiError(
      data.message || fallback,
      response.status,
      { code: data.error, details: data.details }
    );
  }

  return data as T;
}

function normalizeClientRoom(r: any): Room {
  const eq = r.equipment || r.amenities || r.facilities || r.features || [];
  const opStatus = r.operationalStatus || (r.isActive === false ? 'decommissioned' : 'available');
  return {
    ...r,
    roomName: r.name,
    amenities: eq,
    equipment: eq,
    features: eq,
    facilities: eq,
    category: r.roomType,
    image: r.imageUrl || r.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    color: 'emerald',
    operationalStatus: opStatus,
    status: opStatus === 'available' ? 'available' : opStatus === 'maintenance' ? 'maintenance' : 'unavailable',
    buffer_time: r.bufferMinutes ?? 0,
    contactDepartment: r.department
  };
}

function normalizeClientBooking(b: any): Booking {
  return {
    ...b,
    room_id: b.roomId,
    room_name: b.roomName,
    summary: b.title || b.summary,
    start_time: b.startTime,
    end_time: b.endTime,
    creator_name: b.creatorName,
    creator_email: b.creatorEmail,
    user_id: b.userId,
    rejection_reason: b.rejectionReason
  };
}

export const apiClient = {
  async getHealth() {
    return apiRequest<{
      status: string;
      version: string;
      storageMode: string;
      aiConfigured: boolean;
      timestamp: string;
    }>('/health');
  },

  async getConfig(): Promise<InstitutionalConfig> {
    return apiRequest<InstitutionalConfig>('/config');
  },

  async updateConfig(payload: Partial<InstitutionalConfig>): Promise<{ message: string; config: InstitutionalConfig }> {
    return apiRequest('/admin/config', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },

  async getAuthMe(): Promise<{ user: User }> {
    return apiRequest('/auth/me');
  },

  async syncAuthProfile(payload: { fullName?: string; requestedRole?: 'student' | 'faculty'; department?: string }): Promise<{ user: User }> {
    return apiRequest('/auth/sync', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async listRooms(filters?: {
    date?: string;
    startTime?: string;
    endTime?: string;
    capacity?: number;
    building?: string;
    department?: string;
    roomType?: string;
    equipment?: string[];
    operationalStatus?: string;
    availableOnly?: boolean;
    search?: string;
  }): Promise<Room[]> {
    const params = new URLSearchParams();
    if (filters?.date) params.set('date', filters.date);
    if (filters?.startTime) params.set('startTime', filters.startTime);
    if (filters?.endTime) params.set('endTime', filters.endTime);
    if (filters?.capacity && filters.capacity > 0) params.set('capacity', String(filters.capacity));
    if (filters?.building && filters.building !== 'all') params.set('building', filters.building);
    if (filters?.department && filters.department !== 'all') params.set('department', filters.department);
    if (filters?.roomType && filters.roomType !== 'all') params.set('roomType', filters.roomType);
    if (filters?.equipment && filters.equipment.length > 0) params.set('equipment', filters.equipment.join(','));
    if (filters?.operationalStatus && filters.operationalStatus !== 'all') params.set('operationalStatus', filters.operationalStatus);
    if (filters?.availableOnly) params.set('availableOnly', 'true');
    if (filters?.search) params.set('search', filters.search);

    const qs = params.toString();
    const res = await apiRequest<{ total: number; data: any[] }>(`/rooms${qs ? `?${qs}` : ''}`);
    return (res.data || []).map(normalizeClientRoom);
  },

  async getRoomById(id: string): Promise<{ room: Room; upcomingBookings: Booking[]; maintenanceBlocks: MaintenanceBlock[] }> {
    const res = await apiRequest<{ room: any; upcomingBookings: any[]; maintenanceBlocks: MaintenanceBlock[] }>(`/rooms/${encodeURIComponent(id)}`);
    return {
      room: normalizeClientRoom(res.room),
      upcomingBookings: (res.upcomingBookings || []).map(normalizeClientBooking),
      maintenanceBlocks: res.maintenanceBlocks || []
    };
  },

  async getAvailability(params: { date: string; building?: string; roomId?: string }) {
    const qs = new URLSearchParams({ date: params.date });
    if (params.building && params.building !== 'all') qs.set('building', params.building);
    if (params.roomId && params.roomId !== 'all') qs.set('roomId', params.roomId);
    return apiRequest<{ date: string; matrix: any[] }>(`/rooms/availability?${qs.toString()}`);
  },

  async createRoom(payload: any): Promise<Room> {
    const res = await apiRequest<{ room: any }>('/admin/rooms', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return normalizeClientRoom(res.room);
  },

  async updateRoom(id: string, payload: any): Promise<Room> {
    const res = await apiRequest<{ room: any }>(`/admin/rooms/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return normalizeClientRoom(res.room);
  },

  async updateRoomStatus(id: string, payload: { isActive?: boolean; operationalStatus?: string }): Promise<Room> {
    const res = await apiRequest<{ room: any }>(`/admin/rooms/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return normalizeClientRoom(res.room);
  },

  async deleteRoom(id: string): Promise<{ message: string }> {
    return apiRequest(`/admin/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async createBooking(payload: {
    roomId: string;
    title: string;
    purpose: string;
    bookingType: string;
    startTime: string;
    endTime: string;
    attendeeCount: number;
  }): Promise<{ message: string; booking: Booking; calendarLinks: any }> {
    const res = await apiRequest<{ message: string; booking: any; calendarLinks: any }>('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return {
      ...res,
      booking: normalizeClientBooking(res.booking)
    };
  },

  async getMyBookings(params?: { status?: string; page?: number; limit?: number }): Promise<{ total: number; bookings: Booking[] }> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const res = await apiRequest<{ total: number; bookings: any[] }>(`/bookings/my${qs.toString() ? `?${qs.toString()}` : ''}`);
    return {
      total: res.total,
      bookings: (res.bookings || []).map(normalizeClientBooking)
    };
  },

  async getSchedule(params?: { date?: string; startDate?: string; endDate?: string; roomId?: string }): Promise<{
    total: number;
    bookings: Booking[];
    maintenanceBlocks: MaintenanceBlock[];
  }> {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.roomId && params.roomId !== 'all') qs.set('roomId', params.roomId);
    const res = await apiRequest<{ total: number; bookings: any[]; maintenanceBlocks: MaintenanceBlock[] }>(
      `/bookings/schedule${qs.toString() ? `?${qs.toString()}` : ''}`
    );
    return {
      total: res.total,
      bookings: (res.bookings || []).map(normalizeClientBooking),
      maintenanceBlocks: res.maintenanceBlocks || []
    };
  },

  async cancelBooking(id: string): Promise<{ message: string; booking: Booking }> {
    const res = await apiRequest<{ message: string; booking: any }>(`/bookings/${encodeURIComponent(id)}/cancel`, {
      method: 'PATCH'
    });
    return {
      message: res.message,
      booking: normalizeClientBooking(res.booking)
    };
  },

  async adminListBookings(params?: {
    status?: string;
    roomId?: string;
    date?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ total: number; bookings: Booking[] }> {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.roomId && params.roomId !== 'all') qs.set('roomId', params.roomId);
    if (params?.date) qs.set('date', params.date);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));

    const res = await apiRequest<{ total: number; bookings: any[] }>(`/admin/bookings${qs.toString() ? `?${qs.toString()}` : ''}`);
    return {
      total: res.total,
      bookings: (res.bookings || []).map(normalizeClientBooking)
    };
  },

  async approveBooking(id: string): Promise<{ message: string; booking: Booking }> {
    const res = await apiRequest<{ message: string; booking: any }>(`/admin/bookings/${encodeURIComponent(id)}/approve`, {
      method: 'PATCH'
    });
    return {
      message: res.message,
      booking: normalizeClientBooking(res.booking)
    };
  },

  async rejectBooking(id: string, reason: string): Promise<{ message: string; booking: Booking }> {
    const res = await apiRequest<{ message: string; booking: any }>(`/admin/bookings/${encodeURIComponent(id)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason })
    });
    return {
      message: res.message,
      booking: normalizeClientBooking(res.booking)
    };
  },

  async listMaintenance(roomId?: string): Promise<MaintenanceBlock[]> {
    const qs = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
    const res = await apiRequest<{ blocks: MaintenanceBlock[] }>(`/admin/maintenance${qs}`);
    return res.blocks || [];
  },

  async createMaintenance(payload: {
    roomId: string;
    startTime: string;
    endTime: string;
    reason: string;
  }): Promise<MaintenanceBlock> {
    const res = await apiRequest<{ block: MaintenanceBlock }>('/admin/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.block;
  },

  async deleteMaintenance(id: string): Promise<void> {
    await apiRequest(`/admin/maintenance/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async getAnalytics() {
    return apiRequest<any>('/admin/analytics');
  },

  async listUsers(): Promise<User[]> {
    const res = await apiRequest<{ users: any[] }>('/admin/users');
    return (res.users || []).map((u) => ({
      ...u,
      name: u.fullName || u.name || u.email
    }));
  },

  async updateUserRole(id: string, role: 'student' | 'faculty' | 'admin') {
    return apiRequest(`/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  },

  async recommendRoom(payload: {
    prompt?: string;
    attendeeCount?: number;
    requiredFeatures?: string[];
    building?: string;
    roomType?: string;
    purpose?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }) {
    return apiRequest<any>('/ai/recommend', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
