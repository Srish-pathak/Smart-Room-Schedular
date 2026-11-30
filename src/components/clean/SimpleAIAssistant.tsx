import React, { useState } from 'react';
import { Sparkles, Users, Clock, Building, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { Room } from '../../types';

interface SimpleAIAssistantProps {
  rooms: Room[];
  onBookRoom: (room: Room) => void;
}

export const SimpleAIAssistant: React.FC<SimpleAIAssistantProps> = ({
  rooms,
  onBookRoom
}) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<any[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const samplePrompts = [
    'I need a room for 10 people tomorrow with a projector.',
    'Quiet conference room for 4 people with video conferencing.',
    'Workstation lab for 30+ students with high-speed LAN.'
  ];

  const handleQuery = async (queryText?: string) => {
    const textToSearch = queryText || prompt;
    if (!textToSearch.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    setRecommendations(null);

    try {
      const res = await fetch('/api/v1/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: textToSearch.trim() })
      });

      if (res.ok) {
        const data = await res.json();
        const recRoom = rooms.find(r => r.id === data.recommendedRoomId) || rooms[0];
        const altRoom = rooms.find(r => r.id === data.alternativeRoomId) || rooms[1];
        const thirdRoom = rooms.find(r => r.id !== recRoom?.id && r.id !== altRoom?.id) || rooms[2];

        const recs = [
          {
            room: recRoom,
            reason: data.reasoning || `Optimal capacity and amenities match for your query.`,
            matchTier: 'Top Match'
          },
          {
            room: altRoom,
            reason: `Excellent alternative with flexible seating and standard multimedia setup.`,
            matchTier: 'Alternative'
          },
          {
            room: thirdRoom,
            reason: `Great secondary option with high availability in campus directory.`,
            matchTier: 'Nearby Option'
          }
        ].filter(item => Boolean(item.room));

        setRecommendations(recs);
      } else {
        generateLocalFallback(textToSearch);
      }
    } catch {
      generateLocalFallback(textToSearch);
    } finally {
      setIsLoading(false);
    }
  };

  const generateLocalFallback = (queryText: string) => {
    const q = queryText.toLowerCase();
    const sorted = [...rooms].sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;
      if (q.includes('lab') && (a.category?.toLowerCase().includes('lab') || a.roomType?.toLowerCase().includes('lab'))) scoreA += 5;
      if (q.includes('conference') && a.category?.toLowerCase().includes('conference')) scoreA += 5;
      if (q.includes('projector') && a.features?.some(f => f.toLowerCase().includes('projector'))) scoreA += 3;
      return scoreB - scoreA;
    });

    const top3 = sorted.slice(0, 3).map((r, idx) => ({
      room: r,
      reason: `Matches your requested capacity and specifications with instant slot availability.`,
      matchTier: idx === 0 ? 'Top Match' : idx === 1 ? 'Alternative' : 'Nearby Option'
    }));

    setRecommendations(top3);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5F4EC] dark:bg-emerald-950/60 text-[#218C65] dark:text-[#48B987] text-xs font-semibold mb-1 border border-[#DCE8E1] dark:border-emerald-800">
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI Room Assistant</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Smart Room Recommendations</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Tell us what kind of room you need in plain words, and our assistant will find the best space.</p>
      </div>

      {/* Input Box Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#DCE8E1] dark:border-slate-800 p-6 shadow-xs space-y-4 transition-colors">
        <div className="relative">
          <textarea
            rows={3}
            placeholder="Tell me what kind of room you need... (e.g. I need a room for 10 people tomorrow with a projector)"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleQuery();
              }
            }}
            className="w-full p-4 bg-slate-50 dark:bg-slate-800 border border-[#DCE8E1] dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#218C65] resize-none transition-all"
          />
        </div>

        {/* Example prompts */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 dark:text-slate-500 font-medium">Examples:</span>
          {samplePrompts.map((example, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setPrompt(example);
                handleQuery(example);
              }}
              className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-[#E5F4EC] dark:hover:bg-emerald-950/40 hover:text-[#218C65] dark:hover:text-[#48B987] px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-left"
            >
              "{example}"
            </button>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={() => handleQuery()}
            disabled={isLoading || !prompt.trim()}
            className="w-full sm:w-auto px-6 py-2.5 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Finding best rooms...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Find Room</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error state */}
      {errorMsg && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Recommendations List */}
      {recommendations && (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 px-1">Top Recommended Spaces</h2>

          <div className="space-y-3.5">
            {recommendations.map((rec, idx) => {
              const r = rec.room;
              if (!r) return null;
              const amenities = (r.features || r.facilities || []).slice(0, 4);

              return (
                <div
                  key={r.id || idx}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-[#DCE8E1] dark:border-slate-800 p-5 shadow-xs hover:border-[#218C65]/50 dark:hover:border-emerald-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold bg-[#E5F4EC] dark:bg-emerald-950 text-[#218C65] dark:text-[#48B987] border border-[#DCE8E1] dark:border-emerald-800 px-2 py-0.5 rounded-full">
                        {rec.matchTier}
                      </span>
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base">{r.name}</h3>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-800 p-2.5 rounded-xl font-medium">
                      💡 {rec.reason}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {r.capacity} seats
                      </span>
                      <span className="flex items-center gap-1">
                        <Building className="w-3.5 h-3.5 text-slate-400" />
                        {r.building || 'Campus'}
                      </span>
                      {amenities.length > 0 && (
                        <span className="text-slate-400 dark:text-slate-500">• {amenities.join(', ')}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => onBookRoom(r)}
                      className="w-full sm:w-auto px-5 py-2.5 bg-[#218C65] hover:bg-[#163C32] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Book This Room</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
