// AI highlight-reel curation. Only ever sends METADATA — captions, moods,
// event tags, timestamps. Photos, video and audio never leave the device
// for this; the model is picking from a list, not looking at the media.

import { callAI } from './aiService';
import { Memory, MemoryMood } from '../storage/types';

export interface CurationPick {
  memoryId: string;
  reason: string;
}

export interface CurationResult {
  picks: CurationPick[];
  usedAI: boolean;
}

const CURATION_SYSTEM_PROMPT =
  'You are helping a couple pick the most memorable moments from their wedding-preparation journal for a short highlight video. ' +
  'You will be given a numbered list of moments with an id, a mood tag, an event name, a date and an optional caption. ' +
  'Choose the ones that would land hardest emotionally in a highlight reel — the funniest, the most moving, the sweetest — and rank them best-first. ' +
  'Reply with JSON only, no prose before or after, in exactly this shape: {"picks":[{"id":"the-id","reason":"a short human sentence"}]}. ' +
  'The reason must be one short sentence explaining why that moment made the cut. Do not invent ids that were not in the list.';

// Weights for the fallback (and as a tiebreaker signal for what "emotionally
// significant" means here) — Funny/Emotional/Sweet are the moods people
// actually rewatch.
const MOOD_WEIGHT: Record<MemoryMood, number> = {
  funny: 3,
  emotional: 3,
  sweet: 3,
  surprising: 2,
  chaos: 1,
};

export async function curateHighlights(memories: Memory[], limit: number): Promise<CurationResult> {
  const eligible = memories.filter((m) => m.privacy === 'shareable');
  if (eligible.length === 0) return { picks: [], usedAI: false };
  if (eligible.length <= limit) {
    return { picks: eligible.map((m) => ({ memoryId: m.id, reason: 'Included — your journal is still short.' })), usedAI: false };
  }

  const manifest = eligible
    .map((m) => {
      const parts = [
        `id: ${m.id}`,
        `type: ${m.type}`,
        `mood: ${m.mood ?? 'untagged'}`,
        `event: ${m.eventTag ?? 'unspecified'}`,
        `date: ${m.capturedAt.slice(0, 10)}`,
      ];
      const text = m.caption || m.transcript || '';
      if (text) parts.push(`caption: ${text.slice(0, 200)}`);
      return parts.join(' | ');
    })
    .join('\n');

  const response = await callAI(
    CURATION_SYSTEM_PROMPT,
    `Pick at most ${limit} moments from this list:\n\n${manifest}`
  );

  const parsed = response ? parsePicks(response, eligible) : null;
  if (parsed && parsed.length > 0) {
    return { picks: parsed.slice(0, limit), usedAI: true };
  }
  // No key, timeout, malformed JSON, hallucinated ids — all land here, and
  // the user still gets a sensible reel rather than an error.
  return { picks: heuristicPicks(eligible, limit), usedAI: false };
}

// The model is told to return bare JSON but sometimes wraps it in a fence or
// a sentence, and the shared callAI() strips markdown on the way through —
// so pull out the outermost object rather than trusting the whole string.
function parsePicks(response: string, eligible: Memory[]): CurationPick[] | null {
  const start = response.indexOf('{');
  const end = response.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const json = JSON.parse(response.slice(start, end + 1));
    if (!Array.isArray(json?.picks)) return null;
    const validIds = new Set(eligible.map((m) => m.id));
    const seen = new Set<string>();
    const picks: CurationPick[] = [];
    for (const raw of json.picks) {
      const id = typeof raw?.id === 'string' ? raw.id : null;
      if (!id || !validIds.has(id) || seen.has(id)) continue;
      seen.add(id);
      picks.push({
        memoryId: id,
        reason: typeof raw?.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : 'Picked as a highlight.',
      });
    }
    return picks;
  } catch {
    return null;
  }
}

export function heuristicPicks(memories: Memory[], limit: number): CurationPick[] {
  return [...memories]
    .map((m) => ({
      memory: m,
      score:
        (m.mood ? MOOD_WEIGHT[m.mood] : 0) +
        (m.caption.trim() ? 1 : 0) +
        (m.transcript?.trim() ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score || b.memory.capturedAt.localeCompare(a.memory.capturedAt))
    .slice(0, limit)
    .map(({ memory }) => ({
      memoryId: memory.id,
      reason: memory.mood
        ? `Tagged ${memory.mood} — those tend to be the ones worth rewatching.`
        : 'One of your most recent moments.',
    }));
}
