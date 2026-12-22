import { useEffect, useState } from 'react';
import { useAppData } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { PartnerSlot } from '../types';
import { partnersFromHere } from '../weddingDetails';
import { supabaseConfigured } from '../../services/supabase';
import { keepPhotoLocally, photoUrlFor, removePartnerPhoto, uploadPartnerPhoto } from '../../services/couplePhotos';

const photoField = (slot: PartnerSlot): 'partner1Photo' | 'partner2Photo' => (slot === 1 ? 'partner1Photo' : 'partner2Photo');

// Both partners' photos as seen from this phone ("you" and "your partner"),
// ready for an <Image>, plus setters for onboarding's two photo boxes.
// Signed in, a photo uploads so the other phone sees it too; local-only, it
// stays on this phone.
export function usePartnerPhotos() {
  const { data, update } = useAppData();
  const { userId } = useAuth();
  const { me, partner } = partnersFromHere(data.profile);
  const myValue = data.profile[photoField(me.slot)];
  const partnerValue = data.profile[photoField(partner.slot)];
  const [urls, setUrls] = useState<{ me: string | null; partner: string | null }>({ me: null, partner: null });

  useEffect(() => {
    let cancelled = false;
    Promise.all([photoUrlFor(myValue), photoUrlFor(partnerValue)])
      .then(([mine, theirs]) => !cancelled && setUrls({ me: mine, partner: theirs }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [myValue, partnerValue]);

  // Throws if the upload fails, so the screen can offer a retry instead of
  // saving a photo only this phone can see.
  const setPhoto = async (slot: PartnerSlot, localUri: string | null) => {
    const field = photoField(slot);
    const previous = data.profile[field];
    let next: string | null = null;
    if (localUri) {
      next =
        supabaseConfigured && userId
          ? await uploadPartnerPhoto(data.profile.weddingId, slot, localUri)
          : await keepPhotoLocally(slot, localUri);
    }
    update((prev) => ({ ...prev, profile: { ...prev.profile, [field]: next } }));
    if (previous && previous !== next) removePartnerPhoto(previous);
  };

  return {
    myPhotoUrl: urls.me,
    partnerPhotoUrl: urls.partner,
    setMyPhoto: (localUri: string | null) => setPhoto(me.slot, localUri),
    setPartnerPhoto: (localUri: string | null) => setPhoto(partner.slot, localUri),
  };
}
