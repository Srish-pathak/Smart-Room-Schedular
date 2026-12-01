import React, { useState, useMemo, useEffect } from 'react';
import { Calendar, Clock, Users, AlertCircle, CheckCircle2, ArrowRight, ExternalLink, Info } from 'lucide-react';
import { Room, Booking, MaintenanceBlock, BookingType } from '../../types';
import { apiClient, ApiError } from '../../lib/apiClient';
import { findBookingConflicts } from '../../lib/conflictSolver';

interface BookRoomPageProps {
  rooms: Room[];
  bookings: Booking[];
  maintenanceBlocks: MaintenanceBlock[];
  pendingBlocksAvailability?: boolean;
  preselectedRoom?: Room | null;
  preselectedSlot?: { date: string; startTime: string; endTime: string; attendeeCount?: number };
  onBookingSuccess: (booking: Booking) => void;
  onGoToMyBookings: () => void;
}

const BOOKING_TYPES: BookingType[] = ['Academic', 'Meeting', 'Seminar', 'Workshop', 'Event', 'Research'];

export const BookRoomPage: React.FC<BookRoomPageProps> = ({
  rooms,
  bookings,
  maintenanceBlocks,
  pendingBlocksAvailability = false,
  preselectedRoom,
  preselectedSlot,
  onBookingSuccess,
  onGoToMyBookings
}) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const operationalRooms = useMemo(
    () => rooms.filter((r) => r.isActive !== false && r.operationalStatus === 'available'),
    [rooms]
  );

  const [roomId, setRoomId] = useState<string>(preselectedRoom?.id || operationalRooms[0]?.id || '');
  const [date, setDate] = useState<string>(preselectedSlot?.date || todayStr);
  const [startTime, setStartTime] = useState<string>(preselectedSlot?.startTime || '10:00');
  const [endTime, setEndTime] = useState<string>(preselectedSlot?.endTime || '11:00');
  const [title, setTitle] = useState<string>('');
  const [bookingType, setBookingType] = useState<BookingType>('Academic');
  const [attendeeCount, setAttendeeCount] = useState<number>(preselectedSlot?.attendeeCount || 10);
  const [purpose, setPurpose] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictData, setConflictData] = useState<any | null>(null);
  const [createdBooking, setCreatedBooking] = useState<{ booking: Booking; message: string; calendarLinks?: any } | null>(null);

  useEffect(() => {
    if (preselectedRoom?.id) setRoomId(preselectedRoom.id);
    if (preselectedSlot?.date) setDate(preselectedSlot.date);
    if (preselectedSlot?.startTime) setStartTime(preselectedSlot.startTime);
    if (preselectedSlot?.endTime) setEndTime(preselectedSlot.endTime);
    if (preselectedSlot?.attendeeCount) setAttendeeCount(preselectedSlot.attendeeCount);
  }, [preselectedRoom, preselectedSlot]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === roomId) || null,
    [rooms, roomId]
  );

  const liveConflict = useMemo(() => {
    if (!selectedRoom || !date || !startTime || !endTime || startTime >= endTime) return null;
    const sIso = new Date(`${date}T${startTime}:00+05:30`).toISOString();
    const eIso = new Date(`${date}T${endTime}:00+05:30`).toISOString();
    return findBookingConflicts(
      selectedRoom.id,
      sIso,
      eIso,
      bookings as any,
      rooms as any,
      undefined,
      { pendingBlocksAvailability, maintenanceBlocks, attendeeCount }
    );
  }, [selectedRoom, date, startTime, endTime, bookings, rooms, pendingBlocksAvailability, maintenanceBlocks, attendeeCount]);

  const capacityExceeded = Boolean(selectedRoom && attendeeCount > selectedRoom.capacity);
  const timeInvalid = startTime >= endTime;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConflictData(null);

    if (!selectedRoom) {
      setErrorMsg('Please select an operational room.');
      return;
    }
    if (timeInvalid) {
      setErrorMsg('Start time must be earlier than end time.');
      return;
    }
    if (capacityExceeded) {
      setErrorMsg(`Attendees (${attendeeCount}) exceed room capacity (${selectedRoom.capacity} seats).`);
      return;
    }
    if (title.trim().length < 3) {
      setErrorMsg('Event title must be at least 3 characters.');
      return;
    }
    if (purpose.trim().length < 3) {
      setErrorMsg('Please describe the purpose of the reservation (at least 3 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const startIso = new Date(`${date}T${startTime}:00+05:30`).toISOString();
      const endIso = new Date(`${date}T${endTime}:00+05:30`).toISOString();

      const res = await apiClient.createBooking({
        roomId: selectedRoom.id,
        title: title.trim(),
        purpose: purpose.trim(),
        bookingType,
        startTime: startIso,
        endTime: endIso,
        attendeeCount: Number(attendeeCount)
      });

      setCreatedBooking({
        booking: res.booking,
        message: res.message,
        calendarLinks: res.calendarLinks
      });
      onBookingSuccess(res.booking);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        setConflictData(err.conflict);
      } else {
        setErrorMsg(err.message || 'Unable to submit booking request.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdBooking) {
    const isPending = createdBooking.booking.status === 'Pending';
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-8 text-center space-y-5 shadow-sm">
        <div
          className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
            isPending ? 'bg-amber-100 text-amber-700' : 'bg-[#EAF7EF] text-[#218C65]'
          }`}
        >
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div>
          <span
            className={`inline-block text-[11px] font-bold px-3 py-0.5 rounded-full mb-2 ${
              isPending ? 'bg-amber-100 text-amber-800' : 'bg-[#EAF7EF] text-[#218C65]'
            }`}
          >
            Status: {createdBooking.booking.status}
          </span>
          <h2 className="text-xl font-bold text-[#163C32] dark:text-[#EAF7EF]">
            {isPending ? 'Booking Request Submitted' : 'Booking Confirmed'}
          </h2>
          <p className="text-xs text-[#64748B] mt-1">{createdBooking.message}</p>
        </div>

        <div className="bg-[#F3F7F4] dark:bg-[#0C1E19] rounded-xl p-4 text-left text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Room:</span>
            <span className="font-bold text-[#163C32] dark:text-[#EAF7EF]">{createdBooking.booking.roomName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Title / Type:</span>
            <span className="font-semibold">{createdBooking.booking.title} ({createdBooking.booking.bookingType})</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Date & Time:</span>
            <span className="font-semibold">{date} • {startTime} – {endTime}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Attendees:</span>
            <span className="font-semibold">{createdBooking.booking.attendeeCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Reference ID:</span>
            <span className="font-mono text-[#218C65]">{createdBooking.booking.id}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center">
          {createdBooking.calendarLinks?.googleCalendarUrl && (
            <a
              href={createdBooking.calendarLinks.googleCalendarUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 border border-[#218C65] text-[#218C65] rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-[#EAF7EF]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Add to Google Calendar</span>
            </a>
          )}
          <button
            onClick={onGoToMyBookings}
            className="px-5 py-2 bg-[#218C65] hover:bg-[#163C32] text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            View My Bookings
          </button>
          <button
            onClick={() => {
              setCreatedBooking(null);
              setTitle('');
              setPurpose('');
            }}
            className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#163C32] cursor-pointer"
          >
            Book Another Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">Book a Campus Room</h1>
        <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
          All reservations undergo server-side capacity, holiday, operational hours, and overlap verification.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-6 shadow-xs space-y-5"
      >
        {(errorMsg || conflictData) && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{conflictData ? 'Booking Conflict Rejected' : 'Validation Error'}</p>
                <p>{conflictData?.message || errorMsg}</p>
              </div>
            </div>
            {conflictData?.sisterRooms?.length > 0 && (
              <div className="pt-2 border-t border-red-200/70">
                <p className="font-semibold mb-1.5">Available Alternative Rooms:</p>
                <div className="flex flex-wrap gap-2">
                  {conflictData.sisterRooms.map((sr: any) => (
                    <button
                      key={sr.id}
                      type="button"
                      onClick={() => {
                        setRoomId(sr.id);
                        setConflictData(null);
                      }}
                      className="px-2.5 py-1 bg-white border border-red-300 rounded-lg text-[#163C32] font-semibold hover:bg-[#EAF7EF] cursor-pointer"
                    >
                      Switch to {sr.name} ({sr.capacity} seats)
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">Select Room *</label>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs font-medium"
              required
            >
              {operationalRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.roomNumber}) — {r.building} • {r.capacity} seats {r.requiresApproval ? '[Approval Required]' : '[Instant Confirm]'}
                </option>
              ))}
            </select>
            {selectedRoom && (
              <p className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-0.5">
                <Info className="w-3.5 h-3.5 text-[#218C65]" />
                <span>
                  Max Capacity: <strong>{selectedRoom.capacity}</strong> • Type: <strong>{selectedRoom.roomType}</strong> •{' '}
                  {selectedRoom.requiresApproval ? 'Admin approval required after submission' : 'Auto-approved immediately if available'}
                </span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Booking Date *</span>
            </label>
            <input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>Start *</span>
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
              <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                <span>End *</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">Booking Type *</label>
            <select
              value={bookingType}
              onChange={(e) => setBookingType(e.target.value as BookingType)}
              className="w-full px-3.5 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              {BOOKING_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Number of Attendees *</span>
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={attendeeCount}
              onChange={(e) => setAttendeeCount(Number(e.target.value))}
              className={`w-full px-3.5 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border rounded-xl text-xs ${
                capacityExceeded ? 'border-red-500' : 'border-[#E2EAE4] dark:border-[#1D453B]'
              }`}
              required
            />
            {capacityExceeded && (
              <p className="text-[11px] text-red-600 font-medium">
                Exceeds room capacity of {selectedRoom?.capacity} seats.
              </p>
            )}
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">Event / Meeting Title *</label>
            <input
              type="text"
              placeholder="e.g. CS301 Distributed Systems Tutorial"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              maxLength={140}
              className="w-full px-3.5 py-2.5 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
              required
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">Purpose & Requirements *</label>
            <textarea
              rows={3}
              placeholder="Describe the session purpose, speaker/course code, or setup requirements..."
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              minLength={3}
              maxLength={500}
              className="w-full px-3.5 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs resize-none"
              required
            />
          </div>
        </div>

        {/* Live Slot Feedback */}
        {selectedRoom && !timeInvalid && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              liveConflict
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-[#EAF7EF] border-[#DCEFE5] text-[#163C32]'
            }`}
          >
            {liveConflict ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Schedule conflict detected with <strong>{liveConflict.overlappingBooking.summary}</strong>. Choose another slot or room.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#218C65] shrink-0" />
                <span>
                  Slot appears clear in current schedule ({date}, {startTime} – {endTime}). Final lock verified atomically on submit.
                </span>
              </>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || capacityExceeded || timeInvalid}
            className="px-6 py-2.5 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <span>
              {isSubmitting
                ? 'Validating & Locking...'
                : selectedRoom?.requiresApproval
                ? 'Submit Booking Request'
                : 'Confirm Booking'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
