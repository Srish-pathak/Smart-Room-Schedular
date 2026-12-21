import React, { useState, useEffect } from 'react';
import {
  Plus,
  Check,
  X,
  Wrench,
  Edit2,
  Trash2,
  Search,
  Settings,
  Users,
  AlertCircle
} from 'lucide-react';
import {
  Room,
  Booking,
  MaintenanceBlock,
  InstitutionalConfig,
  RoomType,
  OperationalStatus,
  User
} from '../../types';
import { apiClient } from '../../lib/apiClient';

interface SimpleAdminPanelProps {
  rooms: Room[];
  bookings: Booking[];
  maintenanceBlocks: MaintenanceBlock[];
  config: InstitutionalConfig | null;
  onRefresh: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const ROOM_TYPES: RoomType[] = [
  'Lecture Hall',
  'Classroom',
  'Seminar Room',
  'Conference Room',
  'Laboratory',
  'Meeting Room'
];

export const SimpleAdminPanel: React.FC<SimpleAdminPanelProps> = ({
  rooms,
  bookings,
  maintenanceBlocks,
  config,
  onRefresh,
  onNotify
}) => {
  const [activeSection, setActiveSection] = useState<
    'overview' | 'approvals' | 'rooms' | 'maintenance' | 'config' | 'users'
  >('approvals');

  const [analytics, setAnalytics] = useState<any | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);

  // Bookings filter state
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('Pending');
  const [bookingSearch, setBookingSearch] = useState('');
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Room Modal (Add / Edit)
  const [editingRoom, setEditingRoom] = useState<Partial<Room> | null>(null);
  const [isNewRoom, setIsNewRoom] = useState(false);

  // Maintenance Form
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const [maintRoomId, setMaintRoomId] = useState(rooms[0]?.id || '');
  const [maintDate, setMaintDate] = useState(todayStr);
  const [maintStart, setMaintStart] = useState('09:00');
  const [maintEnd, setMaintEnd] = useState('12:00');
  const [maintReason, setMaintReason] = useState('');

  // Config editing state
  const [localConfig, setLocalConfig] = useState<InstitutionalConfig | null>(config);
  const [newHolidayDate, setNewHolidayDate] = useState(todayStr);
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingCode, setNewBuildingCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  useEffect(() => {
    if (activeSection === 'overview') {
      apiClient.getAnalytics().then(setAnalytics).catch(() => {});
    } else if (activeSection === 'users') {
      apiClient.listUsers().then(setUsersList).catch(() => {});
    }
  }, [activeSection, bookings.length, rooms.length]);

