import { RoomRecord, BookingRecord, StructuredConflict, UserRecord } from './types';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// In-Memory Seed Rooms matching supabase/seed.sql
export const SEED_ROOMS: RoomRecord[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Seminar Hall A',
    building: 'School of Engineering & Technology',
    floor: 1,
    roomNumber: 'SH-101',
    capacity: 120,
    description: 'Tiered auditorium with dual 4K laser projectors, acoustic surround sound, and high-lumen lighting.',
    amenities: ['Projector', 'Smartboard', 'AC', 'Surround Sound', 'Microphone System', 'Wheelchair Accessible'],
    roomType: 'seminar',
    imageUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Seminar Hall B',
    building: 'School of Engineering & Technology',
    floor: 1,
    roomNumber: 'SH-102',
    capacity: 80,
    description: 'Mid-sized multimedia auditorium suitable for department guest lectures and technical defenses.',
    amenities: ['Projector', 'AC', 'Podium Mic', 'High-Speed Wi-Fi', 'Wheelchair Accessible'],
    roomType: 'seminar',
    imageUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Computer Lab 1 (Turing Computing Lab)',
    building: 'Ramanujan Computing Complex',
    floor: 2,
    roomNumber: 'LAB-201',
    capacity: 40,
    description: 'Equipped with 40 high-performance workstations, dual monitors, Linux/Windows dual boot, and instructor console.',
    amenities: ['40 Workstations', 'Gigabit LAN', 'Projector', 'AC', 'Whiteboard', 'UPS Backup'],
    roomType: 'lab',
    imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'Computer Lab 2 (AI & Data Science Lab)',
    building: 'Ramanujan Computing Complex',
    floor: 2,
    roomNumber: 'LAB-202',
    capacity: 35,
    description: 'Specialized workstation lab with NVIDIA RTX GPUs for deep learning training, CUDA development, and research simulations.',
    amenities: ['GPU Workstations', 'Projector', 'Smartboard', 'AC', 'High-Speed Wi-Fi', 'Docker Environment'],
    roomType: 'lab',
    imageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    name: 'Executive Conference Room',
    building: 'Administrative Block',
    floor: 3,
    roomNumber: 'CONF-301',
    capacity: 20,
    description: 'Boardroom layout featuring an 85-inch interactive 4K display, motorized conferencing camera, and executive seating.',
    amenities: ['85-inch 4K Display', 'Video Conferencing', 'Conference Mic', 'AC', 'Refreshment Bar'],
    roomType: 'conference',
    imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '66666666-6666-6666-6666-666666666666',
    name: 'Faculty Meeting Room',
    building: 'School of Engineering & Technology',
    floor: 2,
    roomNumber: 'FAC-205',
    capacity: 15,
    description: 'Quiet meeting suite for department curriculum meetings, faculty board reviews, and academic consultations.',
    amenities: ['Whiteboard', 'AC', 'TV Screen', 'Wi-Fi', 'Ergonomic Chairs'],
    roomType: 'discussion',
    imageUrl: 'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '77777777-7777-7777-7777-777777777777',
    name: 'Collaborative Discussion Room',
    building: 'Central Library Complex',
    floor: 1,
    roomNumber: 'DISC-104',
    capacity: 10,
    description: 'Glass-walled breakout room designed for student group projects, hackathon preparations, and peer code reviews.',
    amenities: ['Glass Whiteboard', 'Wall-mounted Monitor', 'High-Speed Wi-Fi', 'AC'],
    roomType: 'discussion',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  },
  {
    id: '88888888-8888-8888-8888-888888888888',
    name: 'Innovation & Robotics Lab',
    building: 'Mechanical & Mechatronics Block',
    floor: 1,
    roomNumber: 'ROBO-101',
    capacity: 25,
    description: 'Specialized lab space with 3D printers, electronics workbenches, soldering stations, and testing arenas.',
    amenities: ['3D Printers', 'Soldering Stations', 'Oscilloscopes', 'AC', 'High-Power Outlets'],
    roomType: 'lab',
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    isActive: true,
    maintenanceStatus: 'operational',
    createdAt: new Date().toISOString()
  }
];

