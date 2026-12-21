import {
  RoomRecord,
  BookingRecord,
  StructuredConflict,
  UserRecord,
  UserRole,
  MaintenanceBlockRecord,
  InstitutionalConfigRecord,
  AuditLogRecord,
  BuildingRecord,
  DepartmentRecord
} from './types.js';
import { randomUUID } from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { findBookingConflicts, checkIntervalOverlap } from '../lib/conflictSolver.js';
import { canTransitionBookingStatus } from '../auth/rbac.js';
import { firestoreRest, hasServiceAccount } from './firestoreRest.js';
import { resolveFirebaseConfig } from './firebaseAuthVerify.js';

export const SAMPLE_BUILDINGS: BuildingRecord[] = [
  { id: 'bld-lhc', name: 'Lecture Hall Complex (Sample)', code: 'LHC', floors: 3, address: 'Academic Zone', isActive: true },
  { id: 'bld-cse', name: 'Dept. of Computer Science Block (Sample)', code: 'CSE', floors: 3, address: 'Engineering Wing', isActive: true },
  { id: 'bld-ece', name: 'Dept. of Electronics Block (Sample)', code: 'ECE', floors: 2, address: 'Engineering Wing', isActive: true },
  { id: 'bld-admin', name: 'Central Seminar & Admin Block (Sample)', code: 'ADM', floors: 3, address: 'Central Campus', isActive: true },
  { id: 'bld-lib', name: 'Central Library Study Wing (Sample)', code: 'LIB', floors: 2, address: 'Library Square', isActive: true }
];

export const SAMPLE_DEPARTMENTS: DepartmentRecord[] = [
  { id: 'dept-caa', name: 'Central Academic Affairs', code: 'CAA', buildingId: 'bld-admin', buildingName: 'Central Seminar & Admin Block (Sample)', isActive: true },
  { id: 'dept-cse', name: 'Computer Science & Engineering', code: 'CSE', buildingId: 'bld-cse', buildingName: 'Dept. of Computer Science Block (Sample)', isActive: true },
  { id: 'dept-ece', name: 'Electronics Engineering', code: 'ECE', buildingId: 'bld-ece', buildingName: 'Dept. of Electronics Block (Sample)', isActive: true },
  { id: 'dept-me', name: 'Mechanical Engineering', code: 'ME', buildingId: 'bld-lhc', buildingName: 'Lecture Hall Complex (Sample)', isActive: true },
  { id: 'dept-lib', name: 'Central Library & Study Resources', code: 'LIB', buildingId: 'bld-lib', buildingName: 'Central Library Study Wing (Sample)', isActive: true }
];

export const DEFAULT_CONFIG: InstitutionalConfigRecord = {
  institutionName: 'IIT (BHU), Varanasi — Smart Room Scheduler',
  operationalHours: { start: '08:00', end: '21:00' },
  minBookingMinutes: 10,
  maxBookingMinutes: 480,
  maxAdvanceDays: 90,
  pendingBlocksAvailability: false,
  defaultRequiresApproval: true,
  holidays: [],
  buildings: SAMPLE_BUILDINGS,
  departments: SAMPLE_DEPARTMENTS,
  updatedAt: new Date().toISOString()
};

/**
 * Sample / demonstration campus room templates.
 * bufferMinutes defaults to 0 so adjacent bookings [10:00,11:00) & [11:00,12:00)
 * are allowed unless an admin configures a turnover buffer for a room.
 */
export const SEED_ROOMS: RoomRecord[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Sample Lecture Hall L-101',
    building: 'Lecture Hall Complex (Sample)',
    buildingId: 'bld-lhc',
    department: 'Central Academic Affairs',
    departmentId: 'dept-caa',
    floor: 1,
    roomNumber: 'L-101',
    capacity: 180,
    description: 'Sample tiered lecture hall equipped for undergraduate courses, guest talks, and department assemblies.',
    amenities: ['Dual Projector', 'Podium Mic', 'AC', 'Acoustic Panels', 'Wi-Fi'],
    equipment: ['Dual Projector', 'Podium Mic', 'AC', 'Acoustic Panels', 'Wi-Fi'],
    seatingArrangement: 'Tiered Fixed Auditorium',
    accessibilityInfo: 'Ground-floor ramp, 4 wheelchair bays, assistive listening loop',
    roomType: 'Lecture Hall',
    imageUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: false,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Sample Seminar Hall S-201',
    building: 'Central Seminar & Admin Block (Sample)',
    buildingId: 'bld-admin',
    department: 'Central Academic Affairs',
    departmentId: 'dept-caa',
    floor: 2,
    roomNumber: 'S-201',
    capacity: 80,
    description: 'Sample seminar hall configured for thesis defenses, academic colloquia, and workshops.',
    amenities: ['Projector', 'Smart Board', 'AC', 'Video Conferencing', 'Microphone', 'Wi-Fi'],
    equipment: ['Projector', 'Smart Board', 'AC', 'Video Conferencing', 'Microphone', 'Wi-Fi'],
    seatingArrangement: 'Theater / Convertible Chairs',
    accessibilityInfo: 'Elevator access, step-free entry',
    roomType: 'Seminar Room',
    imageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: false,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Sample Systems Computing Lab C-201',
    building: 'Dept. of Computer Science Block (Sample)',
    buildingId: 'bld-cse',
    department: 'Computer Science & Engineering',
    departmentId: 'dept-cse',
    floor: 2,
    roomNumber: 'C-201',
    capacity: 45,
    description: 'Sample workstation laboratory for programming tutorials, lab evaluations, and technical workshops.',
    amenities: ['Workstations', 'Gigabit LAN', 'Projector', 'AC', 'Whiteboard', 'UPS'],
    equipment: ['Workstations', 'Gigabit LAN', 'Projector', 'AC', 'Whiteboard', 'UPS'],
    seatingArrangement: 'Clustered Lab Benches',
    accessibilityInfo: 'Elevator access on west wing',
    roomType: 'Laboratory',
    imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: true,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'Sample AI & Research Lab C-202',
    building: 'Dept. of Computer Science Block (Sample)',
    buildingId: 'bld-cse',
    department: 'Computer Science & Engineering',
    departmentId: 'dept-cse',
    floor: 2,
    roomNumber: 'C-202',
    capacity: 30,
    description: 'Sample graduate research lab with compute workstations and smart display for project demos.',
    amenities: ['GPU Workstations', 'Smart Board', 'Projector', 'AC', 'Wi-Fi'],
    equipment: ['GPU Workstations', 'Smart Board', 'Projector', 'AC', 'Wi-Fi'],
    seatingArrangement: 'Research Pods',
    accessibilityInfo: 'Elevator access, adjustable-height desk available',
    roomType: 'Laboratory',
    imageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: true,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    name: 'Sample Executive Conference Room A-301',
    building: 'Central Seminar & Admin Block (Sample)',
    buildingId: 'bld-admin',
    department: 'Central Academic Affairs',
    departmentId: 'dept-caa',
    floor: 3,
    roomNumber: 'A-301',
    capacity: 22,
    description: 'Sample conference suite with video conferencing equipment for committee and faculty meetings.',
    amenities: ['4K Display', 'Video Conferencing', 'Conference Mic', 'AC', 'Wi-Fi'],
    equipment: ['4K Display', 'Video Conferencing', 'Conference Mic', 'AC', 'Wi-Fi'],
    seatingArrangement: 'Executive Boardroom Table',
    accessibilityInfo: 'Elevator access, wide doorway',
    roomType: 'Conference Room',
    imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: true,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '66666666-6666-6666-6666-666666666666',
    name: 'Sample ECE Classroom E-104',
    building: 'Dept. of Electronics Block (Sample)',
    buildingId: 'bld-ece',
    department: 'Electronics Engineering',
    departmentId: 'dept-ece',
    floor: 1,
    roomNumber: 'E-104',
    capacity: 60,
    description: 'Sample departmental classroom and seminar room for tutorials and postgraduate lectures.',
    amenities: ['Projector', 'Whiteboard', 'AC', 'Audio System', 'Wi-Fi'],
    equipment: ['Projector', 'Whiteboard', 'AC', 'Audio System', 'Wi-Fi'],
    seatingArrangement: 'Standard Classroom Rows',
    accessibilityInfo: 'Ground floor step-free corridor',
    roomType: 'Classroom',
    imageUrl: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: false,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '77777777-7777-7777-7777-777777777777',
    name: 'Sample Collaborative Meeting Room LIB-104',
    building: 'Central Library Study Wing (Sample)',
    buildingId: 'bld-lib',
    department: 'Central Library & Study Resources',
    departmentId: 'dept-lib',
    floor: 1,
    roomNumber: 'LIB-104',
    capacity: 12,
    description: 'Sample breakout meeting room for student project reviews, thesis groups, and study sessions.',
    amenities: ['Glass Whiteboard', 'Wall Display', 'AC', 'Wi-Fi'],
    equipment: ['Glass Whiteboard', 'Wall Display', 'AC', 'Wi-Fi'],
    seatingArrangement: 'Round Table Collaboration',
    accessibilityInfo: 'Step-free main library entrance',
    roomType: 'Meeting Room',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: false,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  },
  {
    id: '88888888-8888-8888-8888-888888888888',
    name: 'Sample Hardware & Design Studio E-108',
    building: 'Dept. of Electronics Block (Sample)',
    buildingId: 'bld-ece',
    department: 'Electronics Engineering',
    departmentId: 'dept-ece',
    floor: 1,
    roomNumber: 'E-108',
    capacity: 25,
    description: 'Sample laboratory studio with workbenches, prototyping instrumentation, and display screen.',
    amenities: ['Hardware Workbenches', 'Oscilloscopes', 'Projector', 'AC', 'Safety Kit'],
    equipment: ['Hardware Workbenches', 'Oscilloscopes', 'Projector', 'AC', 'Safety Kit'],
    seatingArrangement: 'Workshop Benches',
    accessibilityInfo: 'Ground-floor accessible entrance',
    roomType: 'Laboratory',
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    operationalStatus: 'available',
    maintenanceStatus: 'operational',
    requiresApproval: true,
    bufferMinutes: 0,
    availabilitySchedule: { openDays: [0, 1, 2, 3, 4, 5, 6], startHour: '00:00', endHour: '23:59' },
    isSampleData: true,
    createdAt: new Date().toISOString()
  }
];

