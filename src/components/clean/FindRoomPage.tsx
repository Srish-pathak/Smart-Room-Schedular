import React, { useState, useMemo } from 'react';
import { Calendar, Clock, Users, Building, RotateCcw, Search, AlertCircle, CheckCircle2, Layers } from 'lucide-react';
import { Room, Booking, MaintenanceBlock } from '../../types';
import { findBookingConflicts } from '../../lib/conflictSolver';

interface FindRoomPageProps {
  rooms: Room[];
  bookings: Booking[];
  maintenanceBlocks?: MaintenanceBlock[];
  pendingBlocksAvailability?: boolean;
  initialFilters?: {
    date?: string;
    startTime?: string;
    endTime?: string;
    capacity?: number;
    building?: string;
  };
  onBookRoom: (room: Room, slot?: { date: string; startTime: string; endTime: string }) => void;
  onViewRoomDetails: (room: Room) => void;
}

export const FindRoomPage: React.FC<FindRoomPageProps> = ({
  rooms,
  bookings,
  maintenanceBlocks = [],
  pendingBlocksAvailability = false,
  initialFilters,
  onBookRoom,
  onViewRoomDetails
}) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const [date, setDate] = useState(initialFilters?.date || todayStr);
  const [startTime, setStartTime] = useState(
    initialFilters?.startTime?.includes('T')
      ? initialFilters.startTime.slice(11, 16)
      : initialFilters?.startTime || '10:00'
  );
  const [endTime, setEndTime] = useState(
    initialFilters?.endTime?.includes('T')
      ? initialFilters.endTime.slice(11, 16)
      : initialFilters?.endTime || '11:00'
  );
  const [minCapacity, setMinCapacity] = useState<number>(initialFilters?.capacity || 1);
  const [selectedBuilding, setSelectedBuilding] = useState<string>(initialFilters?.building || 'all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedRoomType, setSelectedRoomType] = useState<string>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available_only'>('available_only');
  const [searchText, setSearchText] = useState('');

  const buildings = useMemo(() => {
    const bSet = new Set<string>();
    rooms.forEach((r) => {
      if (r.building) bSet.add(r.building);
    });
    return Array.from(bSet).sort();
  }, [rooms]);

  const departments = useMemo(() => {
    const dSet = new Set<string>();
    rooms.forEach((r) => {
      if (r.department) dSet.add(r.department);
    });
    return Array.from(dSet).sort();
  }, [rooms]);

  const roomTypes = useMemo(() => {
    const tSet = new Set<string>();
    rooms.forEach((r) => {
      if (r.roomType) tSet.add(r.roomType);
    });
    return Array.from(tSet).sort();
  }, [rooms]);

  const allEquipmentTags = useMemo(() => {
    const eSet = new Set<string>();
    rooms.forEach((r) => {
      (r.equipment || r.amenities || []).forEach((item) => eSet.add(item));
    });
    return Array.from(eSet).sort().slice(0, 12);
  }, [rooms]);

  const invalidWindow = startTime >= endTime;

  const evaluatedRooms = useMemo(() => {
    const reqStartIso = !invalidWindow ? new Date(`${date}T${startTime}:00+05:30`).toISOString() : '';
    const reqEndIso = !invalidWindow ? new Date(`${date}T${endTime}:00+05:30`).toISOString() : '';

    return rooms
      .filter((r) => r.isActive !== false && r.operationalStatus !== 'decommissioned')
      .map((room) => {
        const isOperational = room.operationalStatus === 'available';
        let slotAvailable = isOperational;
        let conflictLabel: string | null = !isOperational
          ? `Status: ${room.operationalStatus}`
          : null;

        if (isOperational && reqStartIso && reqEndIso) {
          const conflict = findBookingConflicts(
            room.id,
            reqStartIso,
            reqEndIso,
            bookings as any,
            rooms as any,
            undefined,
            {
              pendingBlocksAvailability,
              maintenanceBlocks,
              attendeeCount: minCapacity
            }
          );
          if (conflict) {
            slotAvailable = false;
            conflictLabel = conflict.overlappingBooking.summary;
          }
        }

        return {
          room,
          slotAvailable,
          conflictLabel
        };
      })
      .filter(({ room, slotAvailable }) => {
        if (room.capacity < minCapacity) return false;
        if (selectedBuilding !== 'all' && room.building !== selectedBuilding) return false;
        if (selectedDepartment !== 'all' && room.department !== selectedDepartment) return false;
        if (selectedRoomType !== 'all' && room.roomType !== selectedRoomType) return false;
        if (availabilityFilter === 'available_only' && !slotAvailable) return false;

        if (selectedEquipment.length > 0) {
          const roomEq = (room.equipment || room.amenities || []).map((e) => e.toLowerCase());
          const hasAll = selectedEquipment.every((req) =>
            roomEq.some((eq) => eq.includes(req.toLowerCase()))
          );
          if (!hasAll) return false;
        }

        if (searchText.trim()) {
          const q = searchText.trim().toLowerCase();
          const match =
            room.name.toLowerCase().includes(q) ||
            room.roomNumber.toLowerCase().includes(q) ||
            room.building.toLowerCase().includes(q) ||
            (room.department || '').toLowerCase().includes(q);
          if (!match) return false;
        }

        return true;
      });
  }, [
    rooms,
    bookings,
    maintenanceBlocks,
    pendingBlocksAvailability,
    date,
    startTime,
    endTime,
    invalidWindow,
    minCapacity,
    selectedBuilding,
    selectedDepartment,
    selectedRoomType,
    selectedEquipment,
    availabilityFilter,
    searchText
  ]);

  const toggleEquipment = (tag: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const handleResetFilters = () => {
    setDate(todayStr);
    setStartTime('10:00');
    setEndTime('11:00');
    setMinCapacity(1);
    setSelectedBuilding('all');
    setSelectedDepartment('all');
    setSelectedRoomType('all');
    setSelectedEquipment([]);
    setAvailabilityFilter('available_only');
    setSearchText('');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
            Campus Room Directory & Availability
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Live slot filtering across bookings, maintenance windows, room capacity, and equipment.
          </p>
        </div>
      </div>

      {/* Filters Card */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-5 shadow-xs space-y-4">
        {invalidWindow && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Start time must be earlier than end time to evaluate slot availability.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Search Name / Room #</span>
            </label>
            <input
              type="text"
              placeholder="e.g. L-101, Lab, Conference..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Date</span>
            </label>
            <input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Start Time</span>
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>End Time</span>
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Min Capacity</span>
            </label>
            <input
              type="number"
              min={1}
              max={2000}
              value={minCapacity}
              onChange={(e) => setMinCapacity(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Building</span>
            </label>
            <select
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Room Type</span>
            </label>
            <select
              value={selectedRoomType}
              onChange={(e) => setSelectedRoomType(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              <option value="all">All Types</option>
              {roomTypes.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Availability Filter</span>
            </label>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              <option value="available_only">Available for Selected Slot Only</option>
              <option value="all">Show All Rooms (with status)</option>
            </select>
          </div>
        </div>

        {/* Department & Equipment Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2EAE4] dark:border-[#1D453B]">
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="px-2.5 py-1 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[11px]"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <span className="text-[11px] font-semibold text-[#64748B] ml-1">Equipment:</span>
          {allEquipmentTags.map((tag) => {
            const active = selectedEquipment.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleEquipment(tag)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#218C65] text-white border-[#218C65]'
                    : 'bg-[#EAF7EF]/60 dark:bg-[#0C1E19] text-[#163C32] dark:text-slate-300 border-[#DCEFE5] dark:border-[#1D453B]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between text-xs text-[#64748B]">
          <span>
            Showing <strong>{evaluatedRooms.length}</strong> room{evaluatedRooms.length === 1 ? '' : 's'} for{' '}
            <strong>{date}</strong> ({startTime} – {endTime})
          </span>
          <button
            onClick={handleResetFilters}
            className="flex items-center gap-1 text-[#218C65] font-semibold hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        </div>
      </section>

      {/* Room Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {evaluatedRooms.map(({ room, slotAvailable, conflictLabel }) => {
          const equipment = (room.equipment || room.amenities || []).slice(0, 4);

          return (
            <div
              key={room.id}
              className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="h-40 w-full bg-[#EAF7EF] dark:bg-[#0C1E19] relative overflow-hidden">
                  <img
                    src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=800&q=80'}
                    alt={room.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#163C32]/90 text-white">
                      {room.roomType}
                    </span>
                    {room.isSampleData && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/90 text-[#163C32]">
                        Sample Template
                      </span>
                    )}
                  </div>
                  <div className="absolute top-3 right-3">
                    {slotAvailable ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-[#218C65] shadow-xs border border-[#DCEFE5]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#218C65]" />
                        Available
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-red-700 shadow-xs border border-red-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                        Unavailable
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#163C32]/90 text-white">
                      <Users className="w-3.5 h-3.5 text-[#48B987]" />
                      {room.capacity} seats
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF] leading-snug">{room.name}</h2>
                      <span className="text-[11px] font-mono text-[#64748B] shrink-0">{room.roomNumber}</span>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {room.building} • Floor {room.floor} {room.department ? `• ${room.department}` : ''}
                    </p>
                  </div>

                  {!slotAvailable && conflictLabel && (
                    <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[11px] text-red-700 dark:text-red-300">
                      Busy / Blocked for selected time: <strong>{conflictLabel}</strong>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {equipment.map((eq, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-medium bg-[#EAF7EF] text-[#163C32] dark:text-[#EAF7EF] dark:bg-[#163C32]/60 px-2 py-0.5 rounded-md border border-[#DCEFE5] dark:border-[#1D453B]"
                      >
                        {eq}
                      </span>
                    ))}
                  </div>

                  <p className="text-[11px] text-[#64748B] pt-1">
                    {room.requiresApproval ? 'Admin approval required' : 'Instant confirmation enabled'} • Buffer: {room.bufferMinutes ?? 0} min
                  </p>
                </div>
              </div>

              <div className="p-5 pt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center gap-3">
                <button
                  onClick={() => onViewRoomDetails(room)}
                  className="flex-1 py-2 px-3 text-xs font-semibold text-[#218C65] hover:bg-[#EAF7EF] bg-white border border-[#218C65] rounded-xl transition-colors cursor-pointer text-center"
                >
                  View Details
                </button>
                <button
                  onClick={() =>
                    onBookRoom(room, {
                      date,
                      startTime,
                      endTime
                    })
                  }
                  disabled={!slotAvailable || invalidWindow}
                  className={`flex-1 py-2 px-3 text-xs font-semibold rounded-xl transition-all text-center ${
                    slotAvailable && !invalidWindow
                      ? 'bg-[#218C65] hover:bg-[#163C32] text-white cursor-pointer'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {slotAvailable ? 'Book Room' : 'Slot Unavailable'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {evaluatedRooms.length === 0 && (
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-12 text-center space-y-3">
          <Building className="w-10 h-10 text-[#218C65]/40 mx-auto" />
          <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">No rooms match your criteria</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            No rooms are available with these filters during {startTime} – {endTime} on {date}. Try switching &ldquo;Availability Filter&rdquo; to show all rooms or adjust the time slot.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-[#EAF7EF] text-[#218C65] text-xs font-bold rounded-xl cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      )}
    </div>
  );
};
