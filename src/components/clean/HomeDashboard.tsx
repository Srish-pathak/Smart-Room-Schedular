import { Skeleton } from './Skeleton';
import React, { useState } from 'react';
import { Calendar, Clock, Users, ArrowRight, Building2, CheckCircle2, AlertCircle, Activity } from 'lucide-react';
import { Room, Booking, MaintenanceBlock } from '../../types';
import { checkIntervalOverlap } from '../../lib/conflictSolver';

interface HomeDashboardProps {
  user: any;
  rooms: Room[];
  bookings: Booking[];
  maintenanceBlocks?: MaintenanceBlock[];
  loading?: boolean;
  onFindRooms: (filters: { date: string; startTime: string; endTime: string; capacity: number }) => void;
  onBookRoom: (room: Room) => void;
  onViewRoomDetails: (room: Room) => void;
  onGoToMyBookings: () => void;
  onGoToSchedule: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  rooms,
  bookings,
  maintenanceBlocks = [],
  loading = false,
  onFindRooms,
  onBookRoom,
  onViewRoomDetails,
  onGoToMyBookings,
  onGoToSchedule
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName = user?.fullName || user?.name || user?.email?.split('@')[0] || 'Campus User';
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [capacity, setCapacity] = useState(10);
  const [searchError, setSearchError] = useState<string | null>(null);

  const nowMs = now.getTime();

  // Compute real live occupancy across operational rooms right now
  const activeOperationalRooms = rooms.filter((r) => r.isActive !== false && r.operationalStatus === 'available');
  const occupiedRoomIdsNow = new Set<string>();

  for (const b of bookings) {
    if (b.status === 'Approved') {
      const s = new Date(b.startTime).getTime();
      const e = new Date(b.endTime).getTime();
      if (s <= nowMs && nowMs < e) occupiedRoomIdsNow.add(b.roomId);
    }
  }
  for (const m of maintenanceBlocks) {
    const s = new Date(m.startTime).getTime();
    const e = new Date(m.endTime).getTime();
    if (s <= nowMs && nowMs < e) occupiedRoomIdsNow.add(m.roomId);
  }

  const totalRoomsCount = rooms.filter((r) => r.isActive !== false).length;
  const occupiedNowCount = occupiedRoomIdsNow.size;
  const availableNowCount = Math.max(0, activeOperationalRooms.length - occupiedNowCount);

  const pendingRequestsCount =
    user?.role === 'admin'
      ? bookings.filter((b) => b.status === 'Pending').length
      : bookings.filter(
          (b) =>
            b.status === 'Pending' &&
            (b.userId === user?.uid || b.creatorEmail?.toLowerCase() === user?.email?.toLowerCase())
        ).length;

  const approvedBookingsCount = bookings.filter((b) => b.status === 'Approved').length;

