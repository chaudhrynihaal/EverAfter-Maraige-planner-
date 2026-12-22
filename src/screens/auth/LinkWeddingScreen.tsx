import React, { useState } from 'react';
import { Text, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { InviteCodeCard } from '../../components/account/InviteCodeCard';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useProfile } from '../../storage/repositories/useProfile';
import { useAppData } from '../../storage/AppDataContext';
import { useAuth } from '../../storage/AuthContext';
import { claimWedding, createInvite, fetchWeddingSecret, redeemInvite, signOut } from '../../services/auth';
import { enqueue, markSchemaCurrent, resetSyncState } from '../../services/entitySync';
import { ALL_SYNCED_DOMAINS, adoptSharedWedding, refsFor } from '../../storage/syncDomains';

// The step between "signed in" and "using the app": this account has to be
// attached to exactly one wedding, either the one already on this phone or
// the partner's.
//
// onLinked asks the root navigator to re-check membership and move on. It
// only checks by itself when the signed-in user changes, so without this
// call both paths below would leave the person here until a restart.
export function LinkWeddingScreen({ onLinked }: { onLinked: () => void }) {
  const { colors, spacing } = useTheme();
  const { profile, setProfile } = useProfile();
  const { data, replaceAll } = useAppData();
  const { email } = useAuth();
  const [code, setCode] = useState('');
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const guestCount = data.guests.length;

  const claim = async () => {
    setBusy(true);
    setError(null);
    try {
      await claimWedding(profile.weddingId);
      // Whoever claims is partner 1 (see weddingDetails.slotForMembership).
      setProfile({ mySlot: 1 });
      // Upload the whole plan as it stands. Only later edits would be queued
      // otherwise, and the partner would join to an empty wedding.
      await enqueue(refsFor(data, ALL_SYNCED_DOMAINS));
      await markSchemaCurrent();
      const generated = await createInvite(profile.weddingId);
      setInviteCode(generated);
    } catch (e: any) {
      setError(e?.message ?? 'Could not set this up.');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    // Joining adopts the partner's wedding, which means the shared parts of
    // what's on this phone are replaced. Worth being blunt about rather than
    // discovering it afterwards.
    Alert.alert(
      'Join your partner’s plan?',
      'Joining replaces the plan on this phone with your partner’s: guests, tasks, budget, vendors, seating and the rest. Your Vault and your chats with Vera stay on this phone. If there’s anything here you want to keep, back it up first (More ▸ Backup).',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Join',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            setError(null);
            try {
              const joinedWeddingId = await redeemInvite(code);
              // The shared wedding's secret, not this phone's own — without it
              // every guest upload, QR code and AI request from this phone is
              // rejected. If it can't be fetched right now, the link check
              // that runs after onLinked() retries and adopts it.
              const joinedSecret = await fetchWeddingSecret(joinedWeddingId).catch(() => data.profile.weddingSecret);
              // Order matters. Clear the queue first, then write through
              // replaceAll rather than update: update() diffs and queues
              // what changed, so emptying the local plan that way would push
              // a tombstone per entity — into the partner's wedding,
              // deleting theirs. replaceAll skips the diff.
              await resetSyncState();
              await markSchemaCurrent();
              replaceAll(adoptSharedWedding(data, { weddingId: joinedWeddingId, weddingSecret: joinedSecret, mySlot: 2 }));
              onLinked();
            } catch (e: any) {
              setError(e?.message ?? 'Could not join with that code.');
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  if (inviteCode) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
        <Screen>
          <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: colors.textPrimary, marginTop: spacing.xl }}>
            Invite your partner
          </Text>
          <InviteCodeCard code={inviteCode} />
          {/* The code is already saved server-side, so continuing now is safe;
              a fresh one can be made from Settings ▸ Account later. */}
          <Button label="Continue" variant="secondary" onPress={onLinked} fullWidth style={{ marginTop: spacing.sm }} />
          <Text style={{ fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md, lineHeight: 18 }}>
            You can keep using the app now — they can join whenever. Need a new code later? It’s in Settings.
          </Text>
        </Screen>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Screen>
        <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: colors.textPrimary, marginTop: spacing.xl }}>
          One plan, two phones
        </Text>
        <Text style={{ fontSize: 13.5, color: colors.textSecondary, marginTop: 8, marginBottom: spacing.lg, lineHeight: 20 }}>
          Signed in as {email}. Which of you started first?
        </Text>

        <Card style={{ marginBottom: spacing.md }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }}>We started here</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6, marginBottom: spacing.md, lineHeight: 19 }}>
            {guestCount > 0
              ? `Keep the plan on this phone — including your ${guestCount} guest${guestCount === 1 ? '' : 's'} — and invite your partner to it.`
              : 'Use this phone’s plan and invite your partner to it.'}
          </Text>
          <Button label={busy ? 'Setting up…' : 'Use this phone’s plan'} onPress={claim} disabled={busy} fullWidth />
        </Card>

        <Card>
          <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }}>My partner started</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6, marginBottom: spacing.md, lineHeight: 19 }}>
            Enter the code from their phone to join their plan.
          </Text>
          <TextField
            label="Invite code"
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="A1B2C3D4"
          />
          <Button label="Join their plan" variant="secondary" onPress={join} disabled={busy || code.trim().length < 6} fullWidth />
        </Card>

        {!!error && (
          <Text style={{ fontSize: 12.5, color: colors.primary, marginTop: spacing.md, lineHeight: 17 }}>{error}</Text>
        )}

        <Pressable onPress={() => signOut().catch(() => {})} hitSlop={8} style={{ marginTop: spacing.xl }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>Sign out</Text>
        </Pressable>
      </Screen>
    </SafeAreaView>
  );
}
