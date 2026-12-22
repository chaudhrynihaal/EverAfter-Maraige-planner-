// Voice-note transcription.
//
// Goes through OpenRouter (the app's existing AI provider) using the
// chat-completions audio input part, which only some models accept. This is
// treated as strictly best-effort: no key, an unsupported model, an
// oversized file or any network error all resolve to null, and every caller
// carries on without a transcript. A montage never blocks on this, and a
// missing transcript just means no subtitle for that clip.

import { getStoredApiKey, getStoredModel } from './aiService';
import { readAsBase64 } from './memoryStorage';

// Base64 inflates by ~33%, and a 3-minute m4a is comfortably inside this.
// Anything larger is skipped rather than risking a multi-megabyte request.
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

const TRANSCRIPTION_PROMPT =
  'Transcribe this audio clip verbatim. Reply with the transcript text only — no quotes, no commentary, no speaker labels. If the audio has no intelligible speech, reply with exactly: [no speech]';

export async function transcribeVoiceNote(localUri: string, approxBytes: number | null): Promise<string | null> {
  if (approxBytes !== null && approxBytes > MAX_AUDIO_BYTES) return null;

  const apiKey = await getStoredApiKey();
  if (!apiKey) return null;

  const base64 = await readAsBase64(localUri);
  if (!base64) return null;

  const model = await getStoredModel();
  const format = localUri.toLowerCase().endsWith('.mp3') ? 'mp3' : 'm4a';

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://everafter.app',
        'X-Title': 'The Wedding Journal',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: TRANSCRIPTION_PROMPT },
              { type: 'input_audio', input_audio: { data: base64, format } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return null; // includes "this model can't take audio"
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return null;
    const text = content.trim();
    if (!text || text === '[no speech]') return null;
    return text;
  } catch {
    return null;
  }
}
