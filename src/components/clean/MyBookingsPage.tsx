import React, { useState, useMemo } from 'react';
import { Calendar, Clock, MapPin, AlertCircle, ExternalLink, Download, Users, Eye, X } from 'lucide-react';
import { Booking, Room } from '../../types';
import { apiClient } from '../../lib/apiClient';

interface MyBookingsPageProps {
  user: any;
  bookings: Booking[];
  rooms: Room[];
  onRefresh: () => void;
  onFindRooms: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

type BookingFilterTab = 'upcoming' | 'pending' | 'approved' | 'completed' | 'rejected' | 'cancelled';

export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({
  user,
  bookings,
  rooms,
  onRefresh,
  onFindRooms,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<BookingFilterTab>('upcoming');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelBooking, setConfirmCancelBooking] = useState<Booking | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<Booking | null>(null);

  const nowTime = Date.now();

  const userBookings = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.userId === user?.uid ||
        b.user_id === user?.uid ||
        (user?.email && b.creatorEmail?.toLowerCase() === user.email.toLowerCase())
    );
  }, [bookings, user]);

  const tabData = useMemo(() => {
    const upcoming: Booking[] = [];
    const pending: Booking[] = [];
    const approved: Booking[] = [];
    const completed: Booking[] = [];
    const rejected: Booking[] = [];
    const cancelled: Booking[] = [];

    for (const b of userBookings) {
      const endMs = new Date(b.endTime).getTime();
      const status = b.status;

      if (status === 'Cancelled') {
        cancelled.push(b);
      } else if (status === 'Rejected') {
        rejected.push(b);
      } else if (status === 'Completed' || (status === 'Approved' && !isNaN(endMs) && endMs < nowTime)) {
        completed.push({ ...b, status: 'Completed' });
      } else if (status === 'Pending') {
        pending.push(b);
        if (isNaN(endMs) || endMs >= nowTime) upcoming.push(b);
      } else if (status === 'Approved') {
        approved.push(b);
        upcoming.push(b);
      }
    }

    const byAsc = (a: Booking, b: Booking) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    const byDesc = (a: Booking, b: Booking) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime();

    upcoming.sort(byAsc);
    pending.sort(byAsc);
    approved.sort(byAsc);
    completed.sort(byDesc);
    rejected.sort(byDesc);
    cancelled.sort(byDesc);

    return { upcoming, pending, approved, completed, rejected, cancelled };
  }, [userBookings, nowTime]);

  const currentList = tabData[activeTab];

  const handleExecuteCancel = async () => {
    if (!confirmCancelBooking) return;
    setCancellingId(confirmCancelBooking.id);
    try {
      await apiClient.cancelBooking(confirmCancelBooking.id);
      setConfirmCancelBooking(null);
      onRefresh();
      onNotify?.('Booking cancelled and slot released.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to cancel booking.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const statusBadge = (status: Booking['status']) => {
    if (status === 'Approved') return 'bg-[#EAF7EF] text-[#218C65] border border-[#DCEFE5]';
    if (status === 'Pending') return 'bg-amber-50 text-amber-800 border border-amber-200';
    if (status === 'Rejected') return 'bg-red-50 text-red-700 border border-red-200';
    if (status === 'Completed') return 'bg-slate-100 text-slate-700 border border-slate-200';
    return 'bg-slate-100 text-slate-500 border border-slate-200';
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">My Bookings</h1>
        <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
          Track reservation requests, approval decisions, upcoming sessions, and booking history.
        </p>
      </div>

      {/* 6 Lifecycle Category Tabs */}
      <div role="tablist" aria-label="Booking status" className="flex overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-1.5 border-y sm:border border-[#E2EAE4] dark:border-[#1D453B] gap-1 bg-white dark:bg-[#132D26] py-1.5 sm:rounded-xl shadow-xs [scrollbar-width:none]">
        {[
          { id: 'upcoming' as const, label: 'Upcoming', count: tabData.upcoming.length },
          { id: 'pending' as const, label: 'Pending', count: tabData.pending.length },
          { id: 'approved' as const, label: 'Approved', count: tabData.approved.length },
          { id: 'completed' as const, label: 'Completed', count: tabData.completed.length },
          { id: 'rejected' as const, label: 'Rejected', count: tabData.rejected.length },
          { id: 'cancelled' as const, label: 'Cancelled', count: tabData.cancelled.length }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 sm:flex-1 whitespace-nowrap py-2 px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                isActive
                  ? 'bg-[#218C65] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#163C32] hover:bg-[#EAF7EF]/50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 rounded-full font-bold ${
                  isActive ? 'bg-[#163C32] text-white' : 'bg-[#EAF7EF] text-[#218C65]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      <div className="space-y-3.5">
        {currentList.map((booking) => {
          const roomObj = rooms.find((r) => r.id === booking.roomId);
          const roomName = booking.roomName || roomObj?.name || 'Campus Room';
          const building = booking.roomBuilding || roomObj?.building || 'Campus';
          const canCancel =
            (booking.status === 'Pending' || booking.status === 'Approved') &&
            new Date(booking.endTime).getTime() >= nowTime;

          return (
            <div
              key={booking.id}
              className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-base">{roomName}</h3>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${statusBadge(booking.status)}`}>
                    {booking.status}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F3F7F4] text-[#64748B]">
                    {booking.bookingType}
                  </span>
                </div>

                <p className="text-xs font-semibold text-[#1F2937] dark:text-[#F3F7F4]">
                  {booking.title || booking.summary}
                </p>

                {booking.status === 'Rejected' && booking.rejectionReason && (
                  <p className="text-xs text-red-700 bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-200">
                    <strong>Rejection reason:</strong> {booking.rejectionReason}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] pt-1">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
                    {new Date(`${booking.date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#218C65]" />
                    {new Date(booking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                    {new Date(booking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#218C65]" />
                    {booking.attendeeCount} attendees
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {building}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setDetailsBooking(booking)}
                  className="p-2 border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#64748B] hover:text-[#218C65] cursor-pointer"
                  title="View Details"
                  aria-label="View Details"
                >
                  <Eye className="w-4 h-4" />
                </button>

                {booking.status === 'Approved' && booking.googleCalendarUrl && (
                  <a
                    href={booking.googleCalendarUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#64748B] hover:text-[#218C65]"
                    title="Add to Google Calendar"
                    aria-label="Add to Google Calendar"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                {booking.icsDownloadUrl && booking.status === 'Approved' && (
                  <a
                    href={booking.icsDownloadUrl}
                    className="p-2 border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#64748B] hover:text-[#218C65]"
                    title="Download .ics Calendar Invite"
                    aria-label="Download .ics Calendar Invite"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}

                {canCancel && (
                  <button
                    onClick={() => setConfirmCancelBooking(booking)}
                    disabled={cancellingId === booking.id}
                    className="px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 rounded-xl cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {currentList.length === 0 && (
          <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-12 text-center space-y-3">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-semibold text-[#163C32] dark:text-slate-100">No {activeTab} bookings</h3>
            <p className="text-xs text-[#64748B] max-w-xs mx-auto">
              You have no reservations in the &ldquo;{activeTab}&rdquo; category right now.
            </p>
            {activeTab === 'upcoming' && (
              <button
                onClick={onFindRooms}
                className="mt-2 px-4 py-2 bg-[#218C65] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Find a Room
              </button>
            )}
          </div>
        )}
      </div>

      {/* Cancel Confirmation */}
      {confirmCancelBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-200">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-semibold">Cancel this reservation?</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Cancelling <strong>{confirmCancelBooking.title}</strong> in{' '}
                <strong>{confirmCancelBooking.roomName}</strong> frees the slot immediately for other campus users.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmCancelBooking(null)}
                className="flex-1 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer"
              >
                Keep
              </button>
              <button
                onClick={handleExecuteCancel}
                disabled={Boolean(cancellingId)}
                className="flex-1 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
              >
                {cancellingId ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {detailsBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${statusBadge(detailsBooking.status)}`}>
                  {detailsBooking.status}
                </span>
                <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1.5">
                  {detailsBooking.title}
                </h3>
              </div>
              <button onClick={() => setDetailsBooking(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#F3F7F4] dark:bg-[#0C1E19] rounded-xl p-4 text-xs space-y-2">
              <p><strong>Room:</strong> {detailsBooking.roomName} ({detailsBooking.roomBuilding})</p>
              <p><strong>Type:</strong> {detailsBooking.bookingType}</p>
              <p><strong>Date:</strong> {detailsBooking.date}</p>
              <p>
                <strong>Window:</strong>{' '}
                {new Date(detailsBooking.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                {new Date(detailsBooking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p><strong>Attendees:</strong> {detailsBooking.attendeeCount}</p>
              <p><strong>Purpose:</strong> {detailsBooking.purpose}</p>
              {detailsBooking.reviewedBy && <p><strong>Reviewed By:</strong> {detailsBooking.reviewedBy}</p>}
              {detailsBooking.rejectionReason && (
                <p className="text-red-700"><strong>Rejection Reason:</strong> {detailsBooking.rejectionReason}</p>
              )}
              <p className="font-mono text-[11px] text-[#64748B]">Booking ID: {detailsBooking.id}</p>
            </div>
            <button
              onClick={() => setDetailsBooking(null)}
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
