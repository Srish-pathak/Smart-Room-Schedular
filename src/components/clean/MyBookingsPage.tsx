import React, { useState, useMemo } from 'react';
import { Calendar, Clock, MapPin, XCircle, AlertCircle, CheckCircle2, ExternalLink, Download } from 'lucide-react';
import { Booking, Room } from '../../types';
import { bookingsAPI } from '../../lib/api';

interface MyBookingsPageProps {
  user: any;
  bookings: Booking[];
  rooms: Room[];
  onRefresh: () => void;
  onFindRooms: () => void;
}

export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({
  user,
  bookings,
  rooms,
  onRefresh,
  onFindRooms
}) => {
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelBooking, setConfirmCancelBooking] = useState<Booking | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const nowTime = new Date().getTime();

  const userBookings = useMemo(() => {
    return bookings.filter(b => 
      b.userId === user?.uid || 
      b.user_id === user?.uid || 
      b.creatorEmail?.toLowerCase() === user?.email?.toLowerCase() ||
      b.creator_email?.toLowerCase() === user?.email?.toLowerCase()
    );
  }, [bookings, user]);

  const tabData = useMemo(() => {
    const upcoming: Booking[] = [];
    const past: Booking[] = [];
    const cancelled: Booking[] = [];

    for (const b of userBookings) {
      const isCancelled = b.status === 'Rejected' || (b.status as any) === 'cancelled';
      if (isCancelled) {
        cancelled.push(b);
        continue;
      }

      const endMs = new Date(b.endTime || b.end_time || b.date || '').getTime();
      if (!isNaN(endMs) && endMs < nowTime) {
        past.push(b);
      } else {
        upcoming.push(b);
      }
    }

    upcoming.sort((a, b) => new Date(a.startTime || '').getTime() - new Date(b.startTime || '').getTime());
    past.sort((a, b) => new Date(b.startTime || '').getTime() - new Date(a.startTime || '').getTime());
    cancelled.sort((a, b) => new Date(b.startTime || '').getTime() - new Date(a.startTime || '').getTime());

    return { upcoming, past, cancelled };
  }, [userBookings, nowTime]);

  const currentList = tabData[activeTab];

  const handleExecuteCancel = async () => {
    if (!confirmCancelBooking) return;
    setCancellingId(confirmCancelBooking.id);
    try {
      const res = await fetch(`/api/v1/bookings/${confirmCancelBooking.id}/cancel`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${btoa(JSON.stringify(user || {}))}`
        }
      });

      if (!res.ok) {
        await bookingsAPI.delete(confirmCancelBooking.id);
      }

      setConfirmCancelBooking(null);
      onRefresh();
    } catch (err) {
      console.error('Failed to cancel booking:', err);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">My Bookings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">Manage your active reservations and past booking history.</p>
      </div>

      {/* 3 Simple Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl shadow-xs transition-colors">
        {[
          { id: 'upcoming' as const, label: 'Upcoming', count: tabData.upcoming.length },
          { id: 'past' as const, label: 'Past', count: tabData.past.length },
          { id: 'cancelled' as const, label: 'Cancelled', count: tabData.cancelled.length }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#218C65] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-[#E5F4EC]/50 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                isActive ? 'bg-[#163C32] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      <div className="space-y-3.5">
        {currentList.map((booking) => {
          const roomObj = rooms.find(r => r.id === booking.roomId || r.id === booking.room_id || r.name === booking.roomName);
          const roomName = booking.roomName || booking.room_name || roomObj?.name || 'Campus Room';
          const building = roomObj?.building || 'Main Campus';
          const isEligibleForCancel = activeTab === 'upcoming';

          const formattedDate = booking.date || (booking.startTime ? new Date(booking.startTime).toLocaleDateString() : 'Scheduled');
          const formattedTime = booking.startTime 
            ? `${new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date(booking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : 'Slot Reserved';

          return (
            <div
              key={booking.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base">{roomName}</h3>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    (booking.status as any) === 'cancelled' || booking.status === 'Rejected'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      : activeTab === 'past'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  }`}>
                    {(booking.status as any) === 'cancelled' || booking.status === 'Rejected' ? 'Cancelled' : activeTab === 'past' ? 'Completed' : 'Confirmed'}
                  </span>
                </div>

                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {booking.summary || booking.purpose || 'Reserved Room Session'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#218C65] dark:text-[#48B987]" />
                    <span>{formattedDate}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#218C65] dark:text-[#48B987]" />
                    <span>{formattedTime}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{building}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 shrink-0">
                {activeTab === 'upcoming' && (
                  <a
                    href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(booking.summary || 'Room Booking')}&dates=${(booking.startTime || '').replace(/[-:]/g, '').slice(0, 15)}Z/${(booking.endTime || '').replace(/[-:]/g, '').slice(0, 15)}Z&location=${encodeURIComponent(roomName)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 text-slate-500 dark:text-slate-400 hover:text-[#218C65] dark:hover:text-[#48B987] hover:bg-[#E5F4EC]/60 dark:hover:bg-slate-800 rounded-lg transition-colors border border-[#DCE8E1] dark:border-slate-700 bg-white dark:bg-slate-800"
                    title="Add to Google Calendar"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                {isEligibleForCancel && (
                  <button
                    onClick={() => setConfirmCancelBooking(booking)}
                    disabled={cancellingId === booking.id}
                    className="px-3.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {currentList.length === 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#DCE8E1] dark:border-slate-800 p-12 text-center space-y-3 transition-colors">
            <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">No {activeTab} bookings</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              {activeTab === 'upcoming'
                ? "You don't have any upcoming reservations scheduled."
                : `You don't have any ${activeTab} reservations in your history.`}
            </p>
            {activeTab === 'upcoming' && (
              <button
                onClick={onFindRooms}
                className="mt-2 px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                Find a Room
              </button>
            )}
          </div>
        )}
      </div>

      {/* Cancel Confirmation Dialog */}
      {confirmCancelBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto border border-red-200 dark:border-red-800">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Cancel this reservation?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to cancel your reservation for <strong>{confirmCancelBooking.roomName || 'this room'}</strong>? The time slot will immediately become available to others.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmCancelBooking(null)}
                className="flex-1 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                onClick={handleExecuteCancel}
                disabled={Boolean(cancellingId)}
                className="flex-1 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                {cancellingId ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
