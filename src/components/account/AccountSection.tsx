import React, { useCallback, useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ListRow } from '../ListRow';
import { Button } from '../Button';
import { BottomSheet } from '../BottomSheet';
import { InviteCodeCard } from './InviteCodeCard';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useAuth } from '../../storage/AuthContext';
import { useProfile } from '../../storage/repositories/useProfile';
import { createInvite, signOut, weddingMembers } from '../../services/auth';
import { loadOutbox, resetSyncState } from '../../services/entitySync';
import { unregisterPushToken } from '../../services/pushNotifications';
import { PartnerStatus, partnerStatus } from '../../storage/partnerStatus';

// Settings ▸ Account: who's signed in, whether the partner has joined, a
// fresh invite code whenever one is needed (the one made at claim time
// expires after three days), and sign-out. Before this, sign-out lived only
// on the link screen, which a linked account never sees again.
//
// Only rendered when someone is signed in — SettingsScreen checks.
export function AccountSection() {
  const { colors, spacing } = useTheme();
  const { userId, email } = useAuth();
  const { profile } = useProfile();
  const [status, setStatus] = useState<PartnerStatus | 'checking' | 'unknown'>('checking');
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // On focus rather than mount: the usual way to find out the partner has
  // joined is to come back to this screen after sending them the code.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      weddingMembers(profile.weddingId)
        .then((members) => !cancelled && setStatus(partnerStatus(members, userId)))
        .catch(() => !cancelled && setStatus('unknown'));
      return () => {
        cancelled = true;
      };
    }, [userId, profile.weddingId])
  );

  const invite = async () => {
    setBusy(true);
    try {
      setInviteCode(await createInvite(profile.weddingId));
    } catch (e: any) {
      Alert.alert('Couldn’t make a code', e?.message ?? 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const confirmSignOut = async () => {
    // Edits still waiting to reach the partner are dropped from the queue on
    // sign-out (the next account on this phone may belong to a different
    // wedding), so say so when there are any. They stay on this phone.
    const pending = (await loadOutbox()).length;
    Alert.alert(
      'Sign out?',
      pending > 0
        ? `${pending} change${pending === 1 ? ' hasn’t' : 's haven’t'} reached your partner yet and won’t be sent. Everything stays on this phone.`
        : 'Your plan stays on this phone. Sign back in to keep planning together.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: async () => {
            await resetSyncState();
            // While still signed in: the next account on this phone shouldn't
            // get this one's pushes.
            await unregisterPushToken();
            // RootNavigator swaps to the sign-in screen as soon as the session
            // clears, so there's nothing to navigate here.
            await signOut().catch((e: any) => Alert.alert('Couldn’t sign out', e?.message ?? 'Try again.'));
          },
        },
      ]
    );
  };

  const subtitle =
    status === 'joined'
      ? 'Your partner has joined — you’re planning together'
      : status === 'waiting'
        ? 'Waiting for your partner to join'
        : status === 'unknown'
          ? 'Couldn’t check your partner right now'
          : 'Checking…';

  return (
    <>
      <ListRow
        title={email ?? 'Signed in'}
        subtitle={subtitle}
        left={
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: status === 'joined' ? colors.success : colors.disabled,
            }}
          />
        }
        last
      />
      {status !== 'joined' && status !== 'checking' && (
        <Button
          label={busy ? 'Making a code…' : 'Invite your partner'}
          onPress={invite}
          disabled={busy}
          fullWidth
          style={{ marginTop: spacing.sm }}
        />
      )}
      <Button label="Sign out" variant="tertiary" onPress={confirmSignOut} style={{ alignSelf: 'flex-start', marginTop: spacing.sm }} />

      <BottomSheet visible={!!inviteCode} onClose={() => setInviteCode(null)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>Invite your partner</Text>
        {!!inviteCode && <InviteCodeCard code={inviteCode} />}
        <View style={{ height: spacing.lg }} />
      </BottomSheet>
    </>
  );
}
