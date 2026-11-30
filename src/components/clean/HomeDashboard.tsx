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
      {/* 3. Welcome Section: Clean, attractive, dark forest green heading, muted subtitle */}
      <section className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
          {getGreeting()}, {displayName}
        </h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8]">
          Find and book a room for your next session.
        </p>
      </section>

      {/* 4. Room Search Card: White background, thin soft-green border, subtle shadow, light mint icon containers */}
      <section className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 md:p-8 shadow-sm transition-all">
        <form onSubmit={handleSearchSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Date Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#EAF7EF] dark:bg-[#163C32] flex items-center justify-center text-[#218C65] dark:text-[#48B987] shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <span>Date</span>
              </label>
              <input
                type="date"
                value={date}
                min={todayStr}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs font-medium text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* Start Time Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#EAF7EF] dark:bg-[#163C32] flex items-center justify-center text-[#218C65] dark:text-[#48B987] shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span>Start Time</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs font-medium text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* End Time Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#EAF7EF] dark:bg-[#163C32] flex items-center justify-center text-[#218C65] dark:text-[#48B987] shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span>End Time</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs font-medium text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>

            {/* Number of People Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#EAF7EF] dark:bg-[#163C32] flex items-center justify-center text-[#218C65] dark:text-[#48B987] shrink-0">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <span>Number of People</span>
              </label>
              <input
                type="number"
                min="1"
                max="300"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs font-medium text-[#1F2937] dark:text-[#F3F7F4] focus:outline-hidden focus:ring-2 focus:ring-[#218C65] transition-all"
                required
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold text-xs rounded-xl shadow-xs hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Find Available Rooms</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Quick Section: My Next Booking & Available Rooms Today */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 5. My Next Booking: White card with clean layout */}
          <div className="lg:col-span-1 bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 flex flex-col justify-between transition-all shadow-sm">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">My Next Booking</h2>
                <button
                  onClick={onGoToMyBookings}
                  className="text-xs text-[#218C65] dark:text-[#48B987] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View all
                </button>
              </div>

              {nextBooking ? (
                <div className="space-y-3 bg-[#EAF7EF]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm">
                      {nextBooking.roomName || nextBooking.room_name || 'Campus Room'}
                    </h3>
                    <span className="text-[10px] bg-[#EAF7EF] text-[#218C65] font-semibold px-2 py-0.5 rounded-full shrink-0 border border-[#DCEFE5]">
                      Confirmed
                    </span>
                  </div>

                  <p className="text-xs text-[#1F2937] dark:text-[#F3F7F4] line-clamp-1 font-medium">
                    {nextBooking.summary || nextBooking.purpose || 'Reserved Room Session'}
                  </p>

                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1 pt-1.5 border-t border-[#E2EAE4] dark:border-[#1D453B]">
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
                /* Compact Clean Empty State */
                <div className="py-5 text-center text-[#64748B] space-y-2">
                  <div className="w-10 h-10 rounded-full bg-[#EAF7EF] dark:bg-[#163C32] flex items-center justify-center text-[#218C65] dark:text-[#48B987] mx-auto">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">No upcoming bookings</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Find a room to book your next session</p>
                  </div>
                  <button
                    onClick={() => onFindRooms({ date: todayStr, startTime: '10:00', endTime: '11:00', capacity: 1 })}
                    className="mt-1 px-4 py-1.5 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                  >
                    Find a Room
                  </button>
                </div>
              )}
            </div>

            {nextBooking && (
              <button
                onClick={onGoToMyBookings}
                className="mt-4 w-full py-2 px-3 text-xs font-semibold text-[#218C65] dark:text-[#48B987] bg-[#EAF7EF] dark:bg-[#0C1E19] hover:bg-[#DCEFE5] rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] transition-colors cursor-pointer"
              >
                Manage My Reservations
              </button>
            )}
          </div>

          {/* 6. Available Rooms Today: White card with improved room cards */}
          <div className="lg:col-span-2 bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 transition-all shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Available Rooms Today</h2>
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
              {availableRoomsToday.map((room) => {
                const amenities = (room.features || room.facilities || []).slice(0, 2);

                return (
                  <div
                    key={room.id}
                    className="border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl p-4 flex flex-col justify-between hover:border-[#218C65]/40 hover:shadow-md transition-all bg-white dark:bg-[#0C1E19]"
                  >
                    <div className="space-y-2.5">
                      {/* Availability badge & Capacity */}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-[#218C65] dark:text-[#48B987] bg-[#EAF7EF] dark:bg-[#163C32] border border-[#DCEFE5] dark:border-[#1D453B] px-2 py-0.5 rounded-full flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#218C65]" />
                          Available
                        </span>
                        <span className="text-xs text-[#64748B] flex items-center gap-1 font-medium">
                          <Users className="w-3 h-3 text-[#218C65]" />
                          {room.capacity}
                        </span>
                      </div>

                      {/* Room Name & Location */}
                      <div>
                        <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm truncate" title={room.name}>
                          {room.name}
                        </h3>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{room.building || 'Main Campus'}</p>
                      </div>

                      {/* Amenities as small mint-colored tags */}
                      {amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {amenities.map((am, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-medium bg-[#EAF7EF] text-[#163C32] dark:text-[#EAF7EF] dark:bg-[#163C32]/60 px-1.5 py-0.5 rounded border border-[#DCEFE5] dark:border-[#1D453B]"
                            >
                              {am}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Buttons: Details (white with green border) & Book (green) */}
                    <div className="pt-3 mt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center gap-2">
                      <button
                        onClick={() => onViewRoomDetails(room)}
                        className="flex-1 py-1.5 text-xs font-semibold text-[#218C65] hover:bg-[#EAF7EF] bg-white border border-[#218C65] rounded-lg transition-colors cursor-pointer text-center"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => onBookRoom(room)}
                        className="flex-1 py-1.5 text-xs font-semibold text-white bg-[#218C65] hover:bg-[#163C32] rounded-lg shadow-xs transition-colors cursor-pointer text-center"
                      >
                        Book
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
