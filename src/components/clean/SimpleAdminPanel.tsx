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

  // Simple Add Room Form State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomBuilding, setNewRoomBuilding] = useState('');
  const [newRoomCapacity, setNewRoomCapacity] = useState(30);
  const [newRoomAmenities, setNewRoomAmenities] = useState('Projector, AC, High-Speed Wi-Fi');

  // Stats for Overview
  const totalRooms = rooms.length;
  const activeRooms = rooms.filter(r => r.status === 'available' || !r.status).length;
  const totalBookings = bookings.length;
  const confirmedBookings = bookings.filter(b => b.status === 'Approved' || (b.status as any) === 'confirmed').length;

  // Toggle Room Maintenance status
  const handleToggleRoomStatus = async (room: Room) => {
    setTogglingRoomId(room.id);
    const newStatus = room.status === 'available' || !room.status ? 'expiring_soon' : 'available';

    try {
      // 1. Try backend API first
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

      // 2. Also sync client API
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">Manage campus rooms, availability, and reservations.</p>
        </div>

        {activeSection === 'rooms' && (
          <button
            onClick={() => setShowAddRoomModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Room</span>
          </button>
        )}
      </div>

      {/* 3 Simple Sections Tabs */}
      <div className="flex border-b border-slate-200 gap-1 bg-white p-1 rounded-xl shadow-xs">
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
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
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
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Total Rooms</span>
              <p className="text-2xl font-bold text-slate-900">{totalRooms}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Active Operational</span>
              <p className="text-2xl font-bold text-emerald-600">{activeRooms}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Confirmed Bookings</span>
              <p className="text-2xl font-bold text-blue-600">{confirmedBookings}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Total Reservations</span>
              <p className="text-2xl font-bold text-slate-900">{totalBookings}</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">System Health & Concurrency Engine</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="font-semibold text-slate-800">Concurrency Locking</span>
                <p className="text-slate-500">RoomMutex thread-safe in-memory + GiST DB exclusion</p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="font-semibold text-slate-800">AI Assistant Engine</span>
                <p className="text-slate-500">Google Gemini 2.5 Flash with deterministic fallback</p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="font-semibold text-slate-800">Database Synchronization</span>
                <p className="text-slate-500">PostgreSQL schema with Row Level Security</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Manage Rooms */}
      {activeSection === 'rooms' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Room Name</th>
                  <th className="py-3 px-4">Building</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => {
                  const isAvailable = room.status === 'available' || !room.status;
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{room.name}</td>
                      <td className="py-3.5 px-4 text-slate-600">{room.building || 'Campus'}</td>
                      <td className="py-3.5 px-4 text-slate-600">{room.capacity} seats</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                          isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-600' : 'bg-amber-600'}`} />
                          {isAvailable ? 'Operational' : 'Maintenance'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleToggleRoomStatus(room)}
                          disabled={togglingRoomId === room.id}
                          className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            isAvailable
                              ? 'text-amber-700 border-amber-200 hover:bg-amber-50'
                              : 'text-emerald-700 border-emerald-200 hover:bg-emerald-50'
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
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Meeting Title</th>
                  <th className="py-3 px-4">Reserved By</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.slice(0, 30).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.roomName || b.room_name || 'Room'}</td>
                    <td className="py-3 px-4 text-slate-700 truncate max-w-[160px]">{b.summary || b.purpose || 'Session'}</td>
                    <td className="py-3 px-4 text-slate-600">{b.creatorName || b.creator_name || b.creatorEmail || 'User'}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {b.date || (b.startTime ? new Date(b.startTime).toLocaleDateString() : 'Scheduled')}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full font-medium text-[10px] ${
                        b.status === 'Approved' || (b.status as any) === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {b.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(b.status as any) !== 'cancelled' && b.status !== 'Rejected' && (
                        <button
                          onClick={() => handleCancelBooking(b)}
                          className="text-red-600 hover:text-red-800 font-medium hover:underline cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Add New Campus Room</h3>
              <button
                onClick={() => setShowAddRoomModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Room Name</label>
                <input
                  type="text"
                  placeholder="e.g. Physics Seminar Room"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Building</label>
                <input
                  type="text"
                  placeholder="e.g. Science Block 2"
                  value={newRoomBuilding}
                  onChange={(e) => setNewRoomBuilding(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Capacity (Seats)</label>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={newRoomCapacity}
                  onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Amenities (comma-separated)</label>
                <input
                  type="text"
                  value={newRoomAmenities}
                  onChange={(e) => setNewRoomAmenities(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddRoomModal(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl"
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
