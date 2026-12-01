import { z } from 'zod';

export type UserRole = 'student' | 'faculty' | 'admin';

export type RoomType =
  | 'Lecture Hall'
  | 'Classroom'
  | 'Seminar Room'
  | 'Conference Room'
  | 'Laboratory'
  | 'Meeting Room';

export type OperationalStatus =
  | 'available'
  | 'maintenance'
  | 'unavailable'
  | 'decommissioned';

export type BookingType =
  | 'Academic'
  | 'Meeting'
  | 'Seminar'
  | 'Workshop'
  | 'Event'
  | 'Research';

export type BookingStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled'
  | 'Completed';

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  department?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AvailabilitySchedule {
  openDays: number[];
  startHour: string;
  endHour: string;
}

export interface RoomRecord {
  id: string;
  name: string;
  building: string;
  buildingId?: string;
  department?: string;
  departmentId?: string;
  floor: number;
  roomNumber: string;
  capacity: number;
  description: string;
  amenities: string[];
  equipment: string[];
  seatingArrangement: string;
  accessibilityInfo: string;
  roomType: RoomType;
  imageUrl: string;
  isActive: boolean;
  operationalStatus: OperationalStatus;
  maintenanceStatus: 'operational' | 'maintenance' | 'closed';
  requiresApproval: boolean;
  bufferMinutes: number;
  availabilitySchedule: AvailabilitySchedule;
  isSampleData?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BookingRecord {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  purpose: string;
  bookingType: BookingType;
  startTime: string; // ISO 8601 UTC
  endTime: string;   // ISO 8601 UTC
  date: string;      // YYYY-MM-DD
  status: BookingStatus;
  creatorName: string;
  creatorEmail: string;
  attendeeCount: number;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MaintenanceBlockRecord {
  id: string;
  roomId: string;
  startTime: string;
  endTime: string;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface BuildingRecord {
  id: string;
  name: string;
  code: string;
  floors: number;
  address?: string;
  isActive: boolean;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  code: string;
  buildingId?: string;
  buildingName?: string;
  isActive: boolean;
}

export interface HolidayRecord {
  id: string;
  date: string;
  name: string;
}

export interface InstitutionalConfigRecord {
  institutionName: string;
  operationalHours: {
    start: string;
    end: string;
  };
  minBookingMinutes: number;
  maxBookingMinutes: number;
  maxAdvanceDays: number;
  pendingBlocksAvailability: boolean;
  defaultRequiresApproval: boolean;
  holidays: HolidayRecord[];
  buildings: BuildingRecord[];
  departments: DepartmentRecord[];
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  createdAt: string;
}

export interface StructuredConflict {
  code: 'BOOKING_CONFLICT' | 'MAINTENANCE_CONFLICT' | 'BUFFER_CONFLICT';
  message: string;
  conflictingBooking: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    creatorName: string;
    status?: string;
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

// =========================
// Zod Validation Schemas
// =========================

export const RoomTypeEnum = z.enum([
  'Lecture Hall',
  'Classroom',
  'Seminar Room',
  'Conference Room',
  'Laboratory',
  'Meeting Room'
]);

export const OperationalStatusEnum = z.enum([
  'available',
  'maintenance',
  'unavailable',
  'decommissioned'
]);

export const BookingTypeEnum = z.enum([
  'Academic',
  'Meeting',
  'Seminar',
  'Workshop',
  'Event',
  'Research'
]);

export const CreateBookingSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(140, 'Event title cannot exceed 140 characters'),
  purpose: z.string().trim().min(3, 'Purpose must be at least 3 characters').max(500, 'Purpose cannot exceed 500 characters'),
  bookingType: BookingTypeEnum.optional().default('Academic'),
  startTime: z.string().datetime({ message: 'Start time must be a valid ISO 8601 UTC timestamp' }),
  endTime: z.string().datetime({ message: 'End time must be a valid ISO 8601 UTC timestamp' }),
  attendeeCount: z.number().int().min(1, 'At least 1 attendee is required').max(5000, 'Attendee count too large')
}).refine(data => new Date(data.startTime).getTime() < new Date(data.endTime).getTime(), {
  message: 'Start time must be earlier than end time',
  path: ['endTime']
});

export const RejectBookingSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a brief rejection reason (at least 3 characters)').max(400)
});

