// Sections 14.1 & 14.2: AI-assisted Mediator and "Ask Vera" bot.
// Talks to OpenRouter (an OpenAI-compatible chat completions API that can
// route to many models) rather than a single vendor's API directly.
//
// There used to be a shared OpenRouter key baked into the client
// (EXPO_PUBLIC_OPENROUTER_API_KEY) as the default for anyone without their
// own — that shipped inside every install, so anyone could extract it and
// run unlimited billed requests with no cap. The default path now goes
// through a Supabase Edge Function (supabase/functions/ai-proxy) that holds
// the real key server-side and enforces a daily cap per wedding, identified
// by the same wedding_id/weddingSecret pair used for RLS elsewhere. A key
// saved via Settings (in expo-secure-store, the device Keychain/Keystore)
// always takes priority over the proxy — that's the user's own key and
// bill, so it calls OpenRouter directly.

import * as SecureStore from 'expo-secure-store';

const API_KEY_STORAGE_KEY = 'everafter.ai_api_key';
const MODEL_STORAGE_KEY = 'everafter.ai_model';

const ENV_MODEL = process.env.EXPO_PUBLIC_OPENROUTER_MODEL || 'openai/gpt-4o-mini';
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Set once from AppDataContext, same as setWeddingSecret in services/supabase.ts.
let weddingId: string | null = null;
let weddingSecret: string | null = null;
export function setAIWeddingIdentity(id: string | null, secret: string | null): void {
  weddingId = id || null;
  weddingSecret = secret || null;
}

export async function getStoredApiKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(API_KEY_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function setStoredApiKey(key: string): Promise<void> {
  if (key.trim()) {
    await SecureStore.setItemAsync(API_KEY_STORAGE_KEY, key.trim());
  } else {
    await SecureStore.deleteItemAsync(API_KEY_STORAGE_KEY);
  }
}

export async function getStoredModel(): Promise<string> {
  try {
    const stored = await SecureStore.getItemAsync(MODEL_STORAGE_KEY);
    return stored || ENV_MODEL;
  } catch {
    return ENV_MODEL;
  }
}

export async function setStoredModel(model: string): Promise<void> {
  if (model.trim()) {
    await SecureStore.setItemAsync(MODEL_STORAGE_KEY, model.trim());
  } else {
    await SecureStore.deleteItemAsync(MODEL_STORAGE_KEY);
  }
}

// The chat UI is plain Text, not a markdown renderer, so any **bold**,
// *italic*, `code`, or # heading markers the model emits would otherwise
// show up as literal asterisks/backticks/hashes in the chat bubble. Strip
// them here, once, so every caller (Ask Vera, Mediator, invite ideas) gets
// clean plain text regardless of how well the model follows the "no
// markdown" instruction in its system prompt.
function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

// The user's own key: calls OpenRouter directly (their bill, their key —
// no proxy involved).
async function callAIWithOwnKey(apiKey: string, systemPrompt: string, userMessage: string): Promise<string | null> {
  const model = await getStoredModel();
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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const content = json.choices?.[0]?.message?.content;
    return typeof content === 'string' ? stripMarkdown(content) : null;
  } catch {
    return null;
  }
}

// No user key: goes through the ai-proxy Edge Function instead of calling
// OpenRouter directly — that's what holds the real key and caps usage per
// wedding (see supabase/functions/ai-proxy). Requires the same
// wedding_id/weddingSecret pair set via setAIWeddingIdentity.
async function callAIWithProxy(systemPrompt: string, userMessage: string): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !weddingId || !weddingSecret) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-proxy`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'x-wedding-id': weddingId,
        'x-wedding-secret': weddingSecret,
      },
      body: JSON.stringify({ systemPrompt, userMessage }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return typeof json.content === 'string' ? stripMarkdown(json.content) : null;
  } catch {
    return null;
  }
}

export async function callAI(systemPrompt: string, userMessage: string): Promise<string | null> {
  const apiKey = await getStoredApiKey();
  return apiKey ? callAIWithOwnKey(apiKey, systemPrompt, userMessage) : callAIWithProxy(systemPrompt, userMessage);
}

export const VERA_SYSTEM_PROMPT =
  "You are Vera — think of yourself as the user's personal marriage and wedding-planning assistant, like a close friend who happens to know everything about weddings, not a formal consultant. Talk casually and warmly: use contractions, keep it conversational, no corporate or stiff language. Give practical, specific advice they can actually use, not generic fluff. Keep it concise unless they ask for more detail. Reply in plain text only — no markdown, no asterisks, no bold, no headings.";

export const MEDIATOR_SYSTEM_PROMPT =
  'Act as a neutral wedding mediator. Provide a compromise that considers both perspectives and suggests a budget or task reallocation. Reply in plain text only — no markdown, no asterisks, no bold, no headings.';

export const MEDIATOR_FALLBACK_TIPS = [
  'Split the guest list equally between both families.',
  'Reallocate 10% of the decor budget toward catering.',
  'Alternate final say: one partner decides venue, the other decides catering.',
  'Set a shared "non-negotiables" list capped at 3 items each, then compromise on everything else.',
  'Bring in a neutral third party (planner or trusted friend) to break ties.',
];

export const VERA_QUICK_PROMPTS = [
  'Write a wedding plan',
  'What is the average catering cost in my city?',
  'How to handle a difficult mother-in-law?',
];
