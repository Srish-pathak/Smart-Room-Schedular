import React, { useState, useMemo } from 'react';
import { Calendar, Clock, Users, Building, Filter, RotateCcw, CheckCircle2, XCircle } from 'lucide-react';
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
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Find a Room</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">Filter by date, time, and capacity to find an available space.</p>
      </div>

      {/* Filter Bar */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 md:p-5 shadow-xs transition-colors">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {/* Date */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Date</span>
            </label>
            <input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Start Time */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Start Time</span>
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* End Time */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>End Time</span>
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Capacity */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Min. Capacity</span>
            </label>
            <select
              value={minCapacity}
              onChange={(e) => setMinCapacity(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>Any capacity</option>
              <option value={10}>10+ people</option>
              <option value={20}>20+ people</option>
              <option value={40}>40+ people</option>
              <option value={80}>80+ people</option>
            </select>
          </div>

          {/* Building */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Building</span>
            </label>
            <select
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Showing <strong>{filteredRooms.length}</strong> available spaces</span>
          <button
            onClick={handleResetFilters}
            className="flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        </div>
      </section>

      {/* Room Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredRooms.map((room) => {
          const isAvailable = room.status === 'available' || !room.status;
          const keyAmenities = (room.features || room.facilities || []).slice(0, 4);

          return (
            <div
              key={room.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                {/* Room Photo */}
                <div className="h-44 w-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                  <img
                    src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&q=80&w=800'}
                    alt={room.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {/* Status Badge */}
                  <div className="absolute top-3 right-3">
                    {isAvailable ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 dark:bg-slate-900/90 text-emerald-700 dark:text-emerald-400 shadow-xs border border-emerald-100 dark:border-emerald-800">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Available
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 dark:bg-slate-900/90 text-amber-700 dark:text-amber-400 shadow-xs border border-amber-100 dark:border-amber-800">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        Maintenance
                      </span>
                    )}
                  </div>

                  {/* Capacity Tag */}
                  <div className="absolute bottom-3 left-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900/80 text-white backdrop-blur-xs">
                      <Users className="w-3.5 h-3.5" />
                      {room.capacity} seats
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 space-y-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">{room.name}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {room.building || 'Main Campus'} {room.floor ? `• Floor ${room.floor}` : ''}
                    </p>
                  </div>

                  {/* 3-4 Key Amenities */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {keyAmenities.map((am, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md"
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-5 pt-0 border-t border-slate-100 dark:border-slate-800 mt-2 flex items-center gap-3">
                <button
                  onClick={() => onViewRoomDetails(room)}
                  className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer text-center"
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
                  className={`flex-1 py-2 px-3 text-xs font-medium rounded-xl transition-colors cursor-pointer text-center ${
                    isAvailable
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Book Room
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Empty State */}
      {filteredRooms.length === 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
          <Building className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">No rooms match your filters</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Try lowering the capacity requirement or clearing the building filter to see available options.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 text-xs font-medium rounded-xl hover:bg-blue-100 transition-colors"
          >
            Reset all filters
          </button>
        </div>
      )}
    </div>
  );
};
