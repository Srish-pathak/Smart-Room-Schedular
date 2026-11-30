import { z } from 'zod';

export type UserRole = 'student' | 'faculty' | 'admin' | 'staff';

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
}

export interface RoomRecord {
  id: string;
  name: string;
  building: string;
  floor: number;
  roomNumber: string;
  capacity: number;
  description: string;
  amenities: string[];
  roomType: 'seminar' | 'lab' | 'conference' | 'discussion' | 'classroom';
  imageUrl: string;
  isActive: boolean;
  maintenanceStatus: 'operational' | 'maintenance' | 'closed';
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  purpose: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  status: 'confirmed' | 'cancelled' | 'pending';
  creatorName: string;
  creatorEmail: string;
  attendeeCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface StructuredConflict {
  code: 'BOOKING_CONFLICT';
  message: string;
  conflictingBooking: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    creatorName: string;
  };
  sisterRooms: Array<{
    id: string;
    name: string;
    capacity: number;
    building: string;
    amenities: string[];
  }>;
  nextAvailableSlot?: {
    startTime: string;
    endTime: string;
  };
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

// Zod Validation Schemas
export const CreateBookingSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  title: z.string().min(3, 'Title must be at least 3 characters'),
  purpose: z.string().optional().default('Academic / Departmental Meeting'),
  startTime: z.string().datetime({ message: 'Start time must be a valid ISO 8601 string' }),
  endTime: z.string().datetime({ message: 'End time must be a valid ISO 8601 string' }),
  attendeeCount: z.number().int().positive().optional().default(1)
}).refine(data => new Date(data.startTime).getTime() < new Date(data.endTime).getTime(), {
  message: 'Start time must precede end time',
  path: ['endTime']
});

export const QueryAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted YYYY-MM-DD').optional(),
  roomId: z.string().optional()
});

export const AIRecommendSchema = z.object({
  prompt: z.string().min(3, 'Prompt must be at least 3 characters'),
  attendeeCount: z.number().int().positive().optional(),
  requiredFeatures: z.array(z.string()).optional(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional()
});

export const UpdateRoomStatusSchema = z.object({
  isActive: z.boolean().optional(),
  maintenanceStatus: z.enum(['operational', 'maintenance', 'closed']).optional()
});
