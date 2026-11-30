import React, { useState, useMemo } from 'react';
import { Calendar, Clock, Users, Building, Filter, RotateCcw } from 'lucide-react';
import { Room } from '../../types';

interface FindRoomPageProps {
  rooms: Room[];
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
  initialFilters,
  onBookRoom,
  onViewRoomDetails
}) => {
  const todayStr = new Date().toISOString().split('T')[0];

  const [date, setDate] = useState(initialFilters?.date || todayStr);
  const [startTime, setStartTime] = useState(initialFilters?.startTime ? initialFilters.startTime.slice(11, 16) : '10:00');
  const [endTime, setEndTime] = useState(initialFilters?.endTime ? initialFilters.endTime.slice(11, 16) : '11:00');
  const [minCapacity, setMinCapacity] = useState<number>(initialFilters?.capacity || 1);
  const [selectedBuilding, setSelectedBuilding] = useState<string>(initialFilters?.building || 'all');

  const buildings = useMemo(() => {
    const bSet = new Set<string>();
    rooms.forEach(r => {
      if (r.building) bSet.add(r.building);
    });
    return Array.from(bSet);
  }, [rooms]);

  const handleResetFilters = () => {
    setDate(todayStr);
    setStartTime('10:00');
    setEndTime('11:00');
    setMinCapacity(1);
    setSelectedBuilding('all');
  };

  const filteredRooms = useMemo(() => {
    return rooms.filter(room => {
      if (room.capacity < minCapacity) return false;
      if (selectedBuilding !== 'all' && room.building !== selectedBuilding) return false;
      return true;
    });
  }, [rooms, minCapacity, selectedBuilding]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">Find a Room</h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">Filter by date, time, and capacity to discover open spaces.</p>
      </div>

      {/* Filter Bar: White card with thin soft border */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-5 shadow-sm transition-all">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Date */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Date</span>
            </label>
            <input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
            />
          </div>

          {/* Start Time */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Start Time</span>
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
            />
          </div>

          {/* End Time */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>End Time</span>
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
            />
          </div>

          {/* Capacity */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Min. Capacity</span>
            </label>
            <select
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
            >
              <option value={1}>Any capacity</option>
              <option value={10}>10+ people</option>
              <option value={20}>20+ people</option>
              <option value={40}>40+ people</option>
              <option value={80}>80+ people</option>
            </select>
          </div>

          {/* Building */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Building</span>
            </label>
            <select
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3.5 pt-3.5 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span>Showing <strong>{filteredRooms.length}</strong> available spaces</span>
          <button
            onClick={handleResetFilters}
            className="flex items-center gap-1 text-[#218C65] hover:text-[#163C32] dark:text-[#48B987] transition-colors cursor-pointer font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        </div>
      </section>

      {/* Room Cards Grid (2 cols on desktop, 1 col on mobile) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredRooms.map((room) => {
          const isAvailable = room.status === 'available' || !room.status;
          const keyAmenities = (room.features || room.facilities || []).slice(0, 4);

          return (
            <div
              key={room.id}
              className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] overflow-hidden shadow-xs hover:shadow-md hover:border-[#218C65]/40 transition-all flex flex-col justify-between"
            >
              <div>
                {/* Room Photo */}
                <div className="h-44 w-full bg-[#EAF7EF] dark:bg-[#0C1E19] relative overflow-hidden">
                  <img
                    src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&q=80&w=800'}
                    alt={room.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {/* Status Badge */}
                  <div className="absolute top-3 right-3">
                    {isAvailable ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 dark:bg-[#132D26]/90 text-[#218C65] dark:text-[#48B987] shadow-xs border border-[#DCEFE5] dark:border-[#1D453B]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#218C65]" />
                        Available
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 dark:bg-[#132D26]/90 text-amber-700 dark:text-amber-400 shadow-xs border border-amber-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Maintenance
                      </span>
                    )}
                  </div>

                  {/* Capacity Tag */}
                  <div className="absolute bottom-3 left-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#163C32]/90 text-white backdrop-blur-xs">
                      <Users className="w-3.5 h-3.5 text-[#48B987]" />
                      {room.capacity} seats
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 space-y-3">
                  <div>
                    <h2 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF] leading-snug">{room.name}</h2>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {room.building || 'Main Campus'} {room.floor ? `• Floor ${room.floor}` : ''}
                    </p>
                  </div>

                  {/* 3-4 Key Amenities in Light Mint Tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {keyAmenities.map((am, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-medium bg-[#EAF7EF] text-[#163C32] dark:text-[#EAF7EF] dark:bg-[#163C32]/60 px-2.5 py-0.5 rounded-md border border-[#DCEFE5] dark:border-[#1D453B]"
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons: Details (white with green border) & Book Now (green) */}
              <div className="p-5 pt-0 border-t border-[#E2EAE4] dark:border-[#1D453B] mt-2 flex items-center gap-3">
                <button
                  onClick={() => onViewRoomDetails(room)}
                  className="flex-1 py-2 px-3 text-xs font-semibold text-[#218C65] hover:bg-[#EAF7EF] bg-white border border-[#218C65] rounded-xl transition-colors cursor-pointer text-center"
                >
                  View Details
                </button>
                <button
                  onClick={() => onBookRoom(room, {
                    date,
                    startTime: `${date}T${startTime}:00`,
                    endTime: `${date}T${endTime}:00`
                  })}
                  disabled={!isAvailable}
                  className={`flex-1 py-2 px-3 text-xs font-semibold rounded-xl transition-all cursor-pointer text-center ${
                    isAvailable
                      ? 'bg-[#218C65] hover:bg-[#163C32] text-white shadow-xs hover:shadow'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  Book Now
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Empty State */}
      {filteredRooms.length === 0 && (
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-12 text-center space-y-3 shadow-sm">
          <Building className="w-10 h-10 text-[#218C65]/40 mx-auto" />
          <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">No rooms match your filters</h3>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto">
            Try adjusting the minimum capacity or selecting all buildings to discover open spaces.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-[#EAF7EF] text-[#218C65] text-xs font-bold rounded-xl hover:bg-[#DCEFE5] transition-colors cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      )}
    </div>
  );
};