export const SEED_USERS: UserRecord[] = [
  {
    id: 'usr-admin-1',
    email: 'admin@iitbhu.ac.in',
    fullName: 'Campus Room Administrator',
    role: 'admin',
    department: 'Central Academic Affairs',
    createdAt: new Date().toISOString()
  },
  {
    id: 'usr-faculty-1',
    email: 'faculty@iitbhu.ac.in',
    fullName: 'Faculty Coordinator',
    role: 'faculty',
    department: 'Computer Science & Engineering',
    createdAt: new Date().toISOString()
  },
  {
    id: 'usr-student-1',
    email: 'student@iitbhu.ac.in',
    fullName: 'Campus Student',
    role: 'student',
    department: 'Computer Science & Engineering',
    createdAt: new Date().toISOString()
  }
];

// Room Mutex for in-process atomic serialization
class RoomMutex {
  private locks = new Map<string, Promise<void>>();

  async acquire(roomId: string): Promise<() => void> {
    while (this.locks.has(roomId)) {
      await this.locks.get(roomId);
    }

    let release: () => void;
    const lockPromise = new Promise<void>((resolve) => {
      release = () => {
        this.locks.delete(roomId);
        resolve();
      };
    });

    this.locks.set(roomId, lockPromise);
    return release!;
  }
}

export type StorageMode = 'supabase' | 'firestore' | 'memory-test';

function parseFloorNumber(floor: any): number {
  if (typeof floor === 'number' && !isNaN(floor)) return floor;
  if (typeof floor === 'string') {
    if (floor.toLowerCase().includes('ground')) return 0;
    const match = floor.match(/-?\d+/);
    if (match) return parseInt(match[0], 10);
  }
  return 1;
}

function normalizeBookingStatus(raw: any, endTime?: string): BookingRecord['status'] {
  const s = String(raw || 'Pending').toLowerCase();
  if (s === 'approved' || s === 'confirmed') {
    if (endTime && !isNaN(new Date(endTime).getTime()) && new Date(endTime).getTime() < Date.now()) {
      return 'Completed';
    }
    return 'Approved';
  }
  if (s === 'rejected') return 'Rejected';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'completed') return 'Completed';
  return 'Pending';
}

function normalizeRoomDoc(id: string, raw: any): RoomRecord {
  const equipment = Array.isArray(raw.equipment)
    ? raw.equipment
    : Array.isArray(raw.amenities)
    ? raw.amenities
    : Array.isArray(raw.facilities)
    ? raw.facilities
    : Array.isArray(raw.features)
    ? raw.features
    : [];

  const isActive = raw.is_active !== undefined ? Boolean(raw.is_active) : raw.isActive !== undefined ? Boolean(raw.isActive) : true;
  const rawMaint = raw.maintenance_status || raw.maintenanceStatus;
  let opStatus: RoomRecord['operationalStatus'] = raw.operational_status || raw.operationalStatus || 'available';
  if (!raw.operational_status && !raw.operationalStatus) {
    if (!isActive || raw.status === 'decommissioned') opStatus = 'decommissioned';
    else if (rawMaint === 'maintenance' || rawMaint === 'under_maintenance' || raw.status === 'maintenance' || raw.status === 'expiring_soon') opStatus = 'maintenance';
    else if (rawMaint === 'closed' || raw.status === 'unavailable') opStatus = 'unavailable';
    else opStatus = 'available';
  }

  return {
    id,
    name: raw.name || raw.roomName || 'Campus Room',
    building: raw.building || 'Main Campus',
    buildingId: raw.building_id || raw.buildingId,
    department: raw.department || raw.contactDepartment || 'Central Academic Affairs',
    departmentId: raw.department_id || raw.departmentId,
    floor: parseFloorNumber(raw.floor),
    roomNumber: raw.room_number || raw.roomNumber || raw.name || 'Room',
    capacity: Number(raw.capacity || 20),
    description: raw.description || raw.bestFor || 'Campus scheduling space.',
    amenities: equipment,
    equipment,
    seatingArrangement: raw.seating_arrangement || raw.seatingArrangement || 'Standard Flexible',
    accessibilityInfo: raw.accessibility_info || raw.accessibilityInfo || 'Step-free access',
    roomType: raw.room_type || raw.roomType || raw.category || 'Seminar Room',
    imageUrl: raw.image_url || raw.imageUrl || raw.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    isActive,
    operationalStatus: opStatus,
    maintenanceStatus: opStatus === 'available' ? 'operational' : opStatus === 'maintenance' ? 'maintenance' : 'closed',
    requiresApproval: raw.requires_approval !== undefined ? Boolean(raw.requires_approval) : raw.requiresApproval !== undefined ? Boolean(raw.requiresApproval) : true,
    bufferMinutes: Number(raw.buffer_minutes ?? raw.bufferMinutes ?? raw.buffer_time ?? 0),
    availabilitySchedule: raw.availability_schedule || raw.availabilitySchedule || {
      openDays: [0, 1, 2, 3, 4, 5, 6],
      startHour: '00:00',
      endHour: '23:59'
    },
    isSampleData: Boolean(raw.is_sample_data ?? raw.isSampleData),
    createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updated_at || raw.updatedAt
  };
}

function normalizeBookingDoc(id: string, raw: any): BookingRecord {
  const startTime = raw.start_time || raw.startTime || new Date().toISOString();
  const endTime = raw.end_time || raw.endTime || new Date().toISOString();
  return {
    id,
    roomId: raw.room_id || raw.roomId || '',
    userId: raw.user_id || raw.userId || '',
    title: raw.title || raw.summary || 'Room Reservation',
    purpose: raw.purpose || raw.summary || 'Academic Session',
    bookingType: raw.booking_type || raw.bookingType || 'Academic',
    startTime,
    endTime,
    date: raw.date || startTime.split('T')[0],
    status: normalizeBookingStatus(raw.status, endTime),
    creatorName: raw.creator_name || raw.creatorName || 'Campus Member',
    creatorEmail: (raw.creator_email || raw.creatorEmail || '').toLowerCase(),
    attendeeCount: Number(raw.attendee_count || raw.attendeeCount || 1),
    rejectionReason: raw.rejection_reason || raw.rejectionReason || undefined,
    reviewedBy: raw.reviewed_by || raw.reviewedBy || undefined,
    reviewedAt: raw.reviewed_at || raw.reviewedAt || undefined,
    cancelledAt: raw.cancelled_at || raw.cancelledAt || undefined,
    createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updated_at || raw.updatedAt
  };
}

class DatabaseManager {
  private rooms: RoomRecord[] = [...SEED_ROOMS];
  private bookings: BookingRecord[] = [];
  private maintenanceBlocks: MaintenanceBlockRecord[] = [];
  private users: UserRecord[] = [...SEED_USERS];
  private auditLogs: AuditLogRecord[] = [];
  private config: InstitutionalConfigRecord = { ...DEFAULT_CONFIG };
  private mutex = new RoomMutex();
  private supabase: SupabaseClient | null = null;
  private storageMode: StorageMode = 'memory-test';

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

