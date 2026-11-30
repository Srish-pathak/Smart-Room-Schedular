import React, { useState } from 'react';
import { Calendar, Clock, Users, ArrowRight, Building, Sparkles } from 'lucide-react';
import { Room, Booking } from '../../types';

interface HomeDashboardProps {
  user: any;
  rooms: Room[];
  bookings: Booking[];
  onFindRooms: (filters: { date: string; startTime: string; endTime: string; capacity: number }) => void;
  onBookRoom: (room: Room) => void;
  onViewRoomDetails: (room: Room) => void;
  onGoToMyBookings: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  rooms,
  bookings,
  onFindRooms,
  onBookRoom,
  onViewRoomDetails,
  onGoToMyBookings
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName = user?.fullName || user?.name || user?.email?.split('@')[0] || 'Friend';

  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [capacity, setCapacity] = useState(10);

  const nowIso = new Date().toISOString();
  const userBookings = bookings.filter(b => 
    (b.userId === user?.uid || b.creatorEmail === user?.email || b.creator_email === user?.email) &&
    (b.status === 'Approved' || (b.status as any) === 'confirmed' || !b.status)
  );
  
  const upcomingBookings = userBookings
    .filter(b => {
      const bStart = b.startTime || b.start_time || '';
      return bStart >= nowIso || (b.date && b.date >= todayStr);
    })
    .sort((a, b) => {
      const timeA = new Date(a.startTime || a.start_time || a.date || '').getTime();
      const timeB = new Date(b.startTime || b.start_time || b.date || '').getTime();
      return timeA - timeB;
    });

  const nextBooking = upcomingBookings[0];
  const availableRoomsToday = rooms.filter(r => r.status === 'available' || !r.status).slice(0, 3);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onFindRooms({
      date,
      startTime: `${date}T${startTime}:00`,
      endTime: `${date}T${endTime}:00`,
      capacity
    });
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Top Greeting Section */}
      <section className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold text-[#163C32] dark:text-[#E5F4EC] tracking-tight">
          {getGreeting()}, {displayName}
        </h1>
        <p className="text-sm md:text-base text-[#64748B] dark:text-[#94A3B8]">
          Find and book a room for your next session.
        </p>
      </section>

      {/* Main Search Section */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#DCE8E1] dark:border-[#1D453B] p-6 md:p-8 shadow-xs transition-colors">
        <form onSubmit={handleSearchSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Date</span>
              </label>
              <input
                type="date"
                value={date}
                min={todayStr}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7FAF8] dark:bg-[#0C1E19] border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl text-sm text-[#1F2937] dark:text-[#F7FAF8] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* Start Time */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Start Time</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7FAF8] dark:bg-[#0C1E19] border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl text-sm text-[#1F2937] dark:text-[#F7FAF8] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* End Time */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>End Time</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7FAF8] dark:bg-[#0C1E19] border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl text-sm text-[#1F2937] dark:text-[#F7FAF8] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* Number of People */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Number of People</span>
              </label>
              <input
                type="number"
                min="1"
                max="300"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#F7FAF8] dark:bg-[#0C1E19] border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl text-sm text-[#1F2937] dark:text-[#F7FAF8] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Find Available Rooms</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Quick Section */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* My Next Booking Card */}
          <div className="lg:col-span-1 bg-white dark:bg-[#132D26] rounded-2xl border border-[#DCE8E1] dark:border-[#1D453B] p-6 flex flex-col justify-between transition-colors shadow-xs">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-[#163C32] dark:text-[#E5F4EC]">My Next Booking</h2>
                <button
                  onClick={onGoToMyBookings}
                  className="text-xs text-[#218C65] dark:text-[#48B987] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View all
                </button>
              </div>

              {nextBooking ? (
                <div className="space-y-3 bg-[#E5F4EC]/60 dark:bg-[#0C1E19] border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-[#163C32] dark:text-[#E5F4EC] text-sm">
                      {nextBooking.roomName || nextBooking.room_name || 'Campus Room'}
                    </h3>
                    <span className="text-[10px] bg-[#E5F4EC] text-[#218C65] font-bold px-2 py-0.5 rounded-full shrink-0 border border-[#DCE8E1]">
                      Confirmed
                    </span>
                  </div>

                  <p className="text-xs text-[#1F2937] dark:text-[#F7FAF8] line-clamp-1 font-medium">
                    {nextBooking.summary || nextBooking.purpose || 'Reserved Session'}
                  </p>

                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1 pt-1 border-t border-[#DCE8E1]/80 dark:border-[#1D453B]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#218C65] shrink-0" />
                      <span>{nextBooking.date || (nextBooking.startTime ? new Date(nextBooking.startTime).toLocaleDateString() : 'Upcoming')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#218C65] shrink-0" />
                      <span>
                        {nextBooking.startTime 
                          ? `${new Date(nextBooking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date(nextBooking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Scheduled Slot'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-[#64748B]">
                  <Calendar className="w-8 h-8 mx-auto mb-2 opacity-40 text-[#218C65]" />
                  <p className="text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC]">No upcoming bookings</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">Use the search above to reserve a room.</p>
                </div>
              )}
            </div>

            <button
              onClick={onGoToMyBookings}
              className="mt-4 w-full py-2 px-3 text-xs font-semibold text-[#218C65] dark:text-[#48B987] bg-[#E5F4EC] dark:bg-[#0C1E19] hover:bg-[#DCE8E1] rounded-xl border border-[#DCE8E1] dark:border-[#1D453B] transition-colors"
            >
              Manage My Reservations
            </button>
          </div>

          {/* Available Rooms Today */}
          <div className="lg:col-span-2 bg-white dark:bg-[#132D26] rounded-2xl border border-[#DCE8E1] dark:border-[#1D453B] p-6 transition-colors shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#163C32] dark:text-[#E5F4EC]">Available Rooms Today</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Popular spaces ready for reservation</p>
              </div>
              <button
                onClick={() => onFindRooms({ date: todayStr, startTime: '10:00', endTime: '11:00', capacity: 1 })}
                className="text-xs text-[#218C65] dark:text-[#48B987] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
              >
                Explore all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {availableRoomsToday.map((room) => (
                <div
                  key={room.id}
                  className="border border-[#DCE8E1] dark:border-[#1D453B] rounded-xl p-4 flex flex-col justify-between hover:border-[#218C65] hover:shadow-xs transition-all bg-[#F7FAF8] dark:bg-[#0C1E19]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#163C32] dark:text-[#48B987] bg-[#E5F4EC] dark:bg-[#163C32] border border-[#DCE8E1] px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#48B987]" />
                        Available
                      </span>
                      <span className="text-xs text-[#64748B] flex items-center gap-1 font-medium">
                        <Users className="w-3 h-3 text-[#218C65]" />
                        {room.capacity}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-[#163C32] dark:text-[#E5F4EC] text-sm truncate" title={room.name}>
                        {room.name}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{room.building || 'Main Campus'}</p>
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-[#DCE8E1] dark:border-[#1D453B] flex items-center gap-2">
                    <button
                      onClick={() => onViewRoomDetails(room)}
                      className="flex-1 py-1.5 text-xs font-semibold text-[#163C32] dark:text-[#E5F4EC] hover:bg-white dark:hover:bg-[#132D26] bg-[#E5F4EC] dark:bg-[#163C32] border border-[#DCE8E1] dark:border-[#1D453B] rounded-lg transition-colors cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      onClick={() => onBookRoom(room)}
                      className="flex-1 py-1.5 text-xs font-semibold text-white bg-[#218C65] hover:bg-[#163C32] rounded-lg transition-colors cursor-pointer"
                    >
                      Book
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
