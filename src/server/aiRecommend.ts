import { findBookingConflicts } from '../lib/conflictSolver.js';

export interface RoomCandidate {
  id: string;
  name: string;
  capacity: number;
  features?: string[];
  facilities?: string[];
  amenities?: string[];
  equipment?: string[];
  building?: string;
  floor?: string | number;
  category?: string;
  roomType?: string;
  department?: string;
  isActive?: boolean;
  operationalStatus?: string;
  maintenanceStatus?: string;
  requiresApproval?: boolean;
  bufferMinutes?: number;
}

export interface RecommendationRequest {
  prompt?: string;
  rooms?: RoomCandidate[];
  bookings?: any[];
  maintenanceBlocks?: any[];
  pendingBlocksAvailability?: boolean;
  attendeeCount?: number;
  requiredFeatures?: string[];
  building?: string;
  roomType?: string;
  purpose?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
}

export interface RankedRoomRecommendation {
  roomId: string;
  roomName: string;
  score: number;
  reasons: string[];
  isAvailableForRequestedSlot: boolean;
  requiresApproval: boolean;
}

export interface RecommendationResponse {
  recommendedRoomId: string | null;
  reasoning: string;
  alternativeRoomId?: string | null;
  rankedRooms?: RankedRoomRecommendation[];
  source: 'gemini_ai' | 'algorithmic_fallback';
  availabilityChecked: boolean;
  disclaimer: string;
}

function normalizeIsoSlot(date?: string, startTime?: string, endTime?: string): { startIso?: string; endIso?: string } {
  if (!startTime || !endTime) return {};
  if (startTime.includes('T') && endTime.includes('T')) {
    return {
      startIso: new Date(startTime).toISOString(),
      endIso: new Date(endTime).toISOString()
    };
  }
  if (date) {
    return {
      startIso: new Date(`${date}T${startTime}:00+05:30`).toISOString(),
      endIso: new Date(`${date}T${endTime}:00+05:30`).toISOString()
    };
  }
  return {};
}

/**
 * Multi-factor deterministic room allocation scorer:
 * 1. Availability & Operational Status (hard filter)
 * 2. Capacity Suitability & Efficient Utilization (avoid huge empty halls for small groups)
 * 3. Equipment Match
 * 4. Room Type Match
 * 5. Building Preference
 */