  const filteredBookings = bookings.filter((b) => {
    if (bookingStatusFilter !== 'all' && b.status.toLowerCase() !== bookingStatusFilter.toLowerCase()) {
      return false;
    }
    if (bookingSearch.trim()) {
      const q = bookingSearch.trim().toLowerCase();
      return (
        b.title.toLowerCase().includes(q) ||
        b.roomName.toLowerCase().includes(q) ||
        b.creatorName.toLowerCase().includes(q) ||
        b.creatorEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleApproveBooking = async (b: Booking) => {
    try {
      await apiClient.approveBooking(b.id);
      onNotify?.(`Approved "${b.title}"`, 'success');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Cannot approve booking due to conflict.', 'error');
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await apiClient.rejectBooking(rejectTarget.id, rejectReason.trim());
      setRejectTarget(null);
      setRejectReason('');
      onNotify?.('Booking request rejected.', 'info');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to reject booking.', 'error');
    }
  };

  const handleAdminCancelBooking = async (b: Booking) => {
    if (!window.confirm(`Cancel "${b.title}" in ${b.roomName}?`)) return;
    try {
      await apiClient.cancelBooking(b.id);
      onNotify?.('Booking cancelled.', 'info');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to cancel booking.', 'error');
    }
  };

  const openAddRoom = () => {
    setIsNewRoom(true);
    setEditingRoom({
      name: '',
      roomNumber: '',
      building: localConfig?.buildings?.[0]?.name || '',
      department: localConfig?.departments?.[0]?.name || '',
      floor: 1,
      roomType: 'Seminar Room',
      capacity: 30,
      equipment: ['Projector', 'AC', 'Wi-Fi'],
      seatingArrangement: 'Standard Flexible',
      accessibilityInfo: 'Step-free access',
      description: '',
      operationalStatus: 'available',
      requiresApproval: true,
      bufferMinutes: 0
    });
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    try {
      const payload = {
        name: editingRoom.name,
        roomNumber: editingRoom.roomNumber,
        building: editingRoom.building,
        department: editingRoom.department,
        floor: Number(editingRoom.floor ?? 1),
        roomType: editingRoom.roomType || 'Seminar Room',
        capacity: Number(editingRoom.capacity || 20),
        equipment: editingRoom.equipment || [],
        seatingArrangement: editingRoom.seatingArrangement || 'Standard Flexible',
        accessibilityInfo: editingRoom.accessibilityInfo || 'Step-free access',
        description: editingRoom.description || 'Campus room',
        operationalStatus: editingRoom.operationalStatus || 'available',
        requiresApproval: editingRoom.requiresApproval !== false,
        bufferMinutes: Number(editingRoom.bufferMinutes ?? 0)
      };

      if (isNewRoom) {
        await apiClient.createRoom(payload);
        onNotify?.(`Room "${payload.name}" added.`, 'success');
      } else if (editingRoom.id) {
        await apiClient.updateRoom(editingRoom.id, payload);
        onNotify?.(`Room "${payload.name}" updated.`, 'success');
      }
      setEditingRoom(null);
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to save room.', 'error');
    }
  };

  const handleChangeRoomStatus = async (room: Room, nextStatus: OperationalStatus) => {
    try {
      await apiClient.updateRoomStatus(room.id, {
        operationalStatus: nextStatus,
        isActive: nextStatus !== 'decommissioned'
      });
      onNotify?.(`Updated ${room.name} to "${nextStatus}".`, 'success');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Status update failed.', 'error');
    }
  };

  const handleDeleteRoom = async (room: Room) => {
    if (!window.confirm(`Safely delete or deactivate "${room.name}"?`)) return;
    try {
      await apiClient.deleteRoom(room.id);
      onNotify?.(`Room "${room.name}" deactivated/removed.`, 'info');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Delete failed.', 'error');
    }
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintRoomId || !maintReason.trim() || maintStart >= maintEnd) {
      onNotify?.('Provide room, valid start < end time, and reason.', 'error');
      return;
    }
    try {
      await apiClient.createMaintenance({
        roomId: maintRoomId,
        startTime: new Date(`${maintDate}T${maintStart}:00+05:30`).toISOString(),
        endTime: new Date(`${maintDate}T${maintEnd}:00+05:30`).toISOString(),
        reason: maintReason.trim()
      });
      setMaintReason('');
      onNotify?.('Maintenance window scheduled.', 'success');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to schedule maintenance.', 'error');
    }
  };

  const handleDeleteMaintenance = async (id: string) => {
    try {
      await apiClient.deleteMaintenance(id);
      onNotify?.('Maintenance block removed.', 'info');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to remove maintenance block.', 'error');
    }
  };

  const handleSaveConfig = async () => {
    if (!localConfig) return;
    try {
      await apiClient.updateConfig(localConfig);
      onNotify?.('Campus configuration saved.', 'success');
      onRefresh();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to save configuration.', 'error');
    }
  };

  const handleRoleChange = async (userId: string, role: 'student' | 'faculty' | 'admin') => {
    try {
      await apiClient.updateUserRole(userId, role);
      setUsersList((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      onNotify?.(`Updated user role to ${role}.`, 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Role update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
            Administrator Console
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] mt-0.5">
            Manage room directory, review approvals, schedule maintenance blocks, and configure campus rules.
          </p>
        </div>

        {activeSection === 'rooms' && (
          <button
            onClick={openAddRoom}
            className="px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Add Room</span>
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap border border-[#E2EAE4] dark:border-[#1D453B] gap-1 bg-white dark:bg-[#132D26] p-1.5 rounded-xl shadow-xs">
        {[
          { id: 'approvals' as const, label: `Bookings & Approvals (${bookings.filter((b) => b.status === 'Pending').length})` },
          { id: 'rooms' as const, label: `Rooms (${rooms.length})` },
          { id: 'maintenance' as const, label: `Maintenance (${maintenanceBlocks.length})` },
          { id: 'config' as const, label: 'Campus Policies & Units' },
          { id: 'users' as const, label: 'Users & Roles' },
          { id: 'overview' as const, label: 'Health & Audit' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              activeSection === tab.id
                ? 'bg-[#218C65] text-white'
                : 'text-[#64748B] hover:text-[#163C32] hover:bg-[#EAF7EF]/50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* APPROVALS & BOOKINGS */}
      {activeSection === 'approvals' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-4 flex flex-wrap items-center gap-3 justify-between">
            <div className="flex flex-wrap gap-1.5">
              {['Pending', 'Approved', 'Rejected', 'Cancelled', 'Completed', 'all'].map((st) => (
                <button
                  key={st}
                  onClick={() => setBookingStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    bookingStatusFilter === st
                      ? 'bg-[#218C65] text-white'
                      : 'bg-[#F3F7F4] dark:bg-[#0C1E19] text-[#64748B]'
                  }`}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              ))}
            </div>
            <div className="relative min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search title, room, user..."
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3F7F4] dark:bg-[#0C1E19] border-b border-[#E2EAE4] dark:border-[#1D453B] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Room & Event</th>
                    <th className="py-3 px-4">Organizer</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Attendees</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EAE4] dark:divide-[#1D453B]">
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F3F7F4]/40">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#163C32] dark:text-[#EAF7EF]">{b.title}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {b.roomName} • {b.bookingType}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{b.creatorName}</div>
                        <div className="text-[11px] text-[#64748B]">{b.creatorEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{b.date}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                          {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-3 px-4">{b.attendeeCount}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                            b.status === 'Approved'
                              ? 'bg-[#EAF7EF] text-[#218C65]'
                              : b.status === 'Pending'
                              ? 'bg-amber-100 text-amber-800'
                              : b.status === 'Rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {b.status === 'Pending' && (
                          <>
                            <button
                              onClick={() => handleApproveBooking(b)}
                              className="px-2.5 py-1 bg-[#218C65] hover:bg-[#163C32] text-white rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                            <button
                              onClick={() => setRejectTarget(b)}
                              className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <X className="w-3 h-3" /> Reject
                            </button>
                          </>
                        )}
                        {(b.status === 'Pending' || b.status === 'Approved') && (
                          <button
                            onClick={() => handleAdminCancelBooking(b)}
                            className="text-red-600 hover:underline font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredBookings.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#64748B]">
                        No bookings match &ldquo;{bookingStatusFilter}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ROOMS MANAGEMENT */}
      {activeSection === 'rooms' && (
        <div className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F7F4] dark:bg-[#0C1E19] border-b border-[#E2EAE4] dark:border-[#1D453B] font-semibold">
                <tr>
                  <th className="py-3 px-4">Room & Number</th>
                  <th className="py-3 px-4">Building / Dept</th>
                  <th className="py-3 px-4">Type / Cap</th>
                  <th className="py-3 px-4">Approval Policy</th>
                  <th className="py-3 px-4">Operational Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAE4] dark:divide-[#1D453B]">
                {rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-[#F3F7F4]/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#163C32] dark:text-[#EAF7EF]">{room.name}</div>
                      <div className="text-[11px] text-[#64748B]">{room.roomNumber} • Floor {room.floor}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{room.building}</div>
                      <div className="text-[11px] text-[#64748B]">{room.department}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{room.roomType}</div>
                      <div className="text-[11px] text-[#64748B]">{room.capacity} seats</div>
                    </td>
                    <td className="py-3 px-4">
                      {room.requiresApproval ? 'Approval Required' : 'Instant Confirm'}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={room.operationalStatus}
                        onChange={(e) => handleChangeRoomStatus(room, e.target.value as OperationalStatus)}
                        className="px-2 py-1 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[11px] font-semibold"
                      >
                        <option value="available">Available</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="decommissioned">Decommissioned</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setIsNewRoom(false);
                          setEditingRoom({ ...room });
                        }}
                        className="p-1.5 text-[#218C65] hover:bg-[#EAF7EF] rounded-lg cursor-pointer inline-flex"
                        title="Edit room"
                        aria-label="Edit room"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteRoom(room)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer inline-flex"
                        title="Deactivate / Delete room"
                        aria-label="Deactivate / Delete room"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MAINTENANCE WINDOWS */}
      {activeSection === 'maintenance' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateMaintenance}
            className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 space-y-3.5 text-xs"
          >
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#218C65]" />
              <span>Block Room for Maintenance</span>
            </h2>

            <div className="space-y-1">
              <label className="font-semibold">Room</label>
              <select
                value={maintRoomId}
                onChange={(e) => setMaintRoomId(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold">Date</label>
              <input
                type="date"
                value={maintDate}
                onChange={(e) => setMaintDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="font-semibold">Start</label>
                <input
                  type="time"
                  value={maintStart}
                  onChange={(e) => setMaintStart(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">End</label>
                <input
                  type="time"
                  value={maintEnd}
                  onChange={(e) => setMaintEnd(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold">Reason *</label>
              <input
                type="text"
                placeholder="e.g. Projector calibration / HVAC servicing"
                value={maintReason}
                onChange={(e) => setMaintReason(e.target.value)}
                className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold rounded-xl cursor-pointer"
            >
              Schedule Maintenance Block
            </button>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF]">Scheduled Maintenance Periods</h2>
            {maintenanceBlocks.length > 0 ? (
              <div className="space-y-2.5">
                {maintenanceBlocks.map((m) => {
                  const rm = rooms.find((r) => r.id === m.roomId);
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-[#163C32] dark:text-[#EAF7EF]">{rm?.name || m.roomId}</p>
                        <p className="text-[#64748B]">
                          {m.reason} • {new Date(m.startTime).toLocaleString()} → {new Date(m.endTime).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteMaintenance(m.id)}
                        className="px-2.5 py-1 text-red-600 hover:bg-red-50 rounded-lg font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[#64748B] py-8 text-center">No scheduled maintenance windows.</p>
            )}
          </div>
        </div>
      )}

      {/* INSTITUTIONAL CONFIG */}
      {activeSection === 'config' && localConfig && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#218C65]" />
                <span>Booking Policies & Operational Rules</span>
              </h2>
              <button
                onClick={handleSaveConfig}
                className="px-4 py-2 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold rounded-xl cursor-pointer"
              >
                Save All Changes
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="font-semibold">Institution Display Title</label>
                <input
                  type="text"
                  value={localConfig.institutionName}
                  onChange={(e) => setLocalConfig({ ...localConfig, institutionName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Operational Hours Start / End</label>
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={localConfig.operationalHours.start}
                    onChange={(e) =>
                      setLocalConfig({
                        ...localConfig,
                        operationalHours: { ...localConfig.operationalHours, start: e.target.value }
                      })
                    }
                    className="flex-1 px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                  />
                  <input
                    type="time"
                    value={localConfig.operationalHours.end}
                    onChange={(e) =>
                      setLocalConfig({
                        ...localConfig,
                        operationalHours: { ...localConfig.operationalHours, end: e.target.value }
                      })
                    }
                    className="flex-1 px-2.5 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Max Advance Days / Min-Max Minutes</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={localConfig.maxAdvanceDays}
                    onChange={(e) => setLocalConfig({ ...localConfig, maxAdvanceDays: Number(e.target.value) })}
                    className="w-20 px-2 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                    title="Max advance days"
                    aria-label="Max advance days"
                  />
                  <input
                    type="number"
                    value={localConfig.minBookingMinutes}
                    onChange={(e) => setLocalConfig({ ...localConfig, minBookingMinutes: Number(e.target.value) })}
                    className="w-20 px-2 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                    title="Min duration (mins)"
                    aria-label="Min duration (mins)"
                  />
                  <input
                    type="number"
                    value={localConfig.maxBookingMinutes}
                    onChange={(e) => setLocalConfig({ ...localConfig, maxBookingMinutes: Number(e.target.value) })}
                    className="w-20 px-2 py-2 bg-[#F3F7F4] dark:bg-[#0C1E19] border border-[#E2EAE4] rounded-xl"
                    title="Max duration (mins)"
                    aria-label="Max duration (mins)"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={localConfig.pendingBlocksAvailability}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, pendingBlocksAvailability: e.target.checked })
                  }
                />
                <span>Pending bookings reserve/block slots while awaiting approval</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={localConfig.defaultRequiresApproval}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, defaultRequiresApproval: e.target.checked })
                  }
                />
                <span>Default newly created rooms to require admin approval</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            {/* Holidays */}
            <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF]">Campus Holidays</h3>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newHolidayDate}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                  className="px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Holiday name"
                  value={newHolidayName}
                  onChange={(e) => setNewHolidayName(e.target.value)}
                  className="flex-1 px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newHolidayName.trim()) return;
                    setLocalConfig({
                      ...localConfig,
                      holidays: [
                        ...localConfig.holidays,
                        { id: `hol-${Date.now()}`, date: newHolidayDate, name: newHolidayName.trim() }
                      ]
                    });
                    setNewHolidayName('');
                  }}
                  className="px-2.5 py-1.5 bg-[#218C65] text-white rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="space-y-1.5">
                {localConfig.holidays.map((h) => (
                  <div key={h.id} className="flex justify-between items-center p-2 rounded-lg bg-[#F3F7F4]">
                    <span>{h.date} — {h.name}</span>
                    <button
                      onClick={() =>
                        setLocalConfig({
                          ...localConfig,
                          holidays: localConfig.holidays.filter((x) => x.id !== h.id)
                        })
                      }
                      className="text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Buildings */}
            <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF]">Campus Buildings</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Code"
                  value={newBuildingCode}
                  onChange={(e) => setNewBuildingCode(e.target.value)}
                  className="w-16 px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Building name"
                  value={newBuildingName}
                  onChange={(e) => setNewBuildingName(e.target.value)}
                  className="flex-1 px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBuildingName.trim() || !newBuildingCode.trim()) return;
                    setLocalConfig({
                      ...localConfig,
                      buildings: [
                        ...localConfig.buildings,
                        { id: `bld-${Date.now()}`, name: newBuildingName.trim(), code: newBuildingCode.trim().toUpperCase(), floors: 3 }
                      ]
                    });
                    setNewBuildingName('');
                    setNewBuildingCode('');
                  }}
                  className="px-2.5 py-1.5 bg-[#218C65] text-white rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {localConfig.buildings.map((b) => (
                  <div key={b.id} className="flex justify-between items-center p-2 rounded-lg bg-[#F3F7F4]">
                    <span><strong>{b.code}</strong> — {b.name}</span>
                    <button
                      onClick={() =>
                        setLocalConfig({
                          ...localConfig,
                          buildings: localConfig.buildings.filter((x) => x.id !== b.id)
                        })
                      }
                      className="text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Departments */}
            <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF]">Departments</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Code"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  className="w-16 px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Department name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="flex-1 px-2 py-1.5 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newDeptName.trim() || !newDeptCode.trim()) return;
                    setLocalConfig({
                      ...localConfig,
                      departments: [
                        ...localConfig.departments,
                        { id: `dept-${Date.now()}`, name: newDeptName.trim(), code: newDeptCode.trim().toUpperCase() }
                      ]
                    });
                    setNewDeptName('');
                    setNewDeptCode('');
                  }}
                  className="px-2.5 py-1.5 bg-[#218C65] text-white rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {localConfig.departments.map((d) => (
                  <div key={d.id} className="flex justify-between items-center p-2 rounded-lg bg-[#F3F7F4]">
                    <span><strong>{d.code}</strong> — {d.name}</span>
                    <button
                      onClick={() =>
                        setLocalConfig({
                          ...localConfig,
                          departments: localConfig.departments.filter((x) => x.id !== d.id)
                        })
                      }
                      className="text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USERS & ROLES */}
      {activeSection === 'users' && (
        <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-center gap-2 text-xs text-[#64748B]">
            <Users className="w-4 h-4 text-[#218C65]" />
            <span>Assign Student, Faculty, or Administrator roles authoritatively in database.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3F7F4] dark:bg-[#0C1E19] border-b border-[#E2EAE4] font-semibold">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAE4]">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-semibold">{u.fullName || u.name}</td>
                    <td className="py-3 px-4 text-[#64748B]">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as any)}
                        className="px-2.5 py-1 bg-[#F3F7F4] border border-[#E2EAE4] rounded-lg text-xs font-semibold"
                      >
                        <option value="student">student</option>
                        <option value="faculty">faculty</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {usersList.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-[#64748B]">No registered users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HEALTH & AUDIT */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="bg-white dark:bg-[#132D26] p-4 rounded-2xl border border-[#E2EAE4]">
              <span className="text-[#64748B]">Storage Driver</span>
              <p className="text-lg font-bold text-[#218C65] mt-1 uppercase">{analytics?.storageMode || 'Loading...'}</p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-4 rounded-2xl border border-[#E2EAE4]">
              <span className="text-[#64748B]">Approved / Active</span>
              <p className="text-lg font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1">{analytics?.approvedBookingsCount ?? 0}</p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-4 rounded-2xl border border-[#E2EAE4]">
              <span className="text-[#64748B]">Completed / Rejected / Cancelled</span>
              <p className="text-lg font-bold text-[#163C32] dark:text-[#EAF7EF] mt-1">
                {(analytics?.completedBookingsCount ?? 0)} / {(analytics?.rejectedBookingsCount ?? 0)} / {(analytics?.cancelledBookingsCount ?? 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#132D26] p-4 rounded-2xl border border-[#E2EAE4]">
              <span className="text-[#64748B]">Capacity Utilization</span>
              <p className="text-lg font-bold text-[#218C65] mt-1">{analytics?.utilizationRate ?? 0}%</p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-bold text-[#163C32] dark:text-[#EAF7EF]">Recent Administrative & Booking Audit Log</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(analytics?.recentAuditLogs || []).map((log: any) => (
                <div key={log.id} className="p-2.5 rounded-lg bg-[#F3F7F4] dark:bg-[#0C1E19] flex justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#218C65] mr-2">{log.action}</span>
                    <span>{log.details}</span>
                  </div>
                  <span className="text-[#64748B] shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))}
              {(!analytics?.recentAuditLogs || analytics.recentAuditLogs.length === 0) && (
                <p className="text-[#64748B] text-center py-4">No audit entries recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECT BOOKING MODAL */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] max-w-md w-full p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-base font-bold">Reject Booking Request</h3>
            </div>
            <p className="text-[#64748B]">
              Rejecting <strong>{rejectTarget.title}</strong> ({rejectTarget.roomName}). Provide a reason visible to the requester:
            </p>
            <textarea
              rows={3}
              required
              minLength={3}
              placeholder="e.g. Room reserved for end-semester department examinations."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full p-3 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl resize-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="px-4 py-2 text-[#64748B] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-red-600 text-white font-semibold rounded-xl cursor-pointer">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT ROOM MODAL */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveRoom}
            className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3.5 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E2EAE4]">
              <h3 className="text-base font-bold text-[#163C32] dark:text-[#EAF7EF]">
                {isNewRoom ? 'Add Campus Room' : `Edit ${editingRoom.name}`}
              </h3>
              <button type="button" onClick={() => setEditingRoom(null)} className="p-1 text-[#64748B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 col-span-2">
                <label className="font-semibold">Room Name *</label>
                <input
                  type="text"
                  required
                  value={editingRoom.name || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Room Number *</label>
                <input
                  type="text"
                  required
                  value={editingRoom.roomNumber || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, roomNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Room Type *</label>
                <select
                  value={editingRoom.roomType || 'Seminar Room'}
                  onChange={(e) => setEditingRoom({ ...editingRoom, roomType: e.target.value as RoomType })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                >
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt} value={rt}>{rt}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Building *</label>
                <input
                  type="text"
                  required
                  value={editingRoom.building || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, building: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Department</label>
                <input
                  type="text"
                  value={editingRoom.department || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, department: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Floor</label>
                <input
                  type="number"
                  value={editingRoom.floor ?? 1}
                  onChange={(e) => setEditingRoom({ ...editingRoom, floor: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Capacity *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingRoom.capacity || 30}
                  onChange={(e) => setEditingRoom({ ...editingRoom, capacity: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="font-semibold">Equipment (comma-separated)</label>
                <input
                  type="text"
                  value={(editingRoom.equipment || editingRoom.amenities || []).join(', ')}
                  onChange={(e) =>
                    setEditingRoom({
                      ...editingRoom,
                      equipment: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                    })
                  }
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Seating Arrangement</label>
                <input
                  type="text"
                  value={editingRoom.seatingArrangement || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, seatingArrangement: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Buffer Time (mins)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={editingRoom.bufferMinutes ?? 0}
                  onChange={(e) => setEditingRoom({ ...editingRoom, bufferMinutes: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="font-semibold">Accessibility Information</label>
                <input
                  type="text"
                  value={editingRoom.accessibilityInfo || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, accessibilityInfo: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl"
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="font-semibold">Description</label>
                <textarea
                  rows={2}
                  value={editingRoom.description || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F3F7F4] border border-[#E2EAE4] rounded-xl resize-none"
                />
              </div>
              <label className="col-span-2 flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editingRoom.requiresApproval !== false}
                  onChange={(e) => setEditingRoom({ ...editingRoom, requiresApproval: e.target.checked })}
                />
                <span>Require Administrator approval before bookings become confirmed</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2EAE4]">
              <button type="button" onClick={() => setEditingRoom(null)} className="px-4 py-2 text-[#64748B] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 bg-[#218C65] text-white font-semibold rounded-xl cursor-pointer">
                {isNewRoom ? 'Create Room' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
