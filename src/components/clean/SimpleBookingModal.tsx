import React, { useState } from 'react';
import { X, Calendar, Clock, AlertCircle, CheckCircle2, Building, ExternalLink, Download, ArrowRight } from 'lucide-react';
import { Room } from '../../types';
import { bookingsAPI } from '../../lib/api';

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

export const SimpleBookingModal: React.FC<SimpleBookingModalProps> = ({
  room,
  initialSlot,
  user,
  isOpen,
  onClose,
  onBookingSuccess,
  onSelectAlternativeRoom,
  allRooms = []
}) => {
  if (!isOpen || !room) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  const defaultDate = initialSlot?.date || todayStr;
  const defaultStartTime = initialSlot?.startTime ? initialSlot.startTime.slice(11, 16) : '10:00';
  const defaultEndTime = initialSlot?.endTime ? initialSlot.endTime.slice(11, 16) : '11:00';

  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [endTime, setEndTime] = useState(defaultEndTime);
  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictData, setConflictData] = useState<any | null>(null);
  const [successBooking, setSuccessBooking] = useState<any | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a meeting title.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setConflictData(null);

    const startIso = `${date}T${startTime}:00`;
    const endIso = `${date}T${endTime}:00`;

    if (new Date(startIso).getTime() >= new Date(endIso).getTime()) {
      setErrorMsg('Start time must precede end time.');
      setIsSubmitting(false);
      return;
    }

    try {
      // 1. Try atomic REST API first
      const res = await fetch('/api/v1/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${btoa(JSON.stringify(user || {}))}`
        },
        body: JSON.stringify({
          roomId: room.id,
          title: title.trim(),
          purpose: purpose.trim() || 'Academic Meeting',
          startTime: new Date(startIso).toISOString(),
          endTime: new Date(endIso).toISOString()
        })
      });

      if (res.status === 201) {
        const data = await res.json();
        setSuccessBooking(data.booking);
        onBookingSuccess(data.booking);
        return;
      }

      if (res.status === 409) {
        const conflict = await res.json();
        setConflictData(conflict);
        return;
      }

      // If backend REST returned another error or 404, fallback to client firestore atomic transaction
      const firestoreResult = await bookingsAPI.create({
        roomId: room.id,
        roomName: room.name,
        date,
        startTime: startIso,
        endTime: endIso,
        summary: title.trim(),
        purpose: purpose.trim(),
        creatorName: user?.fullName || user?.name || 'User',
        creatorEmail: user?.email || 'user@university.edu',
        status: 'Approved'
      });

      setSuccessBooking(firestoreResult);
      onBookingSuccess(firestoreResult);
    } catch (err: any) {
      if (err.status === 409 || err.conflict) {
        setConflictData(err.conflict);
      } else {
        setErrorMsg(err.message || 'Could not complete reservation. Please try again.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {successBooking ? 'Booking Confirmed' : `Reserve ${room.name}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {room.building || 'Main Campus'} • {room.capacity} seats capacity
            </p>
          </div>
          <button
            onClick={resetForm}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {successBooking ? (
            /* ================= Success Confirmation View ================= */
            <div className="text-center space-y-4 py-2">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900">Your room has been booked successfully.</h3>
                <p className="text-xs text-slate-500 mt-1">A confirmation has been recorded in the schedule matrix.</p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">Room:</span>
                  <span className="font-semibold text-slate-900">{room.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date:</span>
                  <span className="font-semibold text-slate-900">{date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Time:</span>
                  <span className="font-semibold text-slate-900">{startTime} - {endTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Booking ID:</span>
                  <span className="font-mono text-slate-800 font-semibold">{successBooking.id}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <a
                  href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${date.replace(/-/g, '')}T${startTime.replace(/:/g, '')}00Z/${date.replace(/-/g, '')}T${endTime.replace(/:/g, '')}00Z&details=${encodeURIComponent(purpose || 'Campus Room Booking')}&location=${encodeURIComponent(room.name)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                  <span>Google Calendar</span>
                </a>
                <button
                  onClick={resetForm}
                  className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* ================= Booking Input Form ================= */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Conflict Alert */}
              {conflictData && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-800">
                      <p className="font-semibold">This room is already reserved for the selected time.</p>
                      <p className="text-[11px] mt-0.5 text-amber-700">
                        {conflictData.message || 'Please select an alternative time or one of the sister rooms below.'}
                      </p>
                    </div>
                  </div>

                  {conflictData.sisterRooms && conflictData.sisterRooms.length > 0 && (
                    <div className="pt-2 border-t border-amber-200/60">
                      <p className="text-[11px] font-semibold text-amber-900 mb-1.5">Alternative Available Rooms:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {conflictData.sisterRooms.map((sr: any) => {
                          const matched = allRooms.find(r => r.id === sr.id);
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
                              className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg text-xs font-medium text-amber-900 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <span>{sr.name}</span>
                              <span className="text-[10px] text-amber-600">({sr.capacity} seats)</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* General Error */}
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Date & Time Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    value={date}
                    min={todayStr}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    required
                  />
                </div>
              </div>

              {/* Meeting Title */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Meeting Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. AI Research Group Colloquium"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  required
                />
              </div>

              {/* Purpose (Optional) */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Purpose <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Weekly departmental sprint and slide review"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Checking slot...</span>
                    </>
                  ) : (
                    <span>Confirm Booking</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