export const CreateRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name is required').max(120),
  roomNumber: z.string().trim().min(1, 'Room number is required').max(40),
  building: z.string().trim().min(2, 'Building is required').max(120),
  department: z.string().trim().max(120).optional().default('Central Academic Administration'),
  floor: z.coerce.number().int().min(-2).max(30).default(1),
  roomType: RoomTypeEnum.default('Seminar Room'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(5000),
  equipment: z.array(z.string().trim().min(1)).optional().default([]),
  amenities: z.array(z.string().trim().min(1)).optional(),
  seatingArrangement: z.string().trim().max(100).optional().default('Standard Flexible'),
  accessibilityInfo: z.string().trim().max(200).optional().default('Step-free / Elevator accessible'),
  description: z.string().trim().max(600).optional().default('Campus scheduling space'),
  operationalStatus: OperationalStatusEnum.optional().default('available'),
  requiresApproval: z.boolean().optional().default(true),
  bufferMinutes: z.coerce.number().int().min(0).max(120).optional().default(15),
  imageUrl: z.string().trim().optional().default(''),
  availabilitySchedule: z.object({
    openDays: z.array(z.number().int().min(0).max(6)).min(1),
    startHour: z.string().regex(/^\d{2}:\d{2}$/),
    endHour: z.string().regex(/^\d{2}:\d{2}$/)
  }).optional()
});

export const UpdateRoomSchema = CreateRoomSchema.partial().extend({
  isActive: z.boolean().optional()
});

export const UpdateRoomStatusSchema = z.object({
  isActive: z.boolean().optional(),
  operationalStatus: OperationalStatusEnum.optional(),
  maintenanceStatus: z.enum(['operational', 'maintenance', 'closed']).optional()
});

export const CreateMaintenanceSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  startTime: z.string().datetime({ message: 'Valid ISO start time required' }),
  endTime: z.string().datetime({ message: 'Valid ISO end time required' }),
  reason: z.string().trim().min(3, 'Maintenance reason is required').max(300)
}).refine(d => new Date(d.startTime).getTime() < new Date(d.endTime).getTime(), {
  message: 'Maintenance start time must precede end time',
  path: ['endTime']
});

export const QueryAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted YYYY-MM-DD').optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  roomId: z.string().optional(),
  building: z.string().optional()
});

export const AIRecommendSchema = z.object({
  prompt: z.string().trim().min(3, 'Prompt must be at least 3 characters').max(1000).optional(),
  attendeeCount: z.number().int().positive().max(5000).optional(),
  requiredFeatures: z.array(z.string()).optional(),
  building: z.string().optional(),
  roomType: z.string().optional(),
  purpose: z.string().optional(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional()
});

export const UpdateInstitutionalConfigSchema = z.object({
  institutionName: z.string().trim().min(2).max(150).optional(),
  operationalHours: z.object({
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/)
  }).optional(),
  minBookingMinutes: z.coerce.number().int().min(5).max(120).optional(),
  maxBookingMinutes: z.coerce.number().int().min(30).max(1440).optional(),
  maxAdvanceDays: z.coerce.number().int().min(1).max(365).optional(),
  pendingBlocksAvailability: z.boolean().optional(),
  defaultRequiresApproval: z.boolean().optional(),
  holidays: z.array(z.object({
    id: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    name: z.string().trim().min(1).max(120)
  })).optional(),
  buildings: z.array(z.object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    code: z.string().trim().min(1).max(20),
    floors: z.coerce.number().int().min(1).max(50),
    address: z.string().optional(),
    isActive: z.boolean().optional()
  })).optional(),
  departments: z.array(z.object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    code: z.string().trim().min(1).max(20),
    buildingId: z.string().optional(),
    buildingName: z.string().optional(),
    isActive: z.boolean().optional()
  })).optional()
});
