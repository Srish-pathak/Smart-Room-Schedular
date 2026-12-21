import React, { useState, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, MapPin, Wrench, X, Users, Plus } from 'lucide-react';
import { Room, Booking, MaintenanceBlock } from '../../types';
import { checkIntervalOverlap } from '../../lib/conflictSolver';

interface SchedulePageProps {
  rooms: Room[];
  bookings: Booking[];
  maintenanceBlocks: MaintenanceBlock[];
  onQuickBookSlot: (room: Room, slot: { date: string; startTime: string; endTime: string }) => void;
}

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

export const SchedulePage: React.FC<SchedulePageProps> = ({
  rooms,
  bookings,
  maintenanceBlocks,
  onQuickBookSlot
}) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'room'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.id || 'all');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const activeRooms = useMemo(
    () => rooms.filter((r) => r.isActive !== false && r.operationalStatus !== 'decommissioned'),
    [rooms]
  );

  const shiftDate = (days: number) => {
    const d = new Date(`${selectedDate}T12:00:00`);
    d.setDate(d.getDate() + days);
    setSelectedDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  };

  const weekDates = useMemo(() => {
    const base = new Date(`${selectedDate}T12:00:00`);
    const day = base.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(base);
    mon.setDate(base.getDate() + diffToMon);
    return Array.from({ length: 7 }, (_, i) => {
      const cur = new Date(mon);
      cur.setDate(mon.getDate() + i);
      return `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`;
    });
  }, [selectedDate]);

  const visibleBookings = useMemo(
    () => bookings.filter((b) => b.status === 'Approved' || b.status === 'Pending' || b.status === 'Completed'),
    [bookings]
  );

  const getCellState = (roomId: string, dateStr: string, hour: number) => {
    const slotStart = `${dateStr}T${pad(hour)}:00:00+05:30`;
    const slotEnd = `${dateStr}T${pad(hour + 1)}:00:00+05:30`;

    const maint = maintenanceBlocks.find(
      (m) => m.roomId === roomId && checkIntervalOverlap(slotStart, slotEnd, m.startTime, m.endTime)
    );
    if (maint) return { type: 'maintenance' as const, maint };

    const active = visibleBookings.find(
      (b) => b.roomId === roomId && checkIntervalOverlap(slotStart, slotEnd, b.startTime, b.endTime)
    );
    if (active) return { type: 'booking' as const, booking: active };

    return { type: 'open' as const };
  };

  const selectedRoomObj = activeRooms.find((r) => r.id === selectedRoomId) || activeRooms[0];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
            Campus Schedule & Occupancy Grid
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
            Live hourly matrix across all rooms. Click any green cell to request a booking, or click an event for details.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl p-1 gap-1 self-start">
          {[
            { id: 'daily' as const, label: 'Daily Matrix' },
            { id: 'weekly' as const, label: 'Weekly View' },
            { id: 'room' as const, label: 'By Room' }
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setViewMode(m.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === m.id
                  ? 'bg-[#218C65] text-white'
                  : 'text-[#64748B] hover:text-[#163C32] hover:bg-[#EAF7EF]/60'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Controls & Legend */}
      <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => shiftDate(viewMode === 'weekly' ? -7 : -1)}
            className="p-2 rounded-lg border border-[#E2EAE4] dark:border-[#1D453B] hover:bg-[#EAF7EF] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-xs font-semibold"
          />
          <button
            onClick={() => setSelectedDate(todayStr)}
            className="px-3 py-1.5 text-xs font-semibold text-[#218C65] bg-[#EAF7EF] rounded-lg cursor-pointer"
          >
            Today
          </button>
          <button
            onClick={() => shiftDate(viewMode === 'weekly' ? 7 : 1)}
            className="p-2 rounded-lg border border-[#E2EAE4] dark:border-[#1D453B] hover:bg-[#EAF7EF] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {viewMode !== 'daily' && (
            <select
              value={selectedRoomObj?.id || ''}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="px-3 py-1.5 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-xs font-semibold ml-1"
            >
              {activeRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.roomNumber})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#EAF7EF] border border-[#218C65]/40 inline-block" /> Open
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#218C65] inline-block" /> Approved
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Pending
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Maintenance
          </span>
        </div>
      </div>

      {/* DAILY MATRIX: Rooms x Hours */}
      {viewMode === 'daily' && (
        <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#F3F7F4] dark:bg-[#0C1E19] border-b border-[#E2EAE4] dark:border-[#1D453B] text-[11px] font-bold text-[#163C32] dark:text-[#EAF7EF]">
                  <th className="p-3 sticky left-0 bg-[#F3F7F4] dark:bg-[#0C1E19] z-10 min-w-[200px]">Room</th>
                  {HOURS.map((h) => (
                    <th key={h} className="p-2 text-center border-l border-[#E2EAE4] dark:border-[#1D453B]">
                      {pad(h)}:00
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAE4] dark:divide-[#1D453B]">
                {activeRooms.map((room) => {
                  const roomUnavailable = room.operationalStatus !== 'available';
                  return (
                    <tr key={room.id} className="hover:bg-[#F3F7F4]/40">
                      <td className="p-3 sticky left-0 bg-white dark:bg-[#132D26] z-10 border-r border-[#E2EAE4] dark:border-[#1D453B]">
                        <div className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF] truncate max-w-[180px]">
                          {room.name}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {room.roomNumber} • {room.capacity} seats {roomUnavailable ? `• ${room.operationalStatus}` : ''}
                        </div>
                      </td>
                      {HOURS.map((h) => {
                        if (roomUnavailable) {
                          return (
                            <td key={h} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                              <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-400 flex items-center justify-center">
                                Off
                              </div>
                            </td>
                          );
                        }
                        const state = getCellState(room.id, selectedDate, h);
                        if (state.type === 'maintenance') {
                          return (
                            <td key={h} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                              <div
                                title={state.maint.reason}
                                className="h-9 rounded-lg bg-rose-100 dark:bg-rose-950/60 border border-rose-300 text-rose-800 dark:text-rose-200 text-[11px] font-semibold flex items-center justify-center px-1"
                              >
                                <Wrench className="w-3 h-3" />
                              </div>
                            </td>
                          );
                        }
                        if (state.type === 'booking') {
                          const isPending = state.booking.status === 'Pending';
                          return (
                            <td key={h} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                              <button
                                onClick={() => setSelectedBooking(state.booking)}
                                title={`${state.booking.title} (${state.booking.status})`}
                                className={`w-full h-9 rounded-lg text-[11px] font-semibold px-1 truncate cursor-pointer transition-transform hover:scale-[1.03] ${
                                  isPending
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-[#218C65] text-white'
                                }`}
                              >
                                {state.booking.title}
                              </button>
                            </td>
                          );
                        }
                        return (
                          <td key={h} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                            <button
                              onClick={() =>
                                onQuickBookSlot(room, {
                                  date: selectedDate,
                                  startTime: `${pad(h)}:00`,
                                  endTime: `${pad(h + 1)}:00`
                                })
                              }
                              title={`Book ${room.name} on ${selectedDate} at ${pad(h)}:00-${pad(h + 1)}:00`}
                              className="w-full h-9 rounded-lg bg-[#EAF7EF]/50 hover:bg-[#DCEFE5] border border-transparent hover:border-[#218C65]/40 text-[#218C65] flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer transition-all"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* WEEKLY VIEW FOR SELECTED ROOM */}
      {viewMode === 'weekly' && selectedRoomObj && (
        <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">{selectedRoomObj.name}</h2>
              <p className="text-xs text-[#64748B]">
                {selectedRoomObj.building} • {selectedRoomObj.capacity} seats
              </p>
            </div>
            <span className="text-xs font-semibold text-[#218C65]">{weekDates[0]} to {weekDates[6]}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#F3F7F4] dark:bg-[#0C1E19] border-b border-[#E2EAE4] dark:border-[#1D453B] text-[11px] font-bold">
                  <th className="p-2.5">Hour</th>
                  {weekDates.map((dStr) => (
                    <th key={dStr} className="p-2.5 text-center border-l border-[#E2EAE4] dark:border-[#1D453B]">
                      <div>{new Date(`${dStr}T12:00:00`).toLocaleDateString([], { weekday: 'short' })}</div>
                      <div className="text-[11px] font-normal text-[#64748B]">{dStr}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAE4] dark:divide-[#1D453B]">
                {HOURS.map((h) => (
                  <tr key={h}>
                    <td className="p-2 text-xs font-mono font-semibold text-[#64748B]">{pad(h)}:00</td>
                    {weekDates.map((dStr) => {
                      const state = getCellState(selectedRoomObj.id, dStr, h);
                      if (state.type === 'maintenance') {
                        return (
                          <td key={dStr} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                            <div className="h-9 rounded-lg bg-rose-100 text-rose-800 text-[11px] font-semibold flex items-center justify-center px-1 truncate">
                              Maint: {state.maint.reason}
                            </div>
                          </td>
                        );
                      }
                      if (state.type === 'booking') {
                        return (
                          <td key={dStr} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                            <button
                              onClick={() => setSelectedBooking(state.booking)}
                              className={`w-full h-9 rounded-lg text-[11px] font-semibold px-1.5 truncate cursor-pointer ${
                                state.booking.status === 'Pending'
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-[#218C65] text-white'
                              }`}
                            >
                              {state.booking.title}
                            </button>
                          </td>
                        );
                      }
                      return (
                        <td key={dStr} className="p-1 border-l border-[#E2EAE4] dark:border-[#1D453B]">
                          <button
                            onClick={() =>
                              onQuickBookSlot(selectedRoomObj, {
                                date: dStr,
                                startTime: `${pad(h)}:00`,
                                endTime: `${pad(h + 1)}:00`
                              })
                            }
                            className="w-full h-9 rounded-lg bg-[#EAF7EF]/40 hover:bg-[#DCEFE5] text-[11px] text-[#218C65] font-medium cursor-pointer"
                          >
                            Open
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROOM-BASED SCHEDULE AGENDA */}
      {viewMode === 'room' && selectedRoomObj && (
        <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2EAE4] dark:border-[#1D453B]">
            <div>
              <h2 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">{selectedRoomObj.name}</h2>
              <p className="text-xs text-[#64748B]">
                Schedule for {selectedDate} • {selectedRoomObj.building}
              </p>
            </div>
            <button
              onClick={() =>
                onQuickBookSlot(selectedRoomObj, { date: selectedDate, startTime: '10:00', endTime: '11:00' })
              }
              className="px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Book This Room
            </button>
          </div>

          <div className="space-y-2.5">
            {visibleBookings
              .filter((b) => b.roomId === selectedRoomObj.id && b.date === selectedDate)
              .sort((a, b) => a.startTime.localeCompare(b.startTime))
              .map((b) => (
                <div
                  key={b.id}
                  onClick={() => setSelectedBooking(b)}
                  className="p-4 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#F3F7F4]/50 dark:bg-[#0C1E19] flex items-center justify-between gap-3 cursor-pointer hover:border-[#218C65]"
                >
                  <div>
                    <p className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF]">{b.title}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {b.creatorName} • {b.attendeeCount} attendees
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                      b.status === 'Approved' ? 'bg-[#EAF7EF] text-[#218C65]' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              ))}

            {visibleBookings.filter((b) => b.roomId === selectedRoomObj.id && b.date === selectedDate).length === 0 && (
              <div className="py-10 text-center text-xs text-[#64748B]">
                No reservations on {selectedDate} for {selectedRoomObj.name}. Every operational hour is open.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#163C32]/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EAF7EF] text-[#218C65]">
                  {selectedBooking.status} • {selectedBooking.bookingType}
                </span>
                <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1.5">
                  {selectedBooking.title}
                </h3>
              </div>
              <button onClick={() => setSelectedBooking(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-2 text-[#1F2937] dark:text-slate-200 bg-[#F3F7F4] dark:bg-[#0C1E19] p-4 rounded-xl">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#218C65]" />
                <span><strong>Room:</strong> {selectedBooking.roomName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
                <span><strong>Date:</strong> {selectedBooking.date}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>
                  <strong>Time:</strong>{' '}
                  {new Date(selectedBooking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                  {new Date(selectedBooking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#218C65]" />
                <span><strong>Attendees:</strong> {selectedBooking.attendeeCount} • <strong>Organizer:</strong> {selectedBooking.creatorName}</span>
              </div>
              <p className="pt-1 border-t border-[#E2EAE4] dark:border-[#1D453B]">
                <strong>Purpose:</strong> {selectedBooking.purpose}
              </p>
            </div>

            <button
              onClick={() => setSelectedBooking(null)}
              className="w-full py-2 bg-[#218C65] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