    const forcedFirestore = process.env.STORAGE_MODE === 'firestore';
    if (
      process.env.STORAGE_MODE === 'memory' ||
      (process.env.NODE_ENV === 'test' && !forcedFirestore)
    ) {
      this.storageMode = 'memory-test';
      return;
    }

    if (supabaseUrl && supabaseKey && !supabaseUrl.includes('your-project')) {
      try {
        this.supabase = createClient(supabaseUrl, supabaseKey);
        this.storageMode = 'supabase';
        return;
      } catch (err) {
        console.warn('Could not initialize Supabase client:', err);
      }
    }

    const fb = resolveFirebaseConfig();
    if (fb.projectId) {
      this.storageMode = 'firestore';
      if (!hasServiceAccount() && process.env.NODE_ENV === 'production') {
        console.warn(
          '[storage] Firestore mode without FIREBASE_SERVICE_ACCOUNT: writes use end-user tokens and depend on deployed firestore.rules.'
        );
      }
    } else {
      this.storageMode = 'memory-test';
    }
  }

  getStorageMode(): StorageMode {
    return this.storageMode;
  }

  /** How the API authenticates to Firestore (only meaningful in firestore mode). */
  getFirestoreAuthMode(): 'service-account' | 'user-token' | 'n/a' {
    if (this.storageMode !== 'firestore') return 'n/a';
    return hasServiceAccount() ? 'service-account' : 'user-token';
  }

  // Only used in tests to reset in-memory state cleanly
  resetMemoryStore(): void {
    this.rooms = SEED_ROOMS.map((r) => ({ ...r }));
    this.bookings = [];
    this.maintenanceBlocks = [];
    this.users = SEED_USERS.map((u) => ({ ...u }));
    this.auditLogs = [];
    this.config = { ...DEFAULT_CONFIG };
  }

  // =========================
  // Institutional Config
  // =========================
  async getConfig(token?: string): Promise<InstitutionalConfigRecord> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const [{ data: cfgRows }, { data: bldRows }, { data: deptRows }] = await Promise.all([
        this.supabase.from('institutional_config').select('*').eq('id', 'default').maybeSingle(),
        this.supabase.from('buildings').select('*').order('name'),
        this.supabase.from('departments').select('*').order('name')
      ]);

      return {
        institutionName: cfgRows?.institution_name || DEFAULT_CONFIG.institutionName,
        operationalHours: cfgRows?.operational_hours || DEFAULT_CONFIG.operationalHours,
        minBookingMinutes: cfgRows?.min_booking_minutes ?? DEFAULT_CONFIG.minBookingMinutes,
        maxBookingMinutes: cfgRows?.max_booking_minutes ?? DEFAULT_CONFIG.maxBookingMinutes,
        maxAdvanceDays: cfgRows?.max_advance_days ?? DEFAULT_CONFIG.maxAdvanceDays,
        pendingBlocksAvailability: cfgRows?.pending_blocks_availability ?? DEFAULT_CONFIG.pendingBlocksAvailability,
        defaultRequiresApproval: cfgRows?.default_requires_approval ?? DEFAULT_CONFIG.defaultRequiresApproval,
        holidays: cfgRows?.holidays || [],
        buildings: (bldRows && bldRows.length > 0 ? bldRows : SAMPLE_BUILDINGS).map((b: any) => ({
          id: b.id,
          name: b.name,
          code: b.code,
          floors: Number(b.floors || 1),
          address: b.address,
          isActive: b.is_active !== false
        })),
        departments: (deptRows && deptRows.length > 0 ? deptRows : SAMPLE_DEPARTMENTS).map((d: any) => ({
          id: d.id,
          name: d.name,
          code: d.code,
          buildingId: d.building_id || d.buildingId,
          buildingName: d.building_name || d.buildingName,
          isActive: d.is_active !== false
        })),
        updatedAt: cfgRows?.updated_at || new Date().toISOString()
      };
    }

    if (this.storageMode === 'firestore') {
      try {
        const docSnap = await firestoreRest.getDocument('settings', 'institutional_config', token);
        if (docSnap?.data) {
          return {
            ...DEFAULT_CONFIG,
            ...docSnap.data
          } as InstitutionalConfigRecord;
        }
      } catch (err) {
        console.warn('Failed to fetch institutional_config from Firestore:', err);
      }
      return this.config;
    }

    return this.config;
  }

  async updateConfig(
    updates: Partial<InstitutionalConfigRecord>,
    actor: { id: string; email: string },
    token?: string
  ): Promise<InstitutionalConfigRecord> {
    const current = await this.getConfig(token);
    const next: InstitutionalConfigRecord = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase.from('institutional_config').upsert({
        id: 'default',
        institution_name: next.institutionName,
        operational_hours: next.operationalHours,
        min_booking_minutes: next.minBookingMinutes,
        max_booking_minutes: next.maxBookingMinutes,
        max_advance_days: next.maxAdvanceDays,
        pending_blocks_availability: next.pendingBlocksAvailability,
        default_requires_approval: next.defaultRequiresApproval,
        holidays: next.holidays,
        updated_at: next.updatedAt
      });

      if (updates.buildings) {
        await this.supabase.from('buildings').delete().neq('id', '');
        if (updates.buildings.length > 0) {
          await this.supabase.from('buildings').upsert(
            updates.buildings.map((b) => ({
              id: b.id,
              name: b.name,
              code: b.code,
              floors: b.floors,
              address: b.address || '',
              is_active: b.isActive !== false
            }))
          );
        }
      }
      if (updates.departments) {
        await this.supabase.from('departments').delete().neq('id', '');
        if (updates.departments.length > 0) {
          await this.supabase.from('departments').upsert(
            updates.departments.map((d) => ({
              id: d.id,
              name: d.name,
              code: d.code,
              building_id: d.buildingId || null,
              building_name: d.buildingName || null,
              is_active: d.isActive !== false
            }))
          );
        }
      }
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('settings', 'institutional_config', next, token);
    } else {
      this.config = next;
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'CONFIG_UPDATE',
        entityType: 'institutional_config',
        entityId: 'default',
        details: 'Updated institutional policies, hours, buildings, departments, or holidays.'
      },
      token
    );

    return next;
  }

  // =========================
  // Users & Authoritative Roles
  // =========================
  private isConfiguredAdminEmail(email?: string): boolean {
    if (!email) return false;
    const raw = process.env.ADMIN_EMAILS || '';
    const list = raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return list.includes(email.toLowerCase());
  }

  async getUserById(id: string, token?: string): Promise<UserRecord | null> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data } = await this.supabase.from('users').select('*').eq('id', id).maybeSingle();
      if (!data) return null;
      return {
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        role: data.role as UserRole,
        department: data.department,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at
      };
    }

    if (this.storageMode === 'firestore') {
      try {
        const docSnap = await firestoreRest.getDocument('users', id, token);
        if (!docSnap) return null;
        return {
          id: docSnap.id,
          email: (docSnap.data.email || '').toLowerCase(),
          fullName: docSnap.data.fullName || docSnap.data.name || 'Campus Member',
          role: (docSnap.data.role || 'student') as UserRole,
          department: docSnap.data.department,
          avatarUrl: docSnap.data.profilePhoto || docSnap.data.avatarUrl,
          createdAt: docSnap.data.createdAt || new Date().toISOString()
        };
      } catch {
        return null;
      }
    }

    return this.users.find((u) => u.id === id) || null;
  }

  async resolveAuthoritativeRole(uid: string, email: string, token?: string): Promise<UserRecord> {
    const existing = await this.getUserById(uid, token);
    if (existing) {
      if (this.isConfiguredAdminEmail(email) && existing.role !== 'admin') {
        return { ...existing, role: 'admin' };
      }
      return existing;
    }

    const assignedRole: UserRole = this.isConfiguredAdminEmail(email) ? 'admin' : 'student';
    return {
      id: uid,
      email: email.toLowerCase(),
      fullName: email.split('@')[0] || 'Campus Member',
      role: assignedRole,
      createdAt: new Date().toISOString()
    };
  }

  async syncUserProfile(
    params: { id: string; email: string; fullName: string; requestedRole?: 'student' | 'faculty'; department?: string },
    token?: string
  ): Promise<UserRecord> {
    const existing = await this.getUserById(params.id, token);
    const safeRole: UserRole = this.isConfiguredAdminEmail(params.email)
      ? 'admin'
      : existing?.role || (params.requestedRole === 'faculty' ? 'faculty' : 'student');

    const record: UserRecord = {
      id: params.id,
      email: params.email.toLowerCase(),
      fullName: params.fullName || existing?.fullName || 'Campus Member',
      role: safeRole,
      department: params.department ?? existing?.department,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase.from('users').upsert({
        id: record.id,
        email: record.email,
        full_name: record.fullName,
        role: record.role,
        department: record.department || null,
        updated_at: record.updatedAt
      });
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument(
        'users',
        record.id,
        {
          uid: record.id,
          email: record.email,
          fullName: record.fullName,
          role: record.role,
          department: record.department || '',
          lastLogin: new Date().toISOString(),
          createdAt: record.createdAt
        },
        token
      );
    } else {
      const idx = this.users.findIndex((u) => u.id === record.id);
      if (idx >= 0) this.users[idx] = record;
      else this.users.push(record);
    }

    return record;
  }

  async listUsers(token?: string): Promise<UserRecord[]> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data } = await this.supabase.from('users').select('*').order('full_name');
      return (data || []).map((u: any) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name,
        role: u.role as UserRole,
        department: u.department,
        avatarUrl: u.avatar_url,
        createdAt: u.created_at
      }));
    }

    if (this.storageMode === 'firestore') {
      const docs = await firestoreRest.listCollection('users', token);
      return docs.map((d) => ({
        id: d.id,
        email: (d.data.email || '').toLowerCase(),
        fullName: d.data.fullName || d.data.name || 'User',
        role: (d.data.role || 'student') as UserRole,
        department: d.data.department,
        avatarUrl: d.data.profilePhoto || d.data.avatarUrl,
        createdAt: d.data.createdAt || new Date().toISOString()
      }));
    }

    return [...this.users];
  }

  async updateUserRole(
    userId: string,
    role: UserRole,
    actor: { id: string; email: string },
    token?: string
  ): Promise<UserRecord | null> {
    const target = await this.getUserById(userId, token);
    if (!target) return null;

    const updated: UserRecord = { ...target, role, updatedAt: new Date().toISOString() };
    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase.from('users').update({ role, updated_at: updated.updatedAt }).eq('id', userId);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('users', userId, { ...target, role, updatedAt: updated.updatedAt }, token);
    } else {
      const idx = this.users.findIndex((u) => u.id === userId);
      if (idx >= 0) this.users[idx] = updated;
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'USER_ROLE_UPDATE',
        entityType: 'user',
        entityId: userId,
        details: `Updated role for ${target.email} to ${role}`
      },
      token
    );

    return updated;
  }

  // =========================
  // Rooms CRUD & Filtering
  // =========================
  private async fetchAllRoomsRaw(token?: string): Promise<RoomRecord[]> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data, error } = await this.supabase.from('rooms').select('*').order('name');
      if (error) throw new Error(`Failed to fetch rooms from Supabase: ${error.message}`);
      return (data || []).map((r: any) => normalizeRoomDoc(r.id, r));
    }

    if (this.storageMode === 'firestore') {
      try {
        const docs = await firestoreRest.listCollection('rooms', token);
        if (docs.length === 0 && process.env.SEED_SAMPLE_DATA !== 'false') {
          if (token) {
            for (const room of SEED_ROOMS) {
              try {
                await firestoreRest.setDocument('rooms', room.id, room, token);
              } catch {
                break;
              }
            }
          }
          return SEED_ROOMS.map((r) => ({ ...r }));
        }
        return docs.map((d) => normalizeRoomDoc(d.id, d.data));
      } catch (err: any) {
        if (String(err?.message || '').includes('403') || String(err?.message || '').includes('PERMISSION_DENIED')) {
          return SEED_ROOMS.map((r) => ({ ...r }));
        }
        throw err;
      }
    }

    return [...this.rooms];
  }

  async getRooms(
    filters?: {
      capacity?: number;
      building?: string;
      department?: string;
      floor?: number;
      roomType?: string;
      amenity?: string;
      equipment?: string[];
      operationalStatus?: string;
      isActive?: boolean;
      search?: string;
    },
    token?: string
  ): Promise<RoomRecord[]> {
    let result = await this.fetchAllRoomsRaw(token);

    if (filters) {
      if (filters.capacity !== undefined && filters.capacity > 0) {
        result = result.filter((r) => r.capacity >= filters.capacity!);
      }
      if (filters.building && filters.building !== 'all') {
        result = result.filter((r) => r.building.toLowerCase().includes(filters.building!.toLowerCase()));
      }
      if (filters.department && filters.department !== 'all') {
        result = result.filter((r) => (r.department || '').toLowerCase().includes(filters.department!.toLowerCase()));
      }
      if (filters.floor !== undefined && !isNaN(filters.floor)) {
        result = result.filter((r) => r.floor === filters.floor);
      }
      if (filters.roomType && filters.roomType !== 'all') {
        result = result.filter((r) => r.roomType.toLowerCase() === filters.roomType!.toLowerCase());
      }
      if (filters.amenity) {
        result = result.filter((r) =>
          r.amenities.some((a) => a.toLowerCase().includes(filters.amenity!.toLowerCase()))
        );
      }
      if (filters.equipment && filters.equipment.length > 0) {
        result = result.filter((r) =>
          filters.equipment!.every((reqEq) =>
            r.equipment.some((roomEq) => roomEq.toLowerCase().includes(reqEq.toLowerCase()))
          )
        );
      }
      if (filters.operationalStatus && filters.operationalStatus !== 'all') {
        result = result.filter((r) => r.operationalStatus === filters.operationalStatus);
      }
      if (filters.isActive !== undefined) {
        result = result.filter((r) => r.isActive === filters.isActive);
      }
      if (filters.search && filters.search.trim() !== '') {
        const q = filters.search.trim().toLowerCase();
        result = result.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.roomNumber.toLowerCase().includes(q) ||
            r.building.toLowerCase().includes(q) ||
            (r.department || '').toLowerCase().includes(q) ||
            r.amenities.some((a) => a.toLowerCase().includes(q))
        );
      }
    }

    return result;
  }

  async getRoomById(id: string, token?: string): Promise<RoomRecord | null> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data } = await this.supabase.from('rooms').select('*').eq('id', id).maybeSingle();
      return data ? normalizeRoomDoc(data.id, data) : null;
    }

    if (this.storageMode === 'firestore') {
      try {
        const docSnap = await firestoreRest.getDocument('rooms', id, token);
        if (docSnap) return normalizeRoomDoc(docSnap.id, docSnap.data);
      } catch (err: any) {
        if (!String(err?.message || '').includes('403')) throw err;
      }
      const fallback = SEED_ROOMS.find((r) => r.id === id);
      return fallback ? { ...fallback } : null;
    }

    return this.rooms.find((r) => r.id === id) || null;
  }

  async createRoom(
    payload: Partial<RoomRecord> & { name: string; roomNumber: string; building: string; capacity: number },
    actor: { id: string; email: string },
    token?: string
  ): Promise<RoomRecord> {
    const id = payload.id || `room-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const equipment = payload.equipment || payload.amenities || [];
    const opStatus = payload.operationalStatus || 'available';
    const room: RoomRecord = {
      id,
      name: payload.name,
      roomNumber: payload.roomNumber,
      building: payload.building,
      buildingId: payload.buildingId,
      department: payload.department || 'Central Academic Affairs',
      departmentId: payload.departmentId,
      floor: payload.floor ?? 1,
      roomType: payload.roomType || 'Seminar Room',
      capacity: Number(payload.capacity),
      amenities: equipment,
      equipment,
      seatingArrangement: payload.seatingArrangement || 'Standard Flexible',
      accessibilityInfo: payload.accessibilityInfo || 'Step-free access',
      description: payload.description || 'Campus scheduling space.',
      operationalStatus: opStatus,
      maintenanceStatus: opStatus === 'available' ? 'operational' : opStatus === 'maintenance' ? 'maintenance' : 'closed',
      isActive: opStatus !== 'decommissioned',
      requiresApproval: payload.requiresApproval ?? true,
      bufferMinutes: Number(payload.bufferMinutes ?? 0),
      availabilitySchedule: payload.availabilitySchedule || {
        openDays: [0, 1, 2, 3, 4, 5, 6],
        startHour: '00:00',
        endHour: '23:59'
      },
      imageUrl: payload.imageUrl || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
      isSampleData: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      const { error } = await this.supabase.from('rooms').insert({
        id: room.id,
        name: room.name,
        building: room.building,
        building_id: room.buildingId || null,
        department: room.department,
        department_id: room.departmentId || null,
        floor: room.floor,
        room_number: room.roomNumber,
        capacity: room.capacity,
        description: room.description,
        amenities: room.equipment,
        room_type: room.roomType,
        seating_arrangement: room.seatingArrangement,
        accessibility_info: room.accessibilityInfo,
        image_url: room.imageUrl,
        is_active: room.isActive,
        maintenance_status: room.maintenanceStatus,
        operational_status: room.operationalStatus,
        requires_approval: room.requiresApproval,
        buffer_minutes: room.bufferMinutes,
        availability_schedule: room.availabilitySchedule,
        is_sample_data: false
      });
      if (error) throw new Error(`Failed to create room in Supabase: ${error.message}`);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('rooms', room.id, room, token);
    } else {
      this.rooms.push(room);
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'ROOM_CREATE',
        entityType: 'room',
        entityId: room.id,
        details: `Created room "${room.name}" (${room.roomNumber}, ${room.building}, cap ${room.capacity})`
      },
      token
    );

    return room;
  }

  async updateRoom(
    id: string,
    updates: Partial<RoomRecord>,
    actor: { id: string; email: string },
    token?: string
  ): Promise<RoomRecord | null> {
    const existing = await this.getRoomById(id, token);
    if (!existing) return null;

    const equipment = updates.equipment || updates.amenities || existing.equipment;
    const opStatus = updates.operationalStatus || existing.operationalStatus;
    const isActive = updates.isActive !== undefined ? updates.isActive : opStatus !== 'decommissioned';

    const updated: RoomRecord = {
      ...existing,
      ...updates,
      equipment,
      amenities: equipment,
      operationalStatus: opStatus,
      maintenanceStatus: opStatus === 'available' ? 'operational' : opStatus === 'maintenance' ? 'maintenance' : 'closed',
      isActive,
      updatedAt: new Date().toISOString()
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      const { error } = await this.supabase
        .from('rooms')
        .update({
          name: updated.name,
          building: updated.building,
          department: updated.department,
          floor: updated.floor,
          room_number: updated.roomNumber,
          capacity: updated.capacity,
          description: updated.description,
          amenities: updated.equipment,
          room_type: updated.roomType,
          seating_arrangement: updated.seatingArrangement,
          accessibility_info: updated.accessibilityInfo,
          image_url: updated.imageUrl,
          is_active: updated.isActive,
          maintenance_status: updated.maintenanceStatus,
          operational_status: updated.operationalStatus,
          requires_approval: updated.requiresApproval,
          buffer_minutes: updated.bufferMinutes,
          availability_schedule: updated.availabilitySchedule,
          updated_at: updated.updatedAt
        })
        .eq('id', id);
      if (error) throw new Error(`Failed to update room in Supabase: ${error.message}`);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('rooms', id, updated, token);
    } else {
      const idx = this.rooms.findIndex((r) => r.id === id);
      if (idx >= 0) this.rooms[idx] = updated;
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'ROOM_UPDATE',
        entityType: 'room',
        entityId: id,
        details: `Updated room "${updated.name}" (status: ${updated.operationalStatus})`
      },
      token
    );

    return updated;
  }

  async updateRoomStatus(
    id: string,
    updates: {
      isActive?: boolean;
      operationalStatus?: RoomRecord['operationalStatus'];
      maintenanceStatus?: 'operational' | 'maintenance' | 'closed';
    },
    actor: { id: string; email: string } = { id: 'system', email: 'admin@iitbhu.ac.in' },
    token?: string
  ): Promise<RoomRecord | null> {
    let opStatus = updates.operationalStatus;
    if (!opStatus && updates.maintenanceStatus) {
      opStatus =
        updates.maintenanceStatus === 'operational'
          ? 'available'
          : updates.maintenanceStatus === 'maintenance'
          ? 'maintenance'
          : 'unavailable';
    }
    return this.updateRoom(
      id,
      {
        isActive: updates.isActive,
        operationalStatus: opStatus
      },
      actor,
      token
    );
  }

  async deleteRoom(id: string, actor: { id: string; email: string }, token?: string): Promise<boolean> {
    const existing = await this.getRoomById(id, token);
    if (!existing) return false;

    const roomBookings = await this.getBookingsForRoom(id, false, token);
    if (roomBookings.length > 0) {
      // Safe deactivation preserves historical booking records
      await this.updateRoom(
        id,
        { isActive: false, operationalStatus: 'decommissioned' },
        actor,
        token
      );
    } else if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase.from('rooms').delete().eq('id', id);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.deleteDocument('rooms', id, token);
    } else {
      this.rooms = this.rooms.filter((r) => r.id !== id);
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: roomBookings.length > 0 ? 'ROOM_DEACTIVATE' : 'ROOM_DELETE',
        entityType: 'room',
        entityId: id,
        details: `${roomBookings.length > 0 ? 'Deactivated' : 'Deleted'} room "${existing.name}"`
      },
      token
    );
    return true;
  }

  // =========================
  // Maintenance Windows
  // =========================
  async listMaintenanceBlocks(roomId?: string, token?: string): Promise<MaintenanceBlockRecord[]> {
    let list: MaintenanceBlockRecord[] = [];
    if (this.storageMode === 'supabase' && this.supabase) {
      let query = this.supabase.from('room_maintenance').select('*').order('start_time');
      if (roomId) query = query.eq('room_id', roomId);
      const { data } = await query;
      list = (data || []).map((m: any) => ({
        id: m.id,
        roomId: m.room_id,
        startTime: m.start_time,
        endTime: m.end_time,
        reason: m.reason,
        createdBy: m.created_by || 'admin',
        createdAt: m.created_at
      }));
    } else if (this.storageMode === 'firestore') {
      try {
        const docs = await firestoreRest.listCollection('room_maintenance', token);
        list = docs.map((d) => ({
          id: d.id,
          roomId: d.data.roomId,
          startTime: d.data.startTime,
          endTime: d.data.endTime,
          reason: d.data.reason,
          createdBy: d.data.createdBy || 'admin',
          createdAt: d.data.createdAt || new Date().toISOString()
        }));
        if (roomId) list = list.filter((m) => m.roomId === roomId);
      } catch (err: any) {
        if (String(err?.message || '').includes('403') || String(err?.message || '').includes('PERMISSION_DENIED')) {
          list = [];
        } else {
          throw err;
        }
      }
    } else {
      list = roomId
        ? this.maintenanceBlocks.filter((m) => m.roomId === roomId)
        : [...this.maintenanceBlocks];
    }

    return list.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  async createMaintenanceBlock(
    params: { roomId: string; startTime: string; endTime: string; reason: string },
    actor: { id: string; email: string },
    token?: string
  ): Promise<MaintenanceBlockRecord> {
    const block: MaintenanceBlockRecord = {
      id: `mnt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      roomId: params.roomId,
      startTime: params.startTime,
      endTime: params.endTime,
      reason: params.reason,
      createdBy: actor.email || actor.id,
      createdAt: new Date().toISOString()
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      const { error } = await this.supabase.from('room_maintenance').insert({
        id: block.id,
        room_id: block.roomId,
        start_time: block.startTime,
        end_time: block.endTime,
        reason: block.reason
      });
      if (error) throw new Error(`Failed to create maintenance block: ${error.message}`);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('room_maintenance', block.id, block, token);
    } else {
      this.maintenanceBlocks.push(block);
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'MAINTENANCE_CREATE',
        entityType: 'room_maintenance',
        entityId: block.id,
        details: `Scheduled maintenance for room ${block.roomId}: ${block.reason}`
      },
      token
    );

    return block;
  }

  async deleteMaintenanceBlock(
    id: string,
    actor: { id: string; email: string },
    token?: string
  ): Promise<boolean> {
    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase.from('room_maintenance').delete().eq('id', id);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.deleteDocument('room_maintenance', id, token);
    } else {
      this.maintenanceBlocks = this.maintenanceBlocks.filter((m) => m.id !== id);
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'MAINTENANCE_DELETE',
        entityType: 'room_maintenance',
        entityId: id,
        details: `Removed maintenance block ${id}`
      },
      token
    );
    return true;
  }

  // =========================
  // Bookings & Atomic Concurrency Engine
  // =========================
  async getAllBookings(token?: string): Promise<BookingRecord[]> {
    let list: BookingRecord[] = [];
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data, error } = await this.supabase
        .from('bookings')
        .select('*')
        .order('start_time', { ascending: true });
      if (error) throw new Error(`Failed to fetch bookings from Supabase: ${error.message}`);
      list = (data || []).map((b: any) => normalizeBookingDoc(b.id, b));
    } else if (this.storageMode === 'firestore') {
      try {
        const docs = await firestoreRest.listCollection('bookings', token);
        list = docs.map((d) => normalizeBookingDoc(d.id, d.data));
      } catch (err: any) {
        if (String(err?.message || '').includes('403') || String(err?.message || '').includes('PERMISSION_DENIED')) {
          list = [];
        } else {
          throw err;
        }
      }
    } else {
      list = this.bookings.map((b) => normalizeBookingDoc(b.id, b));
    }

    return list.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  async getBookingsForRoom(roomId: string, blockingOnly: boolean = true, token?: string): Promise<BookingRecord[]> {
    const all = await this.getAllBookings(token);
    const config = await this.getConfig(token);
    return all.filter((b) => {
      if (b.roomId !== roomId) return false;
      if (!blockingOnly) return true;
      return b.status === 'Approved' || (config.pendingBlocksAvailability && b.status === 'Pending');
    });
  }

  async getAllActiveBookings(token?: string): Promise<BookingRecord[]> {
    const all = await this.getAllBookings(token);
    const config = await this.getConfig(token);
    return all.filter(
      (b) => b.status === 'Approved' || (config.pendingBlocksAvailability && b.status === 'Pending')
    );
  }

  async getBookingsByUser(userId: string, userEmail?: string, token?: string): Promise<BookingRecord[]> {
    const all = await this.getAllBookings(token);
    const emailLower = userEmail?.toLowerCase();
    return all.filter(
      (b) =>
        b.userId === userId ||
        (emailLower && b.creatorEmail.toLowerCase() === emailLower)
    );
  }

  async getBookingById(id: string, token?: string): Promise<BookingRecord | null> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data } = await this.supabase.from('bookings').select('*').eq('id', id).maybeSingle();
      return data ? normalizeBookingDoc(data.id, data) : null;
    }

    if (this.storageMode === 'firestore') {
      const docSnap = await firestoreRest.getDocument('bookings', id, token);
      return docSnap ? normalizeBookingDoc(docSnap.id, docSnap.data) : null;
    }

    const found = this.bookings.find((b) => b.id === id);
    return found ? normalizeBookingDoc(found.id, found) : null;
  }

  private getCampusTimeParts(isoStr: string): { date: string; dayOfWeek: number; hhmm: string } {
    const tz = process.env.CAMPUS_TIMEZONE || 'Asia/Kolkata';
    const d = new Date(isoStr);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false
    }).formatToParts(d);

    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hh = map.hour === '24' ? '00' : map.hour;
    return {
      date: `${map.year}-${map.month}-${map.day}`,
      dayOfWeek: dayMap[map.weekday] ?? d.getUTCDay(),
      hhmm: `${hh}:${map.minute}`
    };
  }

  /**
   * Authoritative booking creation with full validation, policy enforcement,
   * maintenance blocking, and atomic double-booking prevention.
   */
  async createBookingAtomic(
    params: {
      roomId: string;
      userId: string;
      title: string;
      purpose?: string;
      bookingType?: BookingRecord['bookingType'];
      startTime: string;
      endTime: string;
      creatorName: string;
      creatorEmail: string;
      attendeeCount?: number;
      isAdmin?: boolean;
    },
    token?: string
  ): Promise<{ success: true; booking: BookingRecord } | { success: false; conflict: StructuredConflict }> {
    const releaseLock = await this.mutex.acquire(params.roomId);

    try {
      const [room, config, allRooms, existingBookings, maintenanceBlocks] = await Promise.all([
        this.getRoomById(params.roomId, token),
        this.getConfig(token),
        this.getRooms(undefined, token),
        this.getAllBookings(token),
        this.listMaintenanceBlocks(undefined, token)
      ]);

      if (!room || !room.isActive || room.operationalStatus !== 'available') {
        throw new Error('Room is currently inactive, unavailable, or under maintenance.');
      }

      const attendees = params.attendeeCount ?? 1;
      if (attendees > room.capacity) {
        throw new Error(
          `Attendee count (${attendees}) exceeds room '${room.name}' maximum capacity (${room.capacity}).`
        );
      }

      const reqStart = new Date(params.startTime).getTime();
      const reqEnd = new Date(params.endTime).getTime();
      if (isNaN(reqStart) || isNaN(reqEnd) || reqStart >= reqEnd) {
        throw new Error('Start time must be earlier than end time.');
      }

      const durationMinutes = (reqEnd - reqStart) / (60 * 1000);
      if (durationMinutes < config.minBookingMinutes) {
        throw new Error(`Minimum booking duration is ${config.minBookingMinutes} minutes.`);
      }
      if (durationMinutes > config.maxBookingMinutes) {
        throw new Error(`Maximum single booking duration is ${config.maxBookingMinutes} minutes.`);
      }

      // Advance booking window check
      const maxAdvanceMs = config.maxAdvanceDays * 24 * 60 * 60 * 1000;
      if (!params.isAdmin && reqStart - Date.now() > maxAdvanceMs) {
        throw new Error(`Bookings cannot be made more than ${config.maxAdvanceDays} days in advance.`);
      }

      // Campus holiday blackout check
      const startParts = this.getCampusTimeParts(params.startTime);
      const endParts = this.getCampusTimeParts(params.endTime);
      const holiday = config.holidays.find((h) => h.date === startParts.date);
      if (holiday && !params.isAdmin) {
        throw new Error(`Campus booking blocked: ${holiday.date} is configured as a holiday (${holiday.name}).`);
      }

      // Room open day / schedule check
      if (
        room.availabilitySchedule &&
        !room.availabilitySchedule.openDays.includes(startParts.dayOfWeek) &&
        !params.isAdmin
      ) {
        throw new Error(`Room '${room.name}' is not open for bookings on this day of the week.`);
      }
      if (
        room.availabilitySchedule &&
        startParts.date === endParts.date &&
        !params.isAdmin &&
        (startParts.hhmm < room.availabilitySchedule.startHour ||
          endParts.hhmm > room.availabilitySchedule.endHour)
      ) {
        throw new Error(
          `Room '${room.name}' is only available between ${room.availabilitySchedule.startHour} and ${room.availabilitySchedule.endHour}.`
        );
      }

      // Conflict check against blocking bookings + buffer time + maintenance windows
      const conflict = findBookingConflicts(
        params.roomId,
        params.startTime,
        params.endTime,
        existingBookings,
        allRooms,
        undefined,
        {
          pendingBlocksAvailability: config.pendingBlocksAvailability,
          maintenanceBlocks,
          attendeeCount: attendees
        }
      );

      if (conflict) {
        const structured: StructuredConflict = {
          code: (conflict.code as any) || 'BOOKING_CONFLICT',
          message:
            conflict.message ||
            `The room '${room.name}' is unavailable during the requested time slot.`,
          conflictingBooking: {
            id: 'conflict',
            title: conflict.overlappingBooking.summary,
            startTime: conflict.overlappingBooking.startTime,
            endTime: conflict.overlappingBooking.endTime,
            creatorName: conflict.overlappingBooking.creatorName
          },
          sisterRooms: conflict.sisterRooms.map((sr) => {
            const full = allRooms.find((r) => r.id === sr.id);
            return {
              id: sr.id,
              name: sr.name,
              capacity: sr.capacity,
              building: full?.building || sr.building || 'Campus',
              amenities: full?.amenities || []
            };
          }),
          nextAvailableSlot: {
            startTime: conflict.advisorVacancyTime,
            endTime: new Date(
              new Date(conflict.advisorVacancyTime).getTime() + (reqEnd - reqStart)
            ).toISOString()
          }
        };
        return { success: false, conflict: structured };
      }

      // Server-authoritative status decision:
      // Admin bookings OR rooms where requiresApproval === false are immediately Approved.
      // Non-admin bookings for approval-required rooms enter Pending for admin review.
      const assignedStatus: BookingRecord['status'] =
        params.isAdmin || !room.requiresApproval ? 'Approved' : 'Pending';

      const newBooking: BookingRecord = {
        // Unguessable: the .ics export endpoint is public and keyed by booking id.
        id: `bk-${randomUUID()}`,
        roomId: params.roomId,
        userId: params.userId,
        title: params.title,
        purpose: params.purpose || 'Academic Session',
        bookingType: params.bookingType || 'Academic',
        startTime: params.startTime,
        endTime: params.endTime,
        date: startParts.date,
        status: assignedStatus,
        creatorName: params.creatorName,
        creatorEmail: params.creatorEmail.toLowerCase(),
        attendeeCount: attendees,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (this.storageMode === 'supabase' && this.supabase) {
        const { error } = await this.supabase.from('bookings').insert({
          id: newBooking.id,
          room_id: newBooking.roomId,
          user_id: newBooking.userId,
          title: newBooking.title,
          purpose: newBooking.purpose,
          booking_type: newBooking.bookingType,
          start_time: newBooking.startTime,
          end_time: newBooking.endTime,
          status: newBooking.status,
          creator_name: newBooking.creatorName,
          creator_email: newBooking.creatorEmail,
          attendee_count: newBooking.attendeeCount
        });

        if (error) {
          if (error.code === '23P01' || error.message.includes('no_overlapping_active_bookings')) {
            // DB-level GiST exclusion race condition caught! Recompute conflict payload.
            const latestBookings = await this.getAllBookings(token);
            const raceConflict = findBookingConflicts(
              params.roomId,
              params.startTime,
              params.endTime,
              latestBookings,
              allRooms
            );
            return {
              success: false,
              conflict: {
                code: 'BOOKING_CONFLICT',
                message: `Concurrent booking conflict caught by database constraint for '${room.name}'.`,
                conflictingBooking: {
                  id: 'db-lock',
                  title: raceConflict?.overlappingBooking.summary || 'Concurrent Reservation',
                  startTime: raceConflict?.overlappingBooking.startTime || params.startTime,
                  endTime: raceConflict?.overlappingBooking.endTime || params.endTime,
                  creatorName: raceConflict?.overlappingBooking.creatorName || 'Campus Member'
                },
                sisterRooms: (raceConflict?.sisterRooms || []).map((sr) => ({
                  id: sr.id,
                  name: sr.name,
                  capacity: sr.capacity,
                  building: sr.building || 'Campus',
                  amenities: []
                }))
              }
            };
          }
          throw new Error(`Failed to persist booking: ${error.message}`);
        }
      } else if (this.storageMode === 'firestore') {
        await this.commitFirestoreBookingWithOCC(newBooking, room, config.pendingBlocksAvailability, token);
      } else {
        this.bookings.push(newBooking);
      }

      await this.appendAuditLog(
        {
          actorId: params.userId,
          actorEmail: params.creatorEmail,
          action: assignedStatus === 'Approved' ? 'BOOKING_CONFIRMED' : 'BOOKING_REQUESTED',
          entityType: 'booking',
          entityId: newBooking.id,
          details: `${assignedStatus}: "${newBooking.title}" in ${room.name} (${newBooking.startTime} - ${newBooking.endTime})`
        },
        token
      );

      return { success: true, booking: newBooking };
    } finally {
      releaseLock();
    }
  }

  private async commitFirestoreBookingWithOCC(
    booking: BookingRecord,
    room: RoomRecord,
    pendingBlocksAvailability: boolean,
    token?: string
  ): Promise<void> {
    const scheduleDocId = `${booking.roomId}_${booking.date}`;
    const maxAttempts = 2;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const scheduleDoc = await firestoreRest.getDocument('room_schedules', scheduleDocId, token);
      const existingIntervals: any[] = scheduleDoc?.data?.intervals || [];

      // Re-verify against latest schedule intervals inside OCC window
      const hasRaceConflict = existingIntervals.some((inv) => {
        if (inv.bookingId === booking.id) return false;
        const st = String(inv.status || '').toLowerCase();
        const blocks = st === 'approved' || st === 'confirmed' || (pendingBlocksAvailability && st === 'pending');
        if (!blocks) return false;
        return checkIntervalOverlap(booking.startTime, booking.endTime, inv.startTime, inv.endTime, room.bufferMinutes);
      });

      if (hasRaceConflict) {
        const err: any = new Error('Concurrent booking conflict detected on schedule lock.');
        err.status = 409;
        throw err;
      }

      const nextIntervals = [
        ...existingIntervals.filter((i) => i.bookingId !== booking.id),
        {
          bookingId: booking.id,
          startTime: booking.startTime,
          endTime: booking.endTime,
          status: booking.status,
          summary: booking.title,
          creatorName: booking.creatorName
        }
      ];

      try {
        await firestoreRest.commitDocuments(
          [
            {
              collection: 'room_schedules',
              docId: scheduleDocId,
              data: {
                roomId: booking.roomId,
                date: booking.date,
                intervals: nextIntervals,
                updatedAt: new Date().toISOString()
              },
              precondition: scheduleDoc?.updateTime
                ? { updateTime: scheduleDoc.updateTime }
                : { exists: false }
            },
            {
              collection: 'bookings',
              docId: booking.id,
              data: {
                ...booking,
                roomName: room.name,
                summary: booking.title
              }
            }
          ],
          token
        );
        return;
      } catch (err: any) {
        if (err.status === 409 && attempt + 1 < maxAttempts) {
          continue; // Retry OCC conflict once
        }
        throw err;
      }
    }
  }

  /**
   * Admin approves a pending booking after re-validating room status,
   * maintenance blocks, and active booking overlaps atomically.
   */
  async approveBookingAtomic(
    bookingId: string,
    actor: { id: string; email: string },
    token?: string
  ): Promise<{ success: true; booking: BookingRecord } | { success: false; conflict: StructuredConflict }> {
    const existing = await this.getBookingById(bookingId, token);
    if (!existing) {
      throw new Error('BOOKING_NOT_FOUND');
    }

    if (existing.status !== 'Pending') {
      throw new Error(`INVALID_STATE: Booking is currently '${existing.status}' and cannot be approved.`);
    }

    const releaseLock = await this.mutex.acquire(existing.roomId);
    try {
      const [room, allRooms, allBookings, maintenanceBlocks] = await Promise.all([
        this.getRoomById(existing.roomId, token),
        this.getRooms(undefined, token),
        this.getAllBookings(token),
        this.listMaintenanceBlocks(undefined, token)
      ]);

      if (!room || !room.isActive || room.operationalStatus !== 'available') {
        throw new Error(`Room '${room?.name || existing.roomId}' is no longer operational for bookings.`);
      }

      // Must check against APPROVED bookings + maintenance blocks (ignoring self)
      const conflict = findBookingConflicts(
        existing.roomId,
        existing.startTime,
        existing.endTime,
        allBookings,
        allRooms,
        existing.id,
        {
          pendingBlocksAvailability: false,
          maintenanceBlocks,
          attendeeCount: existing.attendeeCount
        }
      );

      if (conflict) {
        return {
          success: false,
          conflict: {
            code: (conflict.code as any) || 'BOOKING_CONFLICT',
            message: 'Cannot approve request because the room now has an overlapping confirmed session or maintenance block.',
            conflictingBooking: {
              id: 'approval-conflict',
              title: conflict.overlappingBooking.summary,
              startTime: conflict.overlappingBooking.startTime,
              endTime: conflict.overlappingBooking.endTime,
              creatorName: conflict.overlappingBooking.creatorName
            },
            sisterRooms: conflict.sisterRooms.map((sr) => ({
              id: sr.id,
              name: sr.name,
              capacity: sr.capacity,
              building: sr.building || 'Campus',
              amenities: []
            }))
          }
        };
      }

      const nowIso = new Date().toISOString();
      const updated: BookingRecord = {
        ...existing,
        status: 'Approved',
        reviewedBy: actor.email,
        reviewedAt: nowIso,
        updatedAt: nowIso
      };

      if (this.storageMode === 'supabase' && this.supabase) {
        const { error } = await this.supabase
          .from('bookings')
          .update({
            status: 'Approved',
            reviewed_by: actor.id,
            reviewed_at: nowIso,
            updated_at: nowIso
          })
          .eq('id', bookingId);
        if (error) throw new Error(`Failed to approve booking: ${error.message}`);
      } else if (this.storageMode === 'firestore') {
        await this.commitFirestoreBookingWithOCC(updated, room, false, token);
      } else {
        const idx = this.bookings.findIndex((b) => b.id === bookingId);
        if (idx >= 0) this.bookings[idx] = updated;
      }

      await this.appendAuditLog(
        {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'BOOKING_APPROVED',
          entityType: 'booking',
          entityId: bookingId,
          details: `Approved booking "${existing.title}" for ${room.name}`
        },
        token
      );

      return { success: true, booking: updated };
    } finally {
      releaseLock();
    }
  }

  async rejectBooking(
    bookingId: string,
    reason: string,
    actor: { id: string; email: string },
    token?: string
  ): Promise<BookingRecord | null> {
    const existing = await this.getBookingById(bookingId, token);
    if (!existing) return null;

    if (existing.status !== 'Pending') {
      throw new Error(`INVALID_STATE: Only Pending bookings can be rejected (current status: ${existing.status}).`);
    }

    const nowIso = new Date().toISOString();
    const updated: BookingRecord = {
      ...existing,
      status: 'Rejected',
      rejectionReason: reason,
      reviewedBy: actor.email,
      reviewedAt: nowIso,
      updatedAt: nowIso
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase
        .from('bookings')
        .update({
          status: 'Rejected',
          rejection_reason: reason,
          reviewed_by: actor.id,
          reviewed_at: nowIso,
          updated_at: nowIso
        })
        .eq('id', bookingId);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('bookings', bookingId, updated, token);
      await this.removeFromFirestoreSchedule(existing.roomId, existing.date, bookingId, token);
    } else {
      const idx = this.bookings.findIndex((b) => b.id === bookingId);
      if (idx >= 0) this.bookings[idx] = updated;
    }

    await this.appendAuditLog(
      {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'BOOKING_REJECTED',
        entityType: 'booking',
        entityId: bookingId,
        details: `Rejected booking "${existing.title}": ${reason}`
      },
      token
    );

    return updated;
  }

  async cancelBooking(
    id: string,
    userId: string,
    isAdmin: boolean = false,
    userEmail?: string,
    token?: string
  ): Promise<BookingRecord | null> {
    const existing = await this.getBookingById(id, token);
    if (!existing) return null;

    const isOwner =
      existing.userId === userId ||
      (userEmail && existing.creatorEmail.toLowerCase() === userEmail.toLowerCase());

    if (!isOwner && !isAdmin) {
      throw new Error('UNAUTHORIZED_CANCEL');
    }

    const transition = canTransitionBookingStatus(
      existing.status,
      'Cancelled',
      isAdmin ? 'admin' : 'student'
    );
    if (!transition.allowed) {
      throw new Error(`INVALID_STATE: ${transition.reason}`);
    }

    const nowIso = new Date().toISOString();
    const updated: BookingRecord = {
      ...existing,
      status: 'Cancelled',
      cancelledAt: nowIso,
      updatedAt: nowIso
    };

    if (this.storageMode === 'supabase' && this.supabase) {
      await this.supabase
        .from('bookings')
        .update({
          status: 'Cancelled',
          cancelled_at: nowIso,
          updated_at: nowIso
        })
        .eq('id', id);
    } else if (this.storageMode === 'firestore') {
      await firestoreRest.setDocument('bookings', id, updated, token);
      await this.removeFromFirestoreSchedule(existing.roomId, existing.date, id, token);
    } else {
      const idx = this.bookings.findIndex((b) => b.id === id);
      if (idx >= 0) this.bookings[idx] = updated;
    }

    await this.appendAuditLog(
      {
        actorId: userId,
        actorEmail: userEmail || existing.creatorEmail,
        action: 'BOOKING_CANCELLED',
        entityType: 'booking',
        entityId: id,
        details: `Cancelled booking "${existing.title}"`
      },
      token
    );

    return updated;
  }

  private async removeFromFirestoreSchedule(
    roomId: string,
    date: string,
    bookingId: string,
    token?: string
  ): Promise<void> {
    if (!roomId || !date) return;
    try {
      const scheduleDocId = `${roomId}_${date}`;
      const scheduleDoc = await firestoreRest.getDocument('room_schedules', scheduleDocId, token);
      if (scheduleDoc?.data?.intervals) {
        const remaining = (scheduleDoc.data.intervals as any[]).filter((i) => i.bookingId !== bookingId);
        await firestoreRest.setDocument(
          'room_schedules',
          scheduleDocId,
          {
            ...scheduleDoc.data,
            intervals: remaining,
            updatedAt: new Date().toISOString()
          },
          token
        );
      }
    } catch {
      // non-fatal schedule cache cleanup
    }
  }

  // =========================
  // Audit Logs & Real Analytics
  // =========================
  async appendAuditLog(
    entry: Omit<AuditLogRecord, 'id' | 'createdAt'>,
    token?: string
  ): Promise<void> {
    const record: AuditLogRecord = {
      id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      ...entry,
      createdAt: new Date().toISOString()
    };

    try {
      if (this.storageMode === 'supabase' && this.supabase) {
        await this.supabase.from('audit_logs').insert({
          id: record.id,
          action: record.action,
          entity_type: record.entityType,
          metadata: {
            actorId: record.actorId,
            actorEmail: record.actorEmail,
            entityId: record.entityId,
            details: record.details
          }
        });
      } else if (this.storageMode === 'firestore' && token) {
        await firestoreRest.setDocument('audit_logs', record.id, record, token);
      } else {
        this.auditLogs.unshift(record);
        if (this.auditLogs.length > 200) this.auditLogs.pop();
      }
    } catch {
      // Do not fail primary operations if audit write has permission/offline issue
    }
  }

  async listAuditLogs(limit: number = 30, token?: string): Promise<AuditLogRecord[]> {
    if (this.storageMode === 'supabase' && this.supabase) {
      const { data } = await this.supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      return (data || []).map((row: any) => ({
        id: row.id,
        actorId: row.metadata?.actorId || row.actor_id || '',
        actorEmail: row.metadata?.actorEmail || '',
        action: row.action,
        entityType: row.entity_type,
        entityId: row.metadata?.entityId || row.entity_id,
        details: row.metadata?.details || row.action,
        createdAt: row.created_at
      }));
    }

    if (this.storageMode === 'firestore' && token) {
      try {
        const docs = await firestoreRest.listCollection('audit_logs', token, Math.min(limit, 300), limit);
        return docs
          .map((d) => ({
            id: d.id,
            actorId: d.data.actorId || '',
            actorEmail: d.data.actorEmail || '',
            action: d.data.action || 'ACTIVITY',
            entityType: d.data.entityType || 'system',
            entityId: d.data.entityId,
            details: d.data.details || '',
            createdAt: d.data.createdAt || d.data.timestamp || new Date().toISOString()
          }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, limit);
      } catch {
        return [];
      }
    }

    return this.auditLogs.slice(0, limit);
  }

  async getAnalytics(token?: string) {
    const [rooms, bookings, maintenance] = await Promise.all([
      this.getRooms(undefined, token),
      this.getAllBookings(token),
      this.listMaintenanceBlocks(undefined, token)
    ]);

    const nowMs = Date.now();
    const todayStr = this.getCampusTimeParts(new Date().toISOString()).date;

    const totalRooms = rooms.length;
    const operationalRooms = rooms.filter((r) => r.isActive && r.operationalStatus === 'available');
    const maintenanceRooms = rooms.filter((r) => r.operationalStatus === 'maintenance').length;
    const unavailableRooms = rooms.filter((r) => !r.isActive || r.operationalStatus === 'unavailable' || r.operationalStatus === 'decommissioned').length;

    const occupiedRoomIdsNow = new Set<string>();
    for (const b of bookings) {
      if (b.status === 'Approved') {
        const s = new Date(b.startTime).getTime();
        const e = new Date(b.endTime).getTime();
        if (s <= nowMs && nowMs < e) {
          occupiedRoomIdsNow.add(b.roomId);
        }
      }
    }
    for (const m of maintenance) {
      const s = new Date(m.startTime).getTime();
      const e = new Date(m.endTime).getTime();
      if (s <= nowMs && nowMs < e) {
        occupiedRoomIdsNow.add(m.roomId);
      }
    }

    const occupiedRoomsNow = occupiedRoomIdsNow.size;
    const availableRoomsNow = Math.max(0, operationalRooms.length - occupiedRoomsNow);

    const pendingBookingsCount = bookings.filter((b) => b.status === 'Pending').length;
    const approvedBookingsCount = bookings.filter((b) => b.status === 'Approved').length;
    const completedBookingsCount = bookings.filter((b) => b.status === 'Completed').length;
    const rejectedBookingsCount = bookings.filter((b) => b.status === 'Rejected').length;
    const cancelledBookingsCount = bookings.filter((b) => b.status === 'Cancelled').length;
    const todaysBookings = bookings.filter((b) => b.date === todayStr && (b.status === 'Approved' || b.status === 'Pending'));

    const activeCount = approvedBookingsCount + completedBookingsCount;
    const utilizationRate =
      operationalRooms.length > 0
        ? Math.min(Math.round((activeCount / (operationalRooms.length * 5)) * 100), 100)
        : 0;

    return {
      totalRooms,
      activeRooms: operationalRooms.length,
      availableRoomsNow,
      occupiedRoomsNow,
      maintenanceRooms,
      unavailableRooms,
      totalBookings: bookings.length,
      confirmedBookingsCount: approvedBookingsCount,
      pendingBookingsCount,
      approvedBookingsCount,
      completedBookingsCount,
      rejectedBookingsCount,
      cancelledBookingsCount,
      todaysBookingsCount: todaysBookings.length,
      utilizationRate,
      storageMode: this.storageMode
    };
  }
}

export const dbManager = new DatabaseManager();
