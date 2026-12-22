import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../AuthContext';
import { useProfile } from './useProfile';
import { fetchWeddingSecret, myWeddingIds, weddingMembers } from '../../services/auth';
import { supabaseConfigured } from '../../services/supabase';
import { linkedWeddingId, profilePatchForLink } from '../linkPlan';
import { useAppData } from '../AppDataContext';
import { adoptSharedWedding } from '../syncDomains';
import { slotForMembership } from '../weddingDetails';
import { markSchemaCurrent, resetSyncState } from '../../services/entitySync';

// Answers "is this account attached to a wedding yet?" — the gate between
// signing in and using the app.
//
// Also covers the case that makes a second phone work at all: a partner who
// already joined, reinstalling or signing in somewhere new. Their account is
// already a member, so instead of asking them to link again, this adopts the
// wedding their account belongs to.
//
// Every successful check also lines this phone's weddingSecret up with the
// server's. That's what repairs a partner's phone that joined before the
// secret was handed over on join (see supabase/partner_secret.sql).
export function useWeddingLink() {
  const { userId, ready: authReady } = useAuth();
  const { profile, setProfile } = useProfile();
  const { update } = useAppData();
  const [checking, setChecking] = useState(true);
  const [linked, setLinked] = useState(false);

  // Read at call time rather than captured: check() is only recreated when
  // the signed-in user changes, but a recheck right after joining has to see
  // the weddingId the join just wrote.
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const check = useCallback(async () => {
    if (!supabaseConfigured || !authReady) return;
    if (!userId) {
      setLinked(false);
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const weddingId = linkedWeddingId(await myWeddingIds(), profileRef.current.weddingId);
      if (!weddingId) {
        setLinked(false);
        return;
      }
      // A failed fetch keeps the phone's current secret: being linked with a
      // possibly-stale secret beats being thrown back to the link screen.
      const serverSecret = await fetchWeddingSecret(weddingId).catch(() => null);
      const patch = profilePatchForLink(profileRef.current, weddingId, serverSecret);
      if (patch?.weddingId) {
        // A different wedding than this phone has been using: whatever is
        // here (often just first-launch demo data) gets replaced by the
        // shared plan, exactly as when joining with a code. fromSync keeps
        // the clearing itself from being pushed as deletions.
        // Which partner this account is decides "you" vs "your partner".
        const me = (await weddingMembers(weddingId).catch(() => [])).find((m) => m.userId === userId);
        const mySlot = slotForMembership(me?.role ?? 'partner');
        await resetSyncState();
        await markSchemaCurrent();
        update((prev) => adoptSharedWedding(prev, { ...patch, weddingId: patch.weddingId!, mySlot }), { fromSync: true });
      } else if (patch) {
        setProfile(patch);
      }
      setLinked(true);
    } catch {
      // Offline at launch. Assume the last known state rather than throwing
      // someone back to the linking screen with no way to proceed — an
      // already-linked device keeps working offline, which is the point.
      setLinked((prev) => prev || !!profileRef.current.weddingId);
    } finally {
      setChecking(false);
    }
    // The profile is read through profileRef instead of being a dependency:
    // setProfile above changes it, and re-running on that would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, authReady]);

  useEffect(() => {
    check();
  }, [check]);

  return { linked, checking, recheck: check };
}
