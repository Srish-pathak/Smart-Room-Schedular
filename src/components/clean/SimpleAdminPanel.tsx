import React, { useState } from 'react';
import { Building, Calendar, Users, Wrench, Plus, CheckCircle2, AlertTriangle, X, Power, PowerOff } from 'lucide-react';
import { Room, Booking } from '../../types';
import { roomsAPI, bookingsAPI } from '../../lib/api';

interface SimpleAdminPanelProps {
  rooms: Room[];
  bookings: Booking[];
  onRefresh: () => void;
}

export const SimpleAdminPanel: React.FC<SimpleAdminPanelProps> = ({
  rooms,
  bookings,
  onRefresh
}) => {
  const [activeSection, setActiveSection] = useState<'overview' | 'rooms' | 'bookings'>('overview');
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [togglingRoomId, setTogglingRoomId] = useState<string | null>(null);

  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomBuilding, setNewRoomBuilding] = useState('');
  const [newRoomCapacity, setNewRoomCapacity] = useState(30);
  const [newRoomAmenities, setNewRoomAmenities] = useState('Projector, AC, High-Speed Wi-Fi');

  const totalRooms = rooms.length;
  const activeRooms = rooms.filter(r => r.status === 'available' || !r.status).length;
  const totalBookings = bookings.length;
  const confirmedBookings = bookings.filter(b => b.status === 'Approved' || (b.status as any) === 'confirmed').length;

  const handleToggleRoomStatus = async (room: Room) => {
    setTogglingRoomId(room.id);
    const newStatus = room.status === 'available' || !room.status ? 'expiring_soon' : 'available';

    try {
      await fetch(`/api/v1/admin/rooms/${room.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin'
        },
        body: JSON.stringify({
          maintenanceStatus: newStatus === 'available' ? 'operational' : 'maintenance',
          isActive: newStatus === 'available'
        })
      });

      await roomsAPI.update(room.id, { status: newStatus });
      onRefresh();
    } catch (err) {
      console.error('Error toggling room status:', err);
    } finally {
      setTogglingRoomId(null);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    try {
      const amenitiesList = newRoomAmenities.split(',').map(s => s.trim()).filter(Boolean);
      await roomsAPI.create({
        name: newRoomName.trim(),
        roomName: newRoomName.trim(),
        building: newRoomBuilding.trim() || 'Central Academic Complex',
        capacity: Number(newRoomCapacity),
        features: amenitiesList,
        facilities: amenitiesList,
        status: 'available',
        color: 'blue'
      });

      setShowAddRoomModal(false);
      setNewRoomName('');
      setNewRoomBuilding('');
      onRefresh();
    } catch (err) {
      console.error('Error creating room:', err);
    }
  };

  const handleCancelBooking = async (b: Booking) => {
    if (!window.confirm(`Are you sure you want to cancel booking "${b.summary || b.purpose}" for ${b.roomName}?`)) {
      return;
    }
    try {
      await fetch(`/api/v1/bookings/${b.id}/cancel`, {
        method: 'PATCH',
        headers: { 'x-user-role': 'admin' }
      });
      await bookingsAPI.delete(b.id);
      onRefresh();
    } catch (err) {
      console.error('Failed to cancel booking:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">Admin Management</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">Manage campus rooms, availability, and reservations.</p>
        </div>

        {activeSection === 'rooms' && (
          <button
            onClick={() => setShowAddRoomModal(true)}
            className="px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Room</span>
          </button>
        )}
      </div>

      {/* 3 Simple Sections Tabs */}
      <div className="flex border border-[#E2EAE4] dark:border-[#1D453B] gap-1 bg-white dark:bg-[#132D26] p-1.5 rounded-xl shadow-xs transition-colors">
        {[
          { id: 'overview' as const, label: 'Overview' },
          { id: 'rooms' as const, label: 'Manage Rooms' },
          { id: 'bookings' as const, label: 'Manage Bookings' }
        ].map((sec) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#218C65] text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#163C32] dark:hover:text-slate-200 hover:bg-[#EAF7EF]/50 dark:hover:bg-slate-800'
              }`}
            >
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* Section 1: Overview */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#132D26] p-5 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] space-y-1 shadow-sm transition-all">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Total Rooms</span>
              <p className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF]">{totalRooms}</p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-5 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] space-y-1 shadow-sm transition-all">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Active Operational</span>
              <p className="text-2xl font-bold text-[#218C65] dark:text-[#48B987]">{activeRooms}</p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-5 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] space-y-1 shadow-sm transition-all">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Confirmed Bookings</span>
              <p className="text-2xl font-bold text-[#218C65] dark:text-[#48B987]">{confirmedBookings}</p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-5 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] space-y-1 shadow-sm transition-all">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">Total Reservations</span>
              <p className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF]">{totalBookings}</p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#132D26] p-6 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] space-y-3 transition-colors shadow-sm">
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">System Health & Concurrency Engine</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl space-y-1">
                <span className="font-semibold text-[#163C32] dark:text-slate-200">Concurrency Locking</span>
                <p className="text-[#64748B] dark:text-slate-400">RoomMutex thread-safe in-memory + GiST DB exclusion</p>
              </div>
              <div className="p-3 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl space-y-1">
                <span className="font-semibold text-[#163C32] dark:text-slate-200">AI Assistant Engine</span>
                <p className="text-[#64748B] dark:text-slate-400">Google Gemini 2.5 Flash with deterministic fallback</p>
              </div>
              <div className="p-3 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl space-y-1">
                <span className="font-semibold text-[#163C32] dark:text-slate-200">Database Synchronization</span>
                <p className="text-[#64748B] dark:text-slate-400">PostgreSQL schema with Row Level Security</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Manage Rooms */}
      {activeSection === 'rooms' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Room Name</th>
                  <th className="py-3 px-4">Building</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rooms.map((room) => {
                  const isAvailable = room.status === 'available' || !room.status;
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{room.name}</td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">{room.building || 'Campus'}</td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">{room.capacity} seats</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                          isAvailable
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-600 dark:bg-amber-400'}`} />
                          {isAvailable ? 'Operational' : 'Maintenance'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleToggleRoomStatus(room)}
                          disabled={togglingRoomId === room.id}
                          className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            isAvailable
                              ? 'text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                              : 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                          }`}
                        >
                          {isAvailable ? 'Set Maintenance' : 'Set Operational'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Section 3: Manage Bookings */}
      {activeSection === 'bookings' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Meeting Title</th>
                  <th className="py-3 px-4">Reserved By</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.slice(0, 30).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{b.roomName || b.room_name || 'Room'}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 truncate max-w-[160px]">{b.summary || b.purpose || 'Session'}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{b.creatorName || b.creator_name || b.creatorEmail || 'User'}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {b.date || (b.startTime ? new Date(b.startTime).toLocaleDateString() : 'Scheduled')}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full font-medium text-[10px] ${
                        b.status === 'Approved' || (b.status as any) === 'confirmed'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}>
                        {b.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(b.status as any) !== 'cancelled' && b.status !== 'Rejected' && (
                        <button
                          onClick={() => handleCancelBooking(b)}
                          className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Room Modal */}
      {showAddRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-xl transition-colors">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Add New Campus Room</h3>
              <button
                onClick={() => setShowAddRoomModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Room Name</label>
                <input
                  type="text"
                  placeholder="e.g. Physics Seminar Room"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Building</label>
                <input
                  type="text"
                  placeholder="e.g. Science Block 2"
                  value={newRoomBuilding}
                  onChange={(e) => setNewRoomBuilding(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Capacity (Seats)</label>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={newRoomCapacity}
                  onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Amenities (comma-separated)</label>
                <input
                  type="text"
                  value={newRoomAmenities}
                  onChange={(e) => setNewRoomAmenities(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddRoomModal(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold rounded-xl cursor-pointer"
                >
                  Create Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
