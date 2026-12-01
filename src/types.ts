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

export type BookingLifecycleStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled'
  | 'Completed';

export interface AvailabilitySchedule {
  openDays: number[]; // 0 = Sun ... 6 = Sat
  startHour: string;  // "08:00"
  endHour: string;    // "21:00"
}

export interface Room {
  id: string;
  name: string;
  roomName?: string;
  roomNumber?: string;
  building?: string;
  buildingId?: string;
  department?: string;
  departmentId?: string;
  floor?: string | number;
  roomType?: RoomType | string;
  category?: string;
  capacity: number;
  amenities?: string[];
  equipment?: string[];
  features: string[];
  facilities?: string[];
  seatingArrangement?: string;
  accessibilityInfo?: string;
  description?: string;
  operationalStatus?: OperationalStatus;
  status: 'available' | 'booked' | 'expiring_soon' | 'maintenance' | 'unavailable';
  isActive?: boolean;
  requiresApproval?: boolean;
  bufferMinutes?: number;
  buffer_time?: number;
  availabilitySchedule?: AvailabilitySchedule;
  image: string;
  color: string;
  bestFor?: string;
  contactDepartment?: string;
  isSampleData?: boolean;
  isAvailableForSlot?: boolean;
  slotConflictReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  roomId?: string;
  room_id?: string;
  roomName: string;
  room_name?: string;
  roomBuilding?: string;
  roomNumber?: string;
  userId?: string;
  user_id?: string;
  title?: string;
  summary: string;
  purpose?: string;
  bookingType?: BookingType | string;
  attendeeCount?: number;
  startTime: string;
  start_time?: string;
  endTime: string;
  end_time?: string;
  date?: string;
  status: BookingLifecycleStatus;
  creatorName: string;
  creator_name?: string;
  creatorEmail: string;
  creator_email?: string;
  rejectionReason?: string;
  rejection_reason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  cancelledAt?: string;
  checkedIn?: boolean;
  checkInTime?: string;
  googleCalendarUrl?: string;
  icsDownloadUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MaintenanceBlock {
  id: string;
  roomId: string;
  roomName?: string;
  startTime: string;
  endTime: string;
  reason: string;
  createdBy?: string;
  createdAt: string;
}

export interface BuildingConfig {
  id: string;
  name: string;
  code: string;
  floors: number;
  address?: string;
  isActive?: boolean;
}

export interface DepartmentConfig {
  id: string;
  name: string;
  code: string;
  buildingId?: string;
  buildingName?: string;
  isActive?: boolean;
}

export interface HolidayConfig {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
}

export interface InstitutionalConfig {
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
  holidays: HolidayConfig[];
  buildings: BuildingConfig[];
  departments: DepartmentConfig[];
  updatedAt?: string;
}

export interface User {
  id: string;
  uid?: string;
  name: string;
  fullName?: string;
  email: string;
  role: 'admin' | 'faculty' | 'student';
  department?: string;
  avatarUrl?: string;
  profilePhoto?: string;
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  createdAt: string;
}
