import React, { useState, useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, ExternalLink, Users } from 'lucide-react';
import { Room, BookingType } from '../../types';
import { apiClient, ApiError } from '../../lib/apiClient';

interface SimpleBookingModalProps {
  room: Room | null;
  initialSlot?: {
    date: string;
    startTime: string;
    endTime: string;
  };
  user: any;
  isOpen: boolean;
  onClose: () => void;
  onBookingSuccess: (newBooking: any) => void;
  onSelectAlternativeRoom?: (altRoom: Room) => void;
  allRooms?: Room[];
}

const BOOKING_TYPES: BookingType[] = ['Academic', 'Meeting', 'Seminar', 'Workshop', 'Event', 'Research'];

export const SimpleBookingModal: React.FC<SimpleBookingModalProps> = ({
  room,
  initialSlot,
  isOpen,
  onClose,
  onBookingSuccess,
  onSelectAlternativeRoom,
  allRooms = []
}) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const [date, setDate] = useState(initialSlot?.date || todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');
  const [bookingType, setBookingType] = useState<BookingType>('Academic');
  const [attendeeCount, setAttendeeCount] = useState(10);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictData, setConflictData] = useState<any | null>(null);
  const [successBooking, setSuccessBooking] = useState<any | null>(null);

  useEffect(() => {
    if (initialSlot) {
      setDate(initialSlot.date || todayStr);
      const sTime = initialSlot.startTime?.includes('T') ? initialSlot.startTime.slice(11, 16) : initialSlot.startTime;
      const eTime = initialSlot.endTime?.includes('T') ? initialSlot.endTime.slice(11, 16) : initialSlot.endTime;
      if (sTime) setStartTime(sTime);
      if (eTime) setEndTime(eTime);
    }
    setErrorMsg(null);
    setConflictData(null);
    setSuccessBooking(null);
  }, [room?.id, initialSlot, isOpen, todayStr]);

  if (!isOpen || !room) return null;

  const capacityExceeded = attendeeCount > room.capacity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConflictData(null);

    if (title.trim().length < 3) {
      setErrorMsg('Event title must be at least 3 characters.');
      return;
    }
    if (purpose.trim().length < 3) {
      setErrorMsg('Please enter a brief purpose (at least 3 characters).');
      return;
    }
    if (startTime >= endTime) {
      setErrorMsg('Start time must precede end time.');
      return;
    }
    if (capacityExceeded) {
      setErrorMsg(`Attendee count (${attendeeCount}) exceeds room capacity (${room.capacity}).`);
      return;
    }

    setIsSubmitting(true);
    try {
      const startIso = new Date(`${date}T${startTime}:00+05:30`).toISOString();
      const endIso = new Date(`${date}T${endTime}:00+05:30`).toISOString();

      const data = await apiClient.createBooking({
        roomId: room.id,
        title: title.trim(),
        purpose: purpose.trim(),
        bookingType,
        startTime: startIso,
        endTime: endIso,
        attendeeCount: Number(attendeeCount)
      });

      setSuccessBooking(data.booking);
      onBookingSuccess(data.booking);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        setConflictData(err.conflict);
      } else {
        setErrorMsg(err.message || 'Could not complete reservation.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setPurpose('');
    setErrorMsg(null);
    setConflictData(null);
    setSuccessBooking(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#163C32]/40 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#132D26] rounded-3xl border border-[#E2EAE4] dark:border-[#1D453B] max-w-lg w-full shadow-xl overflow-hidden">
        <div className="p-5 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">
              {successBooking
                ? successBooking.status === 'Pending'
                  ? 'Request Submitted (Pending Approval)'
                  : 'Booking Confirmed'
                : `Reserve ${room.name}`}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {room.building} • {room.capacity} seats • {room.requiresApproval ? 'Admin approval required' : 'Instant confirm'}
            </p>
          </div>
          <button onClick={resetForm} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {successBooking ? (
            <div className="text-center space-y-4">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${
                  successBooking.status === 'Pending'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-[#EAF7EF] text-[#218C65]'
                }`}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">
                  {successBooking.status === 'Pending'
                    ? 'Your request has been sent for administrator approval.'
                    : 'Your room reservation is confirmed.'}
                </h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Status: <strong>{successBooking.status}</strong> • ID: <span className="font-mono">{successBooking.id}</span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <a
                  href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${date.replace(/-/g, '')}T${startTime.replace(/:/g, '')}00/${date.replace(/-/g, '')}T${endTime.replace(/:/g, '')}00&details=${encodeURIComponent(purpose)}&location=${encodeURIComponent(room.name)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 px-3 border border-[#218C65] rounded-xl text-xs font-semibold text-[#218C65] flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Google Calendar</span>
                </a>
                <button
                  onClick={resetForm}
                  className="flex-1 py-2 px-3 bg-[#218C65] hover:bg-[#163C32] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {conflictData && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-800">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Time slot conflict</p>
                      <p>{conflictData.message}</p>
                    </div>
                  </div>
                  {conflictData.sisterRooms?.length > 0 && (
                    <div className="pt-2 border-t border-amber-200 flex flex-wrap gap-1.5">
                      {conflictData.sisterRooms.map((sr: any) => {
                        const matched = allRooms.find((r) => r.id === sr.id);
                        return (
                          <button
                            key={sr.id}
                            type="button"
                            onClick={() => {
                              if (matched && onSelectAlternativeRoom) {
                                onSelectAlternativeRoom(matched);
                                setConflictData(null);
                              }
                            }}
                            className="px-2 py-1 bg-white border border-amber-300 rounded-lg text-[11px] font-semibold text-[#163C32] cursor-pointer"
                          >
                            Switch to {sr.name} ({sr.capacity})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Date</label>
                  <input
                    type="date"
                    value={date}
                    min={todayStr}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Start</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">End</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Booking Type</label>
                  <select
                    value={bookingType}
                    onChange={(e) => setBookingType(e.target.value as BookingType)}
                    className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                  >
                    {BOOKING_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#218C65]" />
                    <span>Attendees (max {room.capacity})</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={attendeeCount}
                    onChange={(e) => setAttendeeCount(Number(e.target.value))}
                    className={`w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border rounded-xl text-xs ${
                      capacityExceeded ? 'border-red-500' : 'border-[#E2EAE4] dark:border-[#1D453B]'
                    }`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Event Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Department Research Seminar"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Purpose *</label>
                <textarea
                  rows={2}
                  placeholder="Describe the session purpose..."
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs resize-none"
                  required
                />
              </div>

              <div className="pt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex justify-end gap-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-xs font-semibold text-[#64748B] cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || capacityExceeded}
                  className="px-5 py-2 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {isSubmitting ? 'Submitting...' : room.requiresApproval ? 'Request Approval' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