  const todaysSchedule = bookings
    .filter((b) => {
      const bDate = b.date || (b.startTime ? b.startTime.split('T')[0] : '');
      return bDate === todayStr && (b.status === 'Approved' || b.status === 'Pending');
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const myUpcomingBookings = bookings
    .filter((b) => {
      const isMine =
        b.userId === user?.uid ||
        b.creatorEmail?.toLowerCase() === user?.email?.toLowerCase();
      const isActiveStatus = b.status === 'Approved' || b.status === 'Pending';
      return isMine && isActiveStatus && new Date(b.endTime).getTime() >= nowMs;
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const recentActivity = [...bookings]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || b.startTime).getTime() - new Date(a.updatedAt || a.createdAt || a.startTime).getTime())
    .slice(0, 5);

  const availableRoomsList = activeOperationalRooms
    .filter((r) => !occupiedRoomIdsNow.has(r.id))
    .slice(0, 4);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (startTime >= endTime) {
      setSearchError('Start time must be earlier than end time.');
      return;
    }
    setSearchError(null);
    onFindRooms({
      date,
      startTime,
      endTime,
      capacity
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
            {getGreeting()}, {displayName}
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Real-time room availability, upcoming reservations, and campus schedule overview.
          </p>
        </div>
        <button
          onClick={onGoToSchedule}
          className="px-4 py-2 text-xs font-semibold text-[#218C65] bg-white dark:bg-[#132D26] border border-[#218C65]/40 hover:bg-[#EAF7EF] rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
        >
          Open Calendar Schedule
        </button>
      </section>

      {/* Real Database Summary Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-xs">
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Total Active Rooms</span>
          <div className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1">{loading ? <Skeleton className="h-7 w-10" /> : totalRoomsCount}</div>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            {rooms.filter((r) => r.operationalStatus === 'maintenance').length} in maintenance
          </p>
        </div>
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-xs">
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Available Right Now</span>
          <div className="text-2xl font-bold text-[#218C65] dark:text-[#48B987] mt-1">{loading ? <Skeleton className="h-7 w-10" /> : availableNowCount}</div>
          <p className="text-[11px] text-[#64748B] mt-0.5">{occupiedNowCount} currently occupied</p>
        </div>
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-xs">
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            {user?.role === 'admin' ? 'Pending Approvals' : 'My Pending Requests'}
          </span>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{loading ? <Skeleton className="h-7 w-10" /> : pendingRequestsCount}</div>
          <p className="text-[11px] text-[#64748B] mt-0.5">{approvedBookingsCount} approved active</p>
        </div>
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-xs">
          <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Today&apos;s Bookings</span>
          <div className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1">{loading ? <Skeleton className="h-7 w-10" /> : todaysSchedule.length}</div>
          <p className="text-[11px] text-[#64748B] mt-0.5">{myUpcomingBookings.length} yours upcoming</p>
        </div>
      </section>

      {/* Availability Search Card */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Search Available Rooms</h2>
            <span className="text-[11px] text-[#64748B]">Checks live schedule & maintenance blocks</span>
          </div>

          {searchError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{searchError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Start Time</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>End Time</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Attendees</span>
              </label>
              <input
                type="number"
                min="1"
                max="2000"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Check Real-Time Availability</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Main 3-Column Overview: My Upcoming, Today's Schedule, Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* My Upcoming Reservations */}
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">My Upcoming Bookings</h2>
              <button
                onClick={onGoToMyBookings}
                className="text-xs text-[#218C65] dark:text-[#48B987] font-semibold hover:underline cursor-pointer"
              >
                View all ({myUpcomingBookings.length})
              </button>
            </div>

            {myUpcomingBookings.length > 0 ? (
              <div className="space-y-2.5">
                {myUpcomingBookings.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#F3F7F4]/60 dark:bg-[#0C1E19] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF] truncate">
                        {b.roomName || 'Campus Room'}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          b.status === 'Approved'
                            ? 'bg-[#EAF7EF] text-[#218C65]'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#1F2937] dark:text-slate-200 truncate">{b.title || b.summary}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {b.date} • {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#64748B] space-y-2">
                <Calendar className="w-8 h-8 text-[#218C65]/40 mx-auto" />
                <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF]">No upcoming reservations</p>
                <p className="text-[11px]">Use the search bar above to book a free room.</p>
              </div>
            )}
          </div>
        </div>

        {/* Today's Campus Schedule */}
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Today&apos;s Schedule</h2>
            <button onClick={onGoToSchedule} className="text-xs text-[#218C65] font-semibold hover:underline cursor-pointer">
              Full calendar
            </button>
          </div>

          {todaysSchedule.length > 0 ? (
            <div className="space-y-2.5">
              {todaysSchedule.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#F3F7F4]/60 dark:bg-[#0C1E19] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF] truncate">{b.title || b.summary}</p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {b.roomName} • {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      b.status === 'Approved' ? 'bg-[#EAF7EF] text-[#218C65]' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#64748B] space-y-1.5">
              <Clock className="w-8 h-8 text-[#218C65]/40 mx-auto" />
              <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF]">No sessions scheduled today</p>
              <p className="text-[11px]">All operational rooms are currently clear for today.</p>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Recent Booking Activity</h2>
            <Activity className="w-4 h-4 text-[#218C65]" />
          </div>

          {recentActivity.length > 0 ? (
            <div className="space-y-2.5">
              {recentActivity.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF] truncate">{b.title || b.summary}</p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {b.roomName} • {b.creatorName}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#64748B] space-y-1.5">
              <CheckCircle2 className="w-8 h-8 text-[#218C65]/40 mx-auto" />
              <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF]">No recent booking activity</p>
              <p className="text-[11px]">New requests, approvals, and cancellations appear here.</p>
            </div>
          )}
        </div>
      </section>

      {/* Operational Rooms Ready Right Now */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Available Rooms Right Now</h2>
            <p className="text-xs text-[#64748B]">Verified operational and unoccupied at this moment</p>
          </div>
          <button
            onClick={() => onFindRooms({ date: todayStr, startTime, endTime, capacity: 1 })}
            className="text-xs text-[#218C65] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
          >
            Browse Directory
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {availableRoomsList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {availableRoomsList.map((room) => (
              <div
                key={room.id}
                className="border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl p-4 flex flex-col justify-between bg-[#F3F7F4]/30 dark:bg-[#0C1E19]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#218C65] bg-[#EAF7EF] px-2 py-0.5 rounded-full">
                      {room.roomType}
                    </span>
                    <span className="text-xs text-[#64748B] font-medium flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#218C65]" />
                      {room.capacity}
                    </span>
                  </div>
                  <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm truncate" title={room.name}>
                    {room.name}
                  </h3>
                  <p className="text-[11px] text-[#64748B] truncate">{room.building}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex gap-2">
                  <button
                    onClick={() => onViewRoomDetails(room)}
                    className="flex-1 py-1.5 text-xs font-semibold text-[#218C65] bg-white border border-[#218C65] rounded-lg hover:bg-[#EAF7EF] cursor-pointer"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => onBookRoom(room)}
                    className="flex-1 py-1.5 text-xs font-semibold text-white bg-[#218C65] hover:bg-[#163C32] rounded-lg cursor-pointer"
                  >
                    Book
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#64748B]">
            <Building2 className="w-8 h-8 text-[#218C65]/40 mx-auto mb-1" />
            No operational rooms are currently unoccupied. Check the Schedule tab for upcoming slots.
          </div>
        )}
      </section>
    </div>
  );
};