export function computeAlgorithmicRecommendation(
  rooms: RoomCandidate[],
  attendeeCount: number = 20,
  requiredFeatures: string[] = [],
  options?: {
    building?: string;
    roomType?: string;
    bookings?: any[];
    maintenanceBlocks?: any[];
    pendingBlocksAvailability?: boolean;
    date?: string;
    startTime?: string;
    endTime?: string;
    prompt?: string;
  }
): RecommendationResponse {
  const disclaimer = 'Recommendation only — this does not reserve a room until you submit a booking request.';
  if (!rooms || rooms.length === 0) {
    return {
      recommendedRoomId: null,
      reasoning: 'No rooms exist in the campus directory to evaluate.',
      source: 'algorithmic_fallback',
      availabilityChecked: false,
      disclaimer
    };
  }

  const { startIso, endIso } = normalizeIsoSlot(options?.date, options?.startTime, options?.endTime);
  const availabilityChecked = Boolean(startIso && endIso && options?.bookings);

  // Extract natural-language hints from prompt if structured params not specified
  const promptLower = (options?.prompt || '').toLowerCase();
  const normalizedRequired = [...requiredFeatures].map((f) => f.toLowerCase().trim()).filter(Boolean);
  if (normalizedRequired.length === 0 && promptLower) {
    const hints = ['projector', 'whiteboard', 'smart board', 'video conferencing', 'ac', 'workstation', 'microphone', 'wi-fi', 'lan', 'gpu', '4k display'];
    for (const h of hints) {
      if (promptLower.includes(h)) normalizedRequired.push(h);
    }
  }

  let inferredAttendees = attendeeCount;
  if (attendeeCount === 20 && promptLower) {
    const numMatch = promptLower.match(/(\d+)\s*(people|students|attendees|participants|seats|members|persons)/i);
    if (numMatch) {
      inferredAttendees = Math.max(1, parseInt(numMatch[1], 10));
    }
  }

  let inferredRoomType = options?.roomType?.toLowerCase().trim();
  if (!inferredRoomType && promptLower) {
    if (promptLower.includes('lab') || promptLower.includes('workstation')) inferredRoomType = 'laboratory';
    else if (promptLower.includes('conference')) inferredRoomType = 'conference room';
    else if (promptLower.includes('seminar')) inferredRoomType = 'seminar room';
    else if (promptLower.includes('lecture')) inferredRoomType = 'lecture hall';
    else if (promptLower.includes('meeting')) inferredRoomType = 'meeting room';
    else if (promptLower.includes('class')) inferredRoomType = 'classroom';
  }

  // Filter strictly to operational rooms with real availability (never claim unavailable room is free)
  const candidates = rooms.filter((r) => {
    if (r.isActive === false) return false;
    if (r.operationalStatus && r.operationalStatus !== 'available') return false;
    if (r.maintenanceStatus && r.maintenanceStatus !== 'operational') return false;

    if (startIso && endIso) {
      const conflict = findBookingConflicts(
        r.id,
        startIso,
        endIso,
        options?.bookings || [],
        rooms as any,
        undefined,
        {
          pendingBlocksAvailability: options?.pendingBlocksAvailability ?? false,
          maintenanceBlocks: options?.maintenanceBlocks || [],
          attendeeCount: inferredAttendees
        }
      );
      if (conflict) return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    return {
      recommendedRoomId: null,
      reasoning: availabilityChecked
        ? 'No operational rooms are free during your requested date and time window. Please try another time slot.'
        : 'No operational rooms are currently available in the directory.',
      rankedRooms: [],
      source: 'algorithmic_fallback',
      availabilityChecked,
      disclaimer
    };
  }

  const scoredRooms = candidates.map((room) => {
    let score = 0;
    const reasons: string[] = [];
    const roomCapacity = Number(room.capacity || 0);
    const roomFeatures = Array.from(
      new Set([
        ...(room.equipment || []),
        ...(room.amenities || []),
        ...(room.features || []),
        ...(room.facilities || [])
      ])
    )
      .map((f) => String(f).toLowerCase().trim())
      .filter(Boolean);

    // 1. Capacity suitability & utilization efficiency
    if (roomCapacity >= inferredAttendees) {
      score += 50;
      const ratio = roomCapacity / Math.max(1, inferredAttendees);
      if (ratio <= 1.35) {
        score += 30;
        reasons.push(`Right-sized capacity (${roomCapacity} seats for ${inferredAttendees} attendees)`);
      } else if (ratio <= 2.0) {
        score += 22;
        reasons.push(`Comfortable capacity (${roomCapacity} seats for ${inferredAttendees} attendees)`);
      } else if (ratio <= 4.0) {
        score += 12;
        reasons.push(`Fits ${inferredAttendees} attendees (${roomCapacity} seats)`);
      } else {
        score += 4; // Penalize putting 5 people in a 180-seat hall
      }
    } else {
      const deficit = inferredAttendees - roomCapacity;
      score -= Math.min(deficit * 3, 60);
    }

    // 2. Equipment match
    if (normalizedRequired.length > 0) {
      let matchedCount = 0;
      const matchedNames: string[] = [];
      for (const req of normalizedRequired) {
        if (roomFeatures.some((rf) => rf.includes(req) || req.includes(rf))) {
          matchedCount++;
          matchedNames.push(req);
        }
      }
      const eqScore = Math.round((matchedCount / normalizedRequired.length) * 40);
      score += eqScore;
      if (matchedCount > 0) {
        reasons.push(`Equipment matched (${matchedCount}/${normalizedRequired.length}): ${matchedNames.join(', ')}`);
      }
    } else {
      score += 15;
    }

    // 3. Room Type preference
    const rType = String(room.roomType || room.category || '').toLowerCase();
    if (inferredRoomType && rType.includes(inferredRoomType)) {
      score += 20;
      reasons.push(`Room type matches "${room.roomType || room.category}"`);
    }

    // 4. Building preference
    if (
      options?.building &&
      options.building !== 'all' &&
      String(room.building || '').toLowerCase().includes(options.building.toLowerCase())
    ) {
      score += 15;
      reasons.push(`Located in preferred building (${room.building})`);
    }

    if (availabilityChecked) {
      reasons.push('Verified open in schedule for requested time');
    }

    return {
      room,
      score,
      reasons
    };
  });

  scoredRooms.sort((a, b) => b.score - a.score);

  const best = scoredRooms[0];
  const runnerUp = scoredRooms[1];

  const rankedRooms: RankedRoomRecommendation[] = scoredRooms.slice(0, 5).map((item) => ({
    roomId: item.room.id,
    roomName: item.room.name,
    score: Math.max(0, Math.round(item.score)),
    reasons: item.reasons,
    isAvailableForRequestedSlot: true,
    requiresApproval: item.room.requiresApproval !== false
  }));

  let reasoning = `Recommended "${best.room.name}" (${best.room.capacity} seats${best.room.building ? `, ${best.room.building}` : ''}) for ${inferredAttendees} attendees.`;
  if (best.reasons.length > 0) {
    reasoning += ` Key factors: ${best.reasons.join('; ')}.`;
  }

  return {
    recommendedRoomId: best.room.id,
    reasoning,
    alternativeRoomId: runnerUp && runnerUp.room.id !== best.room.id ? runnerUp.room.id : null,
    rankedRooms,
    source: 'algorithmic_fallback',
    availabilityChecked,
    disclaimer
  };
}

export function validateRecommendationPayload(body: any): {
  valid: boolean;
  error?: string;
  sanitized?: RecommendationRequest;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a valid JSON object.' };
  }

  let prompt: string | undefined = undefined;
  if (body.prompt !== undefined) {
    if (typeof body.prompt !== 'string') {
      return { valid: false, error: 'Prompt must be a string.' };
    }
    if (body.prompt.length > 1000) {
      return { valid: false, error: 'Prompt exceeds maximum length of 1000 characters.' };
    }
    prompt = body.prompt.trim();
  }

  let attendeeCount = 20;
  if (body.attendeeCount !== undefined && body.attendeeCount !== null && body.attendeeCount !== '') {
    const num = Number(body.attendeeCount);
    if (isNaN(num) || num <= 0 || num > 5000) {
      return { valid: false, error: 'attendeeCount must be an integer between 1 and 5000.' };
    }
    attendeeCount = Math.floor(num);
  }

  let requiredFeatures: string[] = [];
  if (body.requiredFeatures !== undefined) {
    if (!Array.isArray(body.requiredFeatures)) {
      return { valid: false, error: 'requiredFeatures must be an array of strings.' };
    }
    if (body.requiredFeatures.length > 30) {
      return { valid: false, error: 'requiredFeatures cannot exceed 30 items.' };
    }
    requiredFeatures = body.requiredFeatures
      .filter((item: any) => typeof item === 'string' && item.trim().length > 0)
      .map((item: string) => item.slice(0, 100).trim());
  }

  let rooms: RoomCandidate[] = [];
  if (body.rooms !== undefined) {
    if (!Array.isArray(body.rooms)) {
      return { valid: false, error: 'rooms must be an array of room objects.' };
    }
    if (body.rooms.length > 100) {
      return { valid: false, error: 'rooms array cannot exceed 100 items for AI evaluation.' };
    }
    rooms = body.rooms
      .filter((r: any) => r && typeof r === 'object' && (r.id || r.roomId))
      .map((r: any) => ({
        id: String(r.id || r.roomId),
        name: String(r.name || r.roomName || 'Unnamed Room'),
        capacity: Number(r.capacity || 0),
        equipment: Array.isArray(r.equipment) ? r.equipment : undefined,
        amenities: Array.isArray(r.amenities) ? r.amenities : undefined,
        features: Array.isArray(r.features) ? r.features : (Array.isArray(r.facilities) ? r.facilities : []),
        facilities: Array.isArray(r.facilities) ? r.facilities : [],
        building: r.building ? String(r.building) : undefined,
        floor: r.floor,
        roomType: r.roomType || r.category,
        isActive: r.isActive,
        operationalStatus: r.operationalStatus,
        maintenanceStatus: r.maintenanceStatus,
        requiresApproval: r.requiresApproval,
        bufferMinutes: r.bufferMinutes
      }));
  }

  return {
    valid: true,
    sanitized: {
      prompt,
      attendeeCount,
      requiredFeatures,
      rooms,
      bookings: Array.isArray(body.bookings) ? body.bookings : undefined,
      maintenanceBlocks: Array.isArray(body.maintenanceBlocks) ? body.maintenanceBlocks : undefined,
      pendingBlocksAvailability: Boolean(body.pendingBlocksAvailability),
      building: body.building ? String(body.building) : undefined,
      roomType: body.roomType ? String(body.roomType) : undefined,
      purpose: body.purpose ? String(body.purpose) : undefined,
      date: body.date ? String(body.date) : undefined,
      startTime: body.startTime ? String(body.startTime) : undefined,
      endTime: body.endTime ? String(body.endTime) : undefined
    }
  };
}

export async function handleAiRecommend(body: any): Promise<RecommendationResponse> {
  const validation = validateRecommendationPayload(body);
  if (!validation.valid || !validation.sanitized) {
    throw new Error(validation.error || 'Invalid request payload');
  }

  const s = validation.sanitized;
  const rooms = s.rooms || [];

  const algorithmicResult = computeAlgorithmicRecommendation(
    rooms,
    s.attendeeCount ?? 20,
    s.requiredFeatures ?? [],
    {
      building: s.building,
      roomType: s.roomType,
      bookings: s.bookings,
      maintenanceBlocks: s.maintenanceBlocks,
      pendingBlocksAvailability: s.pendingBlocksAvailability,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      prompt: s.prompt
    }
  );

  if (!algorithmicResult.recommendedRoomId) {
    return algorithmicResult;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return algorithmicResult;
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });

    // Only pass rooms already verified as operational & available for the requested slot
    const verifiedIds = new Set((algorithmicResult.rankedRooms || []).map((r) => r.roomId));
    const verifiedCandidates = rooms.filter((r) => verifiedIds.has(r.id));

    const systemInstruction = `You are a University Campus Room Allocator Assistant.
ONLY select from the VERIFIED AVAILABLE rooms below (do NOT invent room names or IDs):
${JSON.stringify(verifiedCandidates, null, 2)}

Return strict JSON:
{
  "recommendedRoomId": "string (must match an id above)",
  "reasoning": "2 concise sentences explaining capacity fit, equipment match, room type, and verified availability",
  "alternativeRoomId": "string or null"
}`;

    const userPrompt = `Request: "${s.prompt || 'Campus session'}"
Attendees: ${s.attendeeCount}
Purpose: ${s.purpose || 'Academic / Meeting'}
Preferred Building: ${s.building || 'Any'}
Preferred Type: ${s.roomType || 'Any'}
Required Equipment: ${(s.requiredFeatures || []).join(', ') || 'Standard'}`;

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('AI generation timed out after 8000ms')), 8000);
    });

    const aiPromise = ai.models.generateContent({
      model: modelName,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json'
      }
    });

    const response = await Promise.race([aiPromise, timeoutPromise]);
    const text = response.text;

    if (text) {
      const parsed = JSON.parse(text);
      const validPrimary = verifiedCandidates.find((r) => r.id === parsed.recommendedRoomId);
      if (validPrimary) {
        const validAlt = verifiedCandidates.find((r) => r.id === parsed.alternativeRoomId && r.id !== validPrimary.id);
        return {
          ...algorithmicResult,
          recommendedRoomId: validPrimary.id,
          reasoning: parsed.reasoning || algorithmicResult.reasoning,
          alternativeRoomId: validAlt?.id || algorithmicResult.alternativeRoomId,
          source: 'gemini_ai'
        };
      }
    }

    return algorithmicResult;
  } catch (err: any) {
    console.warn(`[AIRecommend] Gemini invocation fell back (${err.message}).`);
    return algorithmicResult;
  }
}
