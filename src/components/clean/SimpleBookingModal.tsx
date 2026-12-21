import React, { useState, useEffect, useRef, useId } from 'react';
import { X, AlertCircle, CheckCircle2, ExternalLink, Users, Clock, Loader2, CalendarDays, MapPin } from 'lucide-react';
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
const DURATION_PRESETS = [30, 60, 90, 120];
const TITLE_MAX = 140;
const CAMPUS_OFFSET = '+05:30';

const pad = (n: number) => String(n).padStart(2, '0');
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const fromMinutes = (mins: number) => `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
const formatDuration = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} hr ${m} min`;
  if (h) return `${h} hr`;
  return `${m} min`;
};
const formatTime12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
const formatDateLong = (yyyyMmDd: string) =>
  new Date(`${yyyyMmDd}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
/** Google Calendar wants UTC basic format: 20300101T050000Z */
const toGoogleUtc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const inputClass =
  'w-full px-3 py-2.5 bg-[#F3F7F4] dark:bg-[#0C1E19] border rounded-xl text-base sm:text-sm text-[#1F2937] dark:text-[#F7FAF8] ' +
  'focus:outline-none focus:ring-2 focus:ring-[#218C65]/40 focus:border-[#218C65] transition-colors';
const okBorder = 'border-[#E2EAE4] dark:border-[#1D453B]';
const errBorder = 'border-red-500';

export const SimpleBookingModal: React.FC<SimpleBookingModalProps> = ({
  room,
  initialSlot,
  isOpen,
  onClose,
  onBookingSuccess,
  onSelectAlternativeRoom,
  allRooms = []
}) => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const ids = useId();
  const titleInputRef = useRef<HTMLInputElement>(null);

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
    if (room) setAttendeeCount((c) => Math.min(Math.max(c, 1), room.capacity));
    setErrorMsg(null);
    setConflictData(null);
    setSuccessBooking(null);
  }, [room?.id, initialSlot, isOpen, todayStr]);

  // Keyboard & scroll handling while the dialog is open.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) handleClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => titleInputRef.current?.focus(), 50);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isSubmitting]);

  if (!isOpen || !room) return null;

  const durationMins = toMinutes(endTime) - toMinutes(startTime);
  const timeInvalid = durationMins <= 0;
  const isPastStart = date === todayStr && toMinutes(startTime) < now.getHours() * 60 + now.getMinutes();
  const capacityExceeded = attendeeCount > room.capacity;
  const attendeesInvalid = !Number.isFinite(attendeeCount) || attendeeCount < 1;

  const applyDuration = (mins: number) => {
    setEndTime(fromMinutes(Math.min(toMinutes(startTime) + mins, 23 * 60 + 59)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConflictData(null);

    if (timeInvalid) return setErrorMsg('End time must be after the start time.');
    if (isPastStart) return setErrorMsg('This start time has already passed. Please pick a later time.');
    if (capacityExceeded) return setErrorMsg(`This room fits up to ${room.capacity} people.`);
    if (attendeesInvalid) return setErrorMsg('Please enter at least 1 attendee.');
    if (title.trim().length < 3) {
      titleInputRef.current?.focus();
      return setErrorMsg('Please give your event a title (at least 3 characters).');
    }
    if (purpose.trim().length < 3) return setErrorMsg('Please add a short purpose (at least 3 characters).');

    setIsSubmitting(true);
    try {
      const startIso = new Date(`${date}T${startTime}:00${CAMPUS_OFFSET}`).toISOString();
      const endIso = new Date(`${date}T${endTime}:00${CAMPUS_OFFSET}`).toISOString();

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
        setErrorMsg(err?.message || 'We could not complete your booking. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  function handleClose() {
    setTitle('');
    setPurpose('');
    setErrorMsg(null);
    setConflictData(null);
    setSuccessBooking(null);
    onClose();
  }

  const isPending = successBooking?.status === 'Pending';
  const headingId = `${ids}-heading`;
  const calendarUrl = successBooking
    ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
        successBooking.title || title
      )}&dates=${toGoogleUtc(successBooking.startTime)}/${toGoogleUtc(successBooking.endTime)}&details=${encodeURIComponent(
        successBooking.purpose || purpose
      )}&location=${encodeURIComponent(`${room.name}, ${room.building}`)}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#163C32]/40 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="bg-white dark:bg-[#132D26] rounded-t-3xl sm:rounded-3xl border border-[#E2EAE4] dark:border-[#1D453B] max-w-lg w-full shadow-xl flex flex-col max-h-[92vh]"
      >
        <div className="p-5 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id={headingId} className="text-lg font-bold text-[#163C32] dark:text-[#EAF7EF] truncate">
              {successBooking ? (isPending ? 'Request sent' : 'Booking confirmed') : `Book ${room.name}`}
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {room.building}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {room.capacity} seats
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  room.requiresApproval
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                    : 'bg-[#EAF7EF] text-[#1B7353] dark:bg-[#163C32] dark:text-[#7FD8AE]'
                }`}
              >
                {room.requiresApproval ? 'Needs admin approval' : 'Instant confirmation'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="p-2 -m-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-[#1D453B] rounded-lg cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          {successBooking ? (
            <div className="text-center space-y-5" role="status">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
                  isPending ? 'bg-amber-100 text-amber-700' : 'bg-[#EAF7EF] text-[#218C65]'
                }`}
              >
                {isPending ? <Clock className="w-7 h-7" /> : <CheckCircle2 className="w-7 h-7" />}
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">
                  {isPending
                    ? 'Your request is waiting for admin approval.'
                    : 'You’re all set! The room is reserved for you.'}
                </h3>
                {isPending && (
                  <p className="text-sm text-[#64748B]">You can track its status under “My Bookings”.</p>
                )}
              </div>

              <dl className="text-left text-sm bg-[#F3F7F4] dark:bg-[#0C1E19] rounded-2xl p-4 space-y-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Event</dt>
                  <dd className="font-semibold text-right">{successBooking.title}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">When</dt>
                  <dd className="font-semibold text-right">
                    {formatDateLong(date)}, {formatTime12(startTime)} – {formatTime12(endTime)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Room</dt>
                  <dd className="font-semibold text-right">{room.name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Reference</dt>
                  <dd className="font-mono text-xs text-right break-all">{successBooking.id}</dd>
                </div>
              </dl>

              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2.5 px-3 border border-[#218C65] rounded-xl text-sm font-semibold text-[#218C65] hover:bg-[#EAF7EF] dark:hover:bg-[#163C32] flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Add to Google Calendar</span>
                </a>
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 px-3 bg-[#218C65] hover:bg-[#163C32] text-white rounded-xl text-sm font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {conflictData && (
                <div role="alert" className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-sm text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold">This time is already taken</p>
                      <p>{conflictData.message}</p>
                    </div>
                  </div>
                  {conflictData.nextAvailableSlot?.startTime && (
                    <p className="text-xs">
                      Next free slot in this room starts at{' '}
                      <strong>
                        {new Date(conflictData.nextAvailableSlot.startTime).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: 'Asia/Kolkata'
                        })}
                      </strong>
                      .
                    </p>
                  )}
                  {conflictData.sisterRooms?.length > 0 && onSelectAlternativeRoom && (
                    <div className="pt-2 border-t border-amber-200">
                      <p className="text-xs font-semibold mb-1.5">Similar rooms free at this time:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {conflictData.sisterRooms.map((sr: any) => {
                          const matched = allRooms.find((r) => r.id === sr.id);
                          if (!matched) return null;
                          return (
                            <button
                              key={sr.id}
                              type="button"
                              onClick={() => {
                                onSelectAlternativeRoom(matched);
                                setConflictData(null);
                              }}
                              className="px-2.5 py-1.5 bg-white border border-amber-300 hover:border-[#218C65] rounded-lg text-xs font-semibold text-[#163C32] cursor-pointer"
                            >
                              {sr.name} · {sr.capacity} seats
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5 mb-1">
                  <CalendarDays className="w-4 h-4 text-[#218C65]" aria-hidden="true" />
                  When
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="col-span-2 sm:col-span-1 space-y-1">
                    <label htmlFor={`${ids}-date`} className="text-xs font-medium text-[#64748B]">Date</label>
                    <input
                      id={`${ids}-date`}
                      type="date"
                      value={date}
                      min={todayStr}
                      onChange={(e) => setDate(e.target.value)}
                      className={`${inputClass} ${okBorder}`}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`${ids}-start`} className="text-xs font-medium text-[#64748B]">Start</label>
                    <input
                      id={`${ids}-start`}
                      type="time"
                      step={300}
                      value={startTime}
                      onChange={(e) => {
                        const next = e.target.value;
                        // Keep the same duration when the start time moves.
                        if (durationMins > 0 && next) {
                          setEndTime(fromMinutes(Math.min(toMinutes(next) + durationMins, 23 * 60 + 59)));
                        }
                        setStartTime(next);
                      }}
                      className={`${inputClass} ${isPastStart ? errBorder : okBorder}`}
                      aria-invalid={isPastStart}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`${ids}-end`} className="text-xs font-medium text-[#64748B]">End</label>
                    <input
                      id={`${ids}-end`}
                      type="time"
                      step={300}
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className={`${inputClass} ${timeInvalid ? errBorder : okBorder}`}
                      aria-invalid={timeInvalid}
                      aria-describedby={`${ids}-duration`}
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#64748B] mr-1">Quick length:</span>
                  {DURATION_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => applyDuration(m)}
                      aria-pressed={durationMins === m}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        durationMins === m
                          ? 'bg-[#218C65] border-[#218C65] text-white'
                          : 'border-[#E2EAE4] dark:border-[#1D453B] text-[#163C32] dark:text-[#EAF7EF] hover:border-[#218C65]'
                      }`}
                    >
                      {formatDuration(m)}
                    </button>
                  ))}
                </div>

                <p
                  id={`${ids}-duration`}
                  aria-live="polite"
                  className={`text-xs ${timeInvalid || isPastStart ? 'text-red-600' : 'text-[#64748B]'}`}
                >
                  {timeInvalid
                    ? 'End time must be after the start time.'
                    : isPastStart
                      ? 'This start time has already passed today.'
                      : `${formatDuration(durationMins)} · times are in IST`}
                </p>
              </fieldset>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between">
                  <label htmlFor={`${ids}-title`} className="text-sm font-semibold text-[#163C32] dark:text-[#EAF7EF]">
                    Event title <span className="text-red-600" aria-hidden="true">*</span>
                  </label>
                  <span className="text-xs text-[#94A3B8]">{title.length}/{TITLE_MAX}</span>
                </div>
                <input
                  id={`${ids}-title`}
                  ref={titleInputRef}
                  type="text"
                  maxLength={TITLE_MAX}
                  placeholder="e.g. Department Research Seminar"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={`${inputClass} ${okBorder}`}
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor={`${ids}-purpose`} className="text-sm font-semibold text-[#163C32] dark:text-[#EAF7EF]">
                  Purpose <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <textarea
                  id={`${ids}-purpose`}
                  rows={2}
                  maxLength={500}
                  placeholder="What is this session for?"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className={`${inputClass} ${okBorder} resize-none`}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor={`${ids}-type`} className="text-sm font-semibold text-[#163C32] dark:text-[#EAF7EF]">
                    Type
                  </label>
                  <select
                    id={`${ids}-type`}
                    value={bookingType}
                    onChange={(e) => setBookingType(e.target.value as BookingType)}
                    className={`${inputClass} ${okBorder}`}
                  >
                    {BOOKING_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`${ids}-attendees`} className="text-sm font-semibold text-[#163C32] dark:text-[#EAF7EF]">
                    Attendees
                  </label>
                  <input
                    id={`${ids}-attendees`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={room.capacity}
                    value={Number.isFinite(attendeeCount) ? attendeeCount : ''}
                    onChange={(e) => setAttendeeCount(e.target.value === '' ? NaN : Number(e.target.value))}
                    className={`${inputClass} ${capacityExceeded || attendeesInvalid ? errBorder : okBorder}`}
                    aria-invalid={capacityExceeded || attendeesInvalid}
                    aria-describedby={`${ids}-cap`}
                    required
                  />
                  <p id={`${ids}-cap`} className={`text-xs ${capacityExceeded ? 'text-red-600' : 'text-[#64748B]'}`}>
                    {capacityExceeded ? `Too many — this room fits ${room.capacity}.` : `Up to ${room.capacity} people`}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E2EAE4] dark:border-[#1D453B] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 text-sm font-semibold text-[#64748B] hover:text-[#163C32] rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || capacityExceeded || timeInvalid}
                  className="px-5 py-2.5 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {isSubmitting
                    ? 'Booking…'
                    : room.requiresApproval
                      ? 'Send for approval'
                      : 'Confirm booking'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
