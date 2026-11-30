import React from 'react';
import { X, Users, Building, Check } from 'lucide-react';
import { Room } from '../../types';

interface RoomDetailsModalProps {
  room: Room | null;
  isOpen: boolean;
  onClose: () => void;
  onBookRoom: (room: Room) => void;
}

export const RoomDetailsModal: React.FC<RoomDetailsModalProps> = ({
  room,
  isOpen,
  onClose,
  onBookRoom
}) => {
  if (!isOpen || !room) return null;

  const isAvailable = room.status === 'available' || !room.status;
  const allAmenities = room.features || room.facilities || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#163C32]/40 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#132D26] rounded-3xl border border-[#DCE8E1] dark:border-[#1D453B] max-w-lg w-full overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150 transition-colors">
        {/* Room Image */}
        <div className="h-48 w-full bg-[#E5F4EC] dark:bg-[#0C1E19] relative">
          <img
            src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&q=80&w=800'}
            alt={room.name}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-[#163C32]/70 hover:bg-[#163C32] text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3 left-3 flex gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#163C32]/90 text-white shadow-xs">
              <Users className="w-3.5 h-3.5 text-[#48B987]" />
              {room.capacity} Seats
            </span>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold shadow-xs ${
              isAvailable 
                ? 'bg-[#E5F4EC] text-[#163C32] border border-[#DCE8E1]' 
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-[#48B987]' : 'bg-amber-600'}`} />
              {isAvailable ? 'Available' : 'Maintenance'}
            </span>
          </div>
        </div>

        {/* Details Content */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[#163C32] dark:text-[#E5F4EC]">{room.name}</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#218C65]" />
              <span>{room.building || 'Main Campus'} {room.floor ? `• Floor ${room.floor}` : ''}</span>
            </p>
          </div>

          {room.bestFor && (
            <p className="text-xs text-[#163C32] dark:text-[#E5F4EC] bg-[#E5F4EC] dark:bg-[#0C1E19] p-3 rounded-xl border border-[#DCE8E1] dark:border-[#1D453B]">
              {room.bestFor}
            </p>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-[#163C32] dark:text-[#E5F4EC]">Facilities & Amenities</h3>
            <div className="grid grid-cols-2 gap-2">
              {allAmenities.map((am, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-[#1F2937] dark:text-[#F7FAF8]">
                  <Check className="w-3.5 h-3.5 text-[#218C65] dark:text-[#48B987] shrink-0" />
                  <span className="truncate">{am}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#DCE8E1] dark:border-[#1D453B] flex items-center justify-end gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#163C32] hover:bg-[#E5F4EC] rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onBookRoom(room);
              }}
              disabled={!isAvailable}
              className="px-5 py-2 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Book Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
