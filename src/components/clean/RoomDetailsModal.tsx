import React from 'react';
import { X, Users, Building, Check, Clock, Calendar } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150">
        {/* Room Image */}
        <div className="h-48 w-full bg-slate-100 relative">
          <img
            src={room.image || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&q=80&w=800'}
            alt={room.name}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3 left-3 flex gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/95 text-slate-800 shadow-xs">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              {room.capacity} Seats
            </span>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold shadow-xs ${
              isAvailable ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-600' : 'bg-amber-600'}`} />
              {isAvailable ? 'Available' : 'Maintenance'}
            </span>
          </div>
        </div>

        {/* Details Content */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{room.name}</h2>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <span>{room.building || 'Main Campus'} {room.floor ? `• Floor ${room.floor}` : ''}</span>
            </p>
          </div>

          {/* Description */}
          {room.bestFor && (
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
              {room.bestFor}
            </p>
          )}

          {/* Amenities */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">Facilities & Amenities</h3>
            <div className="grid grid-cols-2 gap-2">
              {allAmenities.map((am, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{am}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onBookRoom(room);
              }}
              disabled={!isAvailable}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Book Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
