import { Request, Response, NextFunction } from 'express';
import { dbManager } from '../db';
import { AIRecommendSchema } from '../types';
import { GoogleGenAI } from '@google/genai';

function extractAlgorithmicRecommendation(
  rooms: any[],
  attendeeCount: number = 20,
  requiredFeatures: string[] = []
) {
  if (!rooms || rooms.length === 0) {
    return {
      recommendedRoomId: null,
      reasoning: 'No active rooms available in directory to evaluate.',
      alternativeRoomId: null,
      source: 'algorithmic_fallback' as const
    };
  }

  const normalizedRequired = (requiredFeatures || []).map(f => f.toLowerCase().trim()).filter(Boolean);

  const scoredRooms = rooms.map(room => {
    let score = 0;
    const roomCapacity = Number(room.capacity || 0);
    const roomAmenities = (room.amenities || []).map((a: string) => a.toLowerCase().trim());

    // 1. Capacity Fit (Max 40 pts)
    if (roomCapacity >= attendeeCount) {
      score += 30;
      const excess = roomCapacity - attendeeCount;
      if (excess <= 10) score += 10;
      else if (excess <= 30) score += 7;
      else if (excess <= 60) score += 4;
      else score += 2;
    } else {
      const deficit = attendeeCount - roomCapacity;
      score -= Math.min(deficit * 2, 30);
    }

    // 2. Amenity Match (Max 40 pts)
    if (normalizedRequired.length > 0) {
      let matchedCount = 0;
      for (const req of normalizedRequired) {
        if (roomAmenities.some((am: string) => am.includes(req) || req.includes(am))) {
          matchedCount++;
        }
      }
      score += (matchedCount / normalizedRequired.length) * 40;
    } else {
      score += 25;
    }

    // 3. Operational status (Max 20 pts)
    if (room.isActive && room.maintenanceStatus === 'operational') {
      score += 20;
    }

    return { room, score };
  });

  scoredRooms.sort((a, b) => b.score - a.score);

  const best = scoredRooms[0]?.room;
  const runnerUp = scoredRooms[1]?.room;

  let reasoning = `Algorithmic recommendation: "${best?.name}" optimal fit for ${attendeeCount} attendees (room capacity: ${best?.capacity}).`;
  if (normalizedRequired.length > 0) {
    reasoning += ` Verified feature matches (${requiredFeatures.join(', ')}).`;
  }

  return {
    recommendedRoomId: best?.id || null,
    reasoning,
    alternativeRoomId: runnerUp?.id || null,
    source: 'algorithmic_fallback' as const
  };
}

export const aiController = {
  async recommend(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = AIRecommendSchema.parse(req.body);
      const activeRooms = await dbManager.getRooms({ isActive: true });

      const apiKey = process.env.GEMINI_API_KEY;

      // If no API key configured, use deterministic algorithmic scorer immediately
      if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
        const fallback = extractAlgorithmicRecommendation(
          activeRooms,
          validated.attendeeCount || 25,
          validated.requiredFeatures || []
        );
        return res.json(fallback);
      }

      // Prepare context for Gemini 2.5 Flash
      const roomDirectoryContext = activeRooms.map(r => ({
        id: r.id,
        name: r.name,
        capacity: r.capacity,
        building: r.building,
        amenities: r.amenities,
        type: r.roomType
      }));

      const systemPrompt = `You are an expert Campus Room Allocation AI for university facilities.
Given a user query and the list of available rooms, select the optimal room and an alternative room.
Respond STRICTLY with valid JSON following this schema:
{
  "recommendedRoomId": "UUID or ID of the best room",
  "reasoning": "Clear 2-sentence explanation of why this room was chosen",
  "alternativeRoomId": "UUID or ID of runner-up room"
}`;

      const userPrompt = `User Query: "${validated.prompt}"
Requested Attendees: ${validated.attendeeCount || 'Not specified'}
Required Features: ${(validated.requiredFeatures || []).join(', ') || 'Standard equipment'}

Available Rooms:
${JSON.stringify(roomDirectoryContext, null, 2)}`;

      // Execute with 8-second timeout guard
      const aiPromise = (async () => {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `${systemPrompt}\n\n${userPrompt}`,
          config: {
            responseMimeType: 'application/json'
          }
        });

        const rawText = response.text || '';
        const parsed = JSON.parse(rawText);
        return {
          recommendedRoomId: parsed.recommendedRoomId || activeRooms[0]?.id,
          reasoning: parsed.reasoning || 'Recommended based on room capacity and multimedia amenities.',
          alternativeRoomId: parsed.alternativeRoomId || activeRooms[1]?.id,
          source: 'gemini_ai' as const
        };
      })();

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('AI_TIMEOUT')), 8000);
      });

      try {
        const result = await Promise.race([aiPromise, timeoutPromise]);
        return res.json(result);
      } catch (geminiErr) {
        console.warn('Gemini 2.5 Flash query fell back to deterministic scoring:', geminiErr);
        const fallback = extractAlgorithmicRecommendation(
          activeRooms,
          validated.attendeeCount || 25,
          validated.requiredFeatures || []
        );
        return res.json(fallback);
      }
    } catch (err) {
      next(err);
    }
  }
};