export const SEED_USERS: UserRecord[] = [
  {
    id: 'usr-admin-1',
    email: 'admin@university.edu',
    fullName: 'System Administrator',
    role: 'admin',
    createdAt: new Date().toISOString()
  },
  {
    id: 'usr-faculty-1',
    email: 'faculty@university.edu',
    fullName: 'Dr. Sarah Jenkins',
    role: 'faculty',
    createdAt: new Date().toISOString()
  },
  {
    id: 'usr-student-1',
    email: 'student@university.edu',
    fullName: 'Alex Rivera',
    role: 'student',
    createdAt: new Date().toISOString()
  }
];

// Room Mutex for atomic serialization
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

class DatabaseManager {
  private rooms: RoomRecord[] = [...SEED_ROOMS];
  private bookings: BookingRecord[] = [];
  private users: UserRecord[] = [...SEED_USERS];
  private mutex = new RoomMutex();
  private supabase: SupabaseClient | null = null;

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseKey) {
      try {
        this.supabase = createClient(supabaseUrl, supabaseKey);
        console.log('✅ Supabase Client initialized.');
      } catch (err) {
        console.warn('⚠️ Could not initialize Supabase client, running in in-memory mode:', err);
      }
    }
  }

  // Room queries
  async getRooms(filters?: {
    capacity?: number;
    building?: string;
    floor?: number;
    roomType?: string;
    amenity?: string;
    isActive?: boolean;
  }): Promise<RoomRecord[]> {
    let result = [...this.rooms];

    if (filters) {
      if (filters.capacity !== undefined) {
        result = result.filter(r => r.capacity >= filters.capacity!);
      }
      if (filters.building) {
        result = result.filter(r => r.building.toLowerCase().includes(filters.building!.toLowerCase()));
      }
      if (filters.floor !== undefined) {
        result = result.filter(r => r.floor === filters.floor);
      }
      if (filters.roomType) {
        result = result.filter(r => r.roomType.toLowerCase() === filters.roomType!.toLowerCase());
      }
      if (filters.amenity) {
        result = result.filter(r => 
          r.amenities.some(a => a.toLowerCase().includes(filters.amenity!.toLowerCase()))
        );
      }
      if (filters.isActive !== undefined) {
        result = result.filter(r => r.isActive === filters.isActive);
      }
    }

    return result;
  }

  async getRoomById(id: string): Promise<RoomRecord | null> {
    return this.rooms.find(r => r.id === id) || null;
  }

  async updateRoomStatus(id: string, updates: { isActive?: boolean; maintenanceStatus?: 'operational' | 'maintenance' | 'closed' }): Promise<RoomRecord | null> {
    const room = this.rooms.find(r => r.id === id);
    if (!room) return null;
    if (updates.isActive !== undefined) room.isActive = updates.isActive;
    if (updates.maintenanceStatus !== undefined) room.maintenanceStatus = updates.maintenanceStatus;
    return room;
  }

  // Bookings with Concurrency Exclusion Lock
  async getBookingsForRoom(roomId: string, activeOnly: boolean = true): Promise<BookingRecord[]> {
    return this.bookings.filter(b => 
      b.roomId === roomId && (!activeOnly || b.status === 'confirmed')
    );
  }

  async getAllActiveBookings(): Promise<BookingRecord[]> {
    return this.bookings.filter(b => b.status === 'confirmed');
  }

  async getBookingsByUser(userId: string): Promise<BookingRecord[]> {
    return this.bookings.filter(b => b.userId === userId);
  }

  async getBookingById(id: string): Promise<BookingRecord | null> {
    return this.bookings.find(b => b.id === id) || null;
  }

  async cancelBooking(id: string, userId: string, isAdmin: boolean = false): Promise<BookingRecord | null> {
    const booking = this.bookings.find(b => b.id === id);
    if (!booking) return null;
    if (booking.userId !== userId && !isAdmin) {
      throw new Error('UNAUTHORIZED_CANCEL');
    }
    booking.status = 'cancelled';
    booking.updatedAt = new Date().toISOString();
    return booking;
  }

  /**
   * Atomic booking reservation.
   * Acquires room mutex, verifies half-open interval overlap [start, end),
   * commits if available or provides sister rooms if conflicted.
   */
  async createBookingAtomic(params: {
    roomId: string;
    userId: string;
    title: string;
    purpose?: string;
    startTime: string;
    endTime: string;
    creatorName: string;
    creatorEmail: string;
    attendeeCount?: number;
  }): Promise<{ success: true; booking: BookingRecord } | { success: false; conflict: StructuredConflict }> {
    const releaseLock = await this.mutex.acquire(params.roomId);

    try {
      const room = await this.getRoomById(params.roomId);
      if (!room || !room.isActive || room.maintenanceStatus !== 'operational') {
        throw new Error('Room is currently inactive or under maintenance.');
      }

      const reqStart = new Date(params.startTime).getTime();
      const reqEnd = new Date(params.endTime).getTime();

      // Half-open interval overlap check: startA < endB && endA > startB
      const roomBookings = this.bookings.filter(b => b.roomId === params.roomId && b.status === 'confirmed');
      const overlapping = roomBookings.find(b => {
        const bStart = new Date(b.startTime).getTime();
        const bEnd = new Date(b.endTime).getTime();
        return reqStart < bEnd && reqEnd > bStart;
      });

      if (overlapping) {
        // Find Sister Rooms that are available for the exact requested slot
        const sisterRooms = this.rooms
          .filter(r => r.id !== params.roomId && r.isActive && r.maintenanceStatus === 'operational')
          .filter(r => r.capacity >= (params.attendeeCount || 1))
          .filter(r => {
            const rBookings = this.bookings.filter(b => b.roomId === r.id && b.status === 'confirmed');
            return !rBookings.some(b => {
              const bStart = new Date(b.startTime).getTime();
              const bEnd = new Date(b.endTime).getTime();
              return reqStart < bEnd && reqEnd > bStart;
            });
          })
          .map(r => ({
            id: r.id,
            name: r.name,
            capacity: r.capacity,
            building: r.building,
            amenities: r.amenities
          }))
          .slice(0, 3);

        const conflictData: StructuredConflict = {
          code: 'BOOKING_CONFLICT',
          message: `The room '${room.name}' was reserved by another user for an overlapping time slot.`,
          conflictingBooking: {
            id: overlapping.id,
            title: overlapping.title,
            startTime: overlapping.startTime,
            endTime: overlapping.endTime,
            creatorName: overlapping.creatorName
          },
          sisterRooms,
          nextAvailableSlot: {
            startTime: overlapping.endTime,
            endTime: new Date(new Date(overlapping.endTime).getTime() + (reqEnd - reqStart)).toISOString()
          }
        };

        return { success: false, conflict: conflictData };
      }

      // No conflict: create and store new booking
      const newBooking: BookingRecord = {
        id: `bk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        roomId: params.roomId,
        userId: params.userId,
        title: params.title,
        purpose: params.purpose || 'Academic Session',
        startTime: params.startTime,
        endTime: params.endTime,
        status: 'confirmed',
        creatorName: params.creatorName,
        creatorEmail: params.creatorEmail,
        attendeeCount: params.attendeeCount || 1,
        createdAt: new Date().toISOString()
      };

      this.bookings.push(newBooking);

      return { success: true, booking: newBooking };
    } finally {
      releaseLock();
    }
  }

  // Analytics Engine
  async getAnalytics() {
    const totalRooms = this.rooms.length;
    const activeRooms = this.rooms.filter(r => r.isActive && r.maintenanceStatus === 'operational').length;
    const totalBookings = this.bookings.length;
    const confirmedBookings = this.bookings.filter(b => b.status === 'confirmed');
    
    // Utilization calculation
    const utilizationRate = activeRooms > 0 ? Math.min(Math.round((confirmedBookings.length / (activeRooms * 5)) * 100), 95) : 0;

    // Peak booking hours distribution
    const hourCounts: Record<number, number> = {};
    for (const b of confirmedBookings) {
      const hour = new Date(b.startTime).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }

    const peakHours = Object.entries(hourCounts).map(([hour, count]) => ({
      hour: `${hour.padStart(2, '0')}:00`,
      bookings: count
    }));

    return {
      totalRooms,
      activeRooms,
      totalBookings,
      confirmedBookingsCount: confirmedBookings.length,
      utilizationRate,
      peakHours
    };
  }
}

export const dbManager = new DatabaseManager();
