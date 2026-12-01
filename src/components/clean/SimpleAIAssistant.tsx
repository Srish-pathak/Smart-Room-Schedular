import React, { useState, useMemo } from 'react';
import { Sparkles, Users, Building, ArrowRight, AlertCircle, Calendar, Clock, CheckCircle2, Info } from 'lucide-react';
import { Room } from '../../types';
import { apiClient } from '../../lib/apiClient';

interface SimpleAIAssistantProps {
  rooms: Room[];
  onBookRoom: (room: Room, slot?: { date: string; startTime: string; endTime: string }) => void;
}

export const SimpleAIAssistant: React.FC<SimpleAIAssistantProps> = ({ rooms, onBookRoom }) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const [prompt, setPrompt] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [attendeeCount, setAttendeeCount] = useState(25);
  const [building, setBuilding] = useState('all');
  const [roomType, setRoomType] = useState('all');
  const [requiredEquipment, setRequiredEquipment] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [responseData, setResponseData] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildings = useMemo(() => Array.from(new Set(rooms.map((r) => r.building).filter(Boolean))).sort(), [rooms]);
  const roomTypes = useMemo(() => Array.from(new Set(rooms.map((r) => r.roomType).filter(Boolean))).sort(), [rooms]);
  const equipmentChoices = ['Projector', 'Smart Board', 'Video Conferencing', 'AC', 'Workstations', 'Whiteboard', 'Wi-Fi'];

  const toggleEquipment = (tag: string) => {
    setRequiredEquipment((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const handleRecommend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (startTime >= endTime) {
      setErrorMsg('Start time must be earlier than end time.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setResponseData(null);

    try {
      const startIso = new Date(`${date}T${startTime}:00+05:30`).toISOString();
      const endIso = new Date(`${date}T${endTime}:00+05:30`).toISOString();

      const data = await apiClient.recommendRoom({
        prompt: prompt.trim() || `Session for ${attendeeCount} attendees`,
        attendeeCount,
        requiredFeatures: requiredEquipment,
        building: building !== 'all' ? building : undefined,
        roomType: roomType !== 'all' ? roomType : undefined,
        date,
        startTime: startIso,
        endTime: endIso
      });

      setResponseData(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to compute room recommendation.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF7EF] text-[#218C65] text-xs font-semibold border border-[#DCEFE5]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Availability-Aware Room Allocator</span>
        </div>
        <h1 className="text-2xl font-bold text-[#163C32] dark:text-[#EAF7EF] tracking-tight">
          Smart Room Allocator
        </h1>
        <p className="text-xs md:text-sm text-[#64748B]">
          Recommends rooms strictly verified against real booking schedules, maintenance windows, capacity, and equipment.
        </p>
      </div>

      <form
        onSubmit={handleRecommend}
        className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-6 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Date</span>
            </label>
            <input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Start Time</span>
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#218C65]" />
              <span>End Time</span>
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#218C65]" />
              <span>Attendees</span>
            </label>
            <input
              type="number"
              min={1}
              max={2000}
              value={attendeeCount}
              onChange={(e) => setAttendeeCount(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold">Preferred Building (Optional)</label>
            <select
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              <option value="all">Any Building</option>
              {buildings.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold">Preferred Room Type (Optional)</label>
            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className="w-full px-3 py-2 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs"
            >
              <option value="all">Any Room Type</option>
              {roomTypes.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold">Required Equipment</label>
          <div className="flex flex-wrap gap-1.5">
            {equipmentChoices.map((eq) => {
              const active = requiredEquipment.includes(eq);
              return (
                <button
                  key={eq}
                  type="button"
                  onClick={() => toggleEquipment(eq)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    active ? 'bg-[#218C65] text-white border-[#218C65]' : 'bg-[#EAF7EF]/60 text-[#163C32] border-[#DCEFE5]'
                  }`}
                >
                  {eq}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold">Event Purpose / Natural Language Notes</label>
          <textarea
            rows={2}
            placeholder="e.g. Research paper seminar with live video conferencing and projector..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full p-3 bg-[#F3F7F4]/60 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-xs resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isLoading ? 'Analyzing Availability...' : 'Recommend Available Rooms'}</span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {responseData && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#EAF7EF] dark:bg-[#132D26] border border-[#DCEFE5] dark:border-[#1D453B] space-y-1.5 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-[#163C32] dark:text-[#EAF7EF] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#218C65]" />
                Allocation Analysis ({responseData.source === 'gemini_ai' ? 'Gemini AI + Verified Schedule' : 'Deterministic Scoring Engine'})
              </span>
              <span className="text-[11px] font-medium text-[#218C65]">
                {responseData.availabilityChecked ? 'Slot availability verified' : 'Directory evaluated'}
              </span>
            </div>
            <p className="text-[#1F2937] dark:text-slate-200">{responseData.reasoning}</p>
            <p className="text-[11px] text-[#64748B] flex items-center gap-1 pt-1">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>{responseData.disclaimer}</span>
            </p>
          </div>

          <div className="space-y-3">
            {(responseData.rankedRooms || []).map((rec: any, idx: number) => {
              const room = rooms.find((r) => r.id === rec.roomId);
              if (!room) return null;
              return (
                <div
                  key={room.id}
                  className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF7EF] text-[#218C65]">
                        #{idx + 1} Match • Score {rec.score}
                      </span>
                      <h3 className="font-bold text-base text-[#163C32] dark:text-[#EAF7EF]">{room.name}</h3>
                    </div>
                    <p className="text-xs text-[#64748B] flex items-center gap-3">
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-[#218C65]" /> {room.capacity} seats</span>
                      <span className="flex items-center gap-1"><Building className="w-3.5 h-3.5" /> {room.building}</span>
                    </p>
                    {rec.reasons?.length > 0 && (
                      <p className="text-[11px] text-[#1F2937] dark:text-slate-300">
                        Why selected: {rec.reasons.join(' • ')}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => onBookRoom(room, { date, startTime, endTime })}
                    className="px-4 py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>Request Booking</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
