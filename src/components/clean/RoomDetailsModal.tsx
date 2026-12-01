import React from 'react';
import { X, Users, Building, Check, ShieldAlert, Accessibility, LayoutGrid } from 'lucide-react';
import { Room, Booking, MaintenanceBlock } from '../../types';

interface RoomDetailsModalProps {
  room: Room | null;
  bookings?: Booking[];
  maintenanceBlocks?: MaintenanceBlock[];
  isOpen: boolean;
  onClose: () => void;
  onBookRoom: (room: Room) => void;
}

export const RoomDetailsModal: React.FC<RoomDetailsModalProps> = ({
  room,
  bookings = [],
  maintenanceBlocks = [],
  isOpen,
  onClose,
  onBookRoom
}) => {
  if (!isOpen || !room) return null;

  const isOperational = room.isActive !== false && room.operationalStatus === 'available';
  const allEquipment = room.equipment || room.amenities || room.features || [];

  const roomBookings = bookings
    .filter(
      (b) =>
        b.roomId === room.id &&
        (b.status === 'Approved' || b.status === 'Pending') &&
        new Date(b.endTime).getTime() >= Date.now()
    )
    .slice(0, 4);

  const roomMaint = maintenanceBlocks.filter((m) => m.roomId === room.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#163C32]/40 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#132D26] rounded-3xl border border-[#E2EAE4] dark:border-[#1D453B] max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="h-44 w-full bg-[#EAF7EF] dark:bg-[#0C1E19] relative">
          <img
            src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=800&q=80'}
            alt={room.name}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-[#163C32]/75 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#163C32]/90 text-white">
              <Users className="w-3.5 h-3.5 text-[#48B987]" />
              {room.capacity} Seats
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                isOperational
                  ? 'bg-[#EAF7EF] text-[#163C32]'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {isOperational ? 'Operational' : room.operationalStatus}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#163C32] dark:text-[#EAF7EF]">{room.name}</h2>
              <span className="text-xs font-mono text-[#64748B]">{room.roomNumber}</span>
            </div>
            <p className="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#218C65]" />
              <span>
                {room.building} • Floor {room.floor} {room.department ? `• ${room.department}` : ''}
              </span>
            </p>
          </div>

          <p className="text-xs text-[#1F2937] dark:text-slate-300 leading-relaxed">{room.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3F7F4] dark:bg-[#0C1E19] p-3.5 rounded-xl text-xs">
            <div className="flex items-start gap-2">
              <LayoutGrid className="w-4 h-4 text-[#218C65] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF]">Seating & Type</p>
                <p className="text-[#64748B]">{room.roomType} • {room.seatingArrangement}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Accessibility className="w-4 h-4 text-[#218C65] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#163C32] dark:text-[#EAF7EF]">Accessibility</p>
                <p className="text-[#64748B]">{room.accessibilityInfo}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF]">Available Equipment</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {allEquipment.map((eq, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs text-[#1F2937] dark:text-slate-200">
                  <Check className="w-3.5 h-3.5 text-[#218C65] shrink-0" />
                  <span className="truncate">{eq}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="text-xs bg-[#EAF7EF]/60 dark:bg-[#0C1E19] border border-[#DCEFE5] dark:border-[#1D453B] p-3 rounded-xl">
            <strong>Booking Policy:</strong> {room.requiresApproval ? 'Administrator approval required.' : 'Instant auto-approval enabled.'}{' '}
            Turnover buffer: <strong>{room.bufferMinutes ?? 0} mins</strong>.{' '}
            {room.availabilitySchedule &&
              `Hours: ${room.availabilitySchedule.startHour} – ${room.availabilitySchedule.endHour}.`}
          </div>

          {(roomBookings.length > 0 || roomMaint.length > 0) && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF]">Upcoming Reservations & Blocks</h3>
              {roomMaint.map((m) => (
                <div key={m.id} className="text-[11px] p-2 rounded-lg bg-rose-50 text-rose-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Maintenance: {m.reason} ({m.startTime.slice(0, 10)})</span>
                </div>
              ))}
              {roomBookings.map((b) => (
                <div key={b.id} className="text-[11px] p-2 rounded-lg bg-[#F3F7F4] dark:bg-[#0C1E19] flex justify-between">
                  <span className="font-semibold truncate">{b.title}</span>
                  <span className="text-[#64748B] shrink-0">
                    {b.date} {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] flex justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-[#64748B] cursor-pointer">
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onBookRoom(room);
              }}
              disabled={!isOperational}
              className="px-5 py-2 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              {isOperational ? 'Book Room' : 'Unavailable'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
