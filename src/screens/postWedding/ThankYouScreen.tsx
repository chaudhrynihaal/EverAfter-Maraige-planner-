import React, { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Avatar } from '../../components/Avatar';
import { EmptyState } from '../../components/EmptyState';
import { SwipeCard } from '../../components/SwipeCard';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';
import { useProfile } from '../../storage/repositories/useProfile';
import { formatCurrency } from '../../utils/currency';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'ThankYou'>;

export function ThankYouScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { guests, updateGuest } = useGuests();
  const { profile } = useProfile();

  const withGifts = useMemo(() => guests.filter((g) => g.giftItem || g.giftValue), [guests]);
  const [queue, setQueue] = useState<string[]>(() => withGifts.filter((g) => !g.thankYouSent).map((g) => g.id));

  const total = withGifts.length;
  const sentCount = withGifts.filter((g) => g.thankYouSent).length;
  const currentId = queue[0];
  const current = guests.find((g) => g.id === currentId);

  const handleRight = () => {
    if (currentId) updateGuest(currentId, { thankYouSent: true });
    setQueue((q) => q.slice(1));
  };

  const handleLeft = () => {
    setQueue((q) => [...q.slice(1), q[0]]);
  };

  const ghost = { position: 'absolute' as const, backgroundColor: colors.surface, borderRadius: 28 };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Thank-you notes" subtitle={`${sentCount} of ${total} sent`} onBack={() => navigation.goBack()} />

      {!current ? (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
          <EmptyState icon="mail-open-outline" iconCircle title={total === 0 ? 'No gifts logged yet' : 'All caught up!'} subtitle={total === 0 ? 'Add gifts in Guest Details.' : 'Every thank-you note is on its way.'} />
        </View>
      ) : (
        <>
          <View style={{ flex: 1, marginHorizontal: spacing.lg, marginTop: spacing.lg }}>
            <View style={[ghost, { left: 18, right: 18, top: 24, bottom: 0, opacity: 0.5 }, shadows.card]} />
            <View style={[ghost, { left: 9, right: 9, top: 12, bottom: 0, opacity: 0.8 }, shadows.card]} />
            <SwipeCard onSwipeRight={handleRight} onSwipeLeft={handleLeft}>
              <View style={[{ backgroundColor: colors.surface, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 30, minHeight: 400 }, shadows.hero]}>
                <Avatar name={current.fullName} size={96} />
                <Text style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, color: colors.textPrimary, marginTop: 20, textAlign: 'center' }}>{current.fullName}</Text>
                <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary, marginTop: 26 }}>Gift</Text>
                <Text style={{ fontSize: 16, color: colors.textPrimary, marginTop: 8, textAlign: 'center' }}>{current.giftItem || 'Gift recorded'}</Text>
                {!!current.giftValue && <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.textPrimary, marginTop: 6 }}>{formatCurrency(current.giftValue, profile.currencyCode)}</Text>}
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 28 }}>Swipe right when the note is sent</Text>
              </View>
            </SwipeCard>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22, paddingTop: 22, paddingBottom: 26 }}>
            <Pressable onPress={handleLeft} accessibilityRole="button" accessibilityLabel="Skip for now" style={[{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={handleRight} accessibilityRole="button" accessibilityLabel="Mark note as sent" style={[{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }, shadows.fab]}>
              <Ionicons name="checkmark" size={24} color={colors.background} />
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
