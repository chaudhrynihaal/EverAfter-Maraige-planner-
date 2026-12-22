import { useOriginStory } from './useOriginStory';

// There's no dedicated "profile picture" field on the couple's profile —
// the hub header's photo has always been the first photo attached to an
// Origin Story entry (Dashboard originated this). Shared here so every hub
// header (Budget, Planning, Guests, More) shows that same photo instead of
// falling back to initials everywhere except Dashboard.
export function useCouplePhoto(): string | null {
  const { entries } = useOriginStory();
  return entries.find((e) => e.photoUri)?.photoUri ?? null;
}
