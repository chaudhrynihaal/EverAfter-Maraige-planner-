import React, { useState } from 'react';
import { View, Text, ScrollView, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { StarRating } from '../../components/StarRating';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVendors } from '../../storage/repositories/useVendors';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'VendorReview'>;

export function VendorReviewScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { vendors, setReview } = useVendors();
  const booked = vendors.filter((v) => v.booked);
  const [drafts, setDrafts] = useState<Record<string, { rating: number; text: string }>>({});

  const draftFor = (id: string) => drafts[id] ?? vendors.find((v) => v.id === id)?.review ?? { rating: 0, text: '' };

  const shareReview = async (vendorName: string, text: string) => {
    await Clipboard.setStringAsync(text);
    await Share.share({ message: `${vendorName}: ${text}` });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Vendor reviews" subtitle={`${booked.length} booked vendor${booked.length === 1 ? '' : 's'}`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl }}>
        {booked.length === 0 ? (
          <EmptyState icon="star-outline" title="No booked vendors" subtitle="Book a vendor to leave a review." />
        ) : (
          booked.map((v) => {
            const draft = draftFor(v.id);
            const saved = !!v.review && v.review.text === draft.text && v.review.rating === draft.rating && (draft.text.trim().length > 0 || draft.rating > 0);
            const hasContent = draft.text.trim().length > 0 || draft.rating > 0;
            return (
              <Card key={v.id} style={{ padding: spacing.lg - 4, marginBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }} numberOfLines={1}>
                      {v.name}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>{v.categories.join(' · ')}</Text>
                  </View>
                  {saved && (
                    <View style={{ paddingVertical: 6, paddingHorizontal: 9, borderRadius: 999, backgroundColor: colors.successLight }}>
                      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: '#4E5C47' }}>Saved</Text>
                    </View>
                  )}
                </View>
                <View style={{ marginTop: spacing.md }}>
                  <StarRating value={draft.rating} size={30} onChange={(rating) => setDrafts((d) => ({ ...d, [v.id]: { ...draft, rating } }))} />
                </View>
                <View style={{ marginTop: spacing.sm + 2 }}>
                  <TextField label="Review" value={draft.text} onChangeText={(text) => setDrafts((d) => ({ ...d, [v.id]: { ...draft, text } }))} multiline placeholder="How was it?" style={{ minHeight: 50 }} />
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button label="Save" variant="secondary" disabled={!hasContent} onPress={() => setReview(v.id, draft.rating, draft.text)} style={{ flex: 1, height: 48, backgroundColor: colors.background }} />
                  <Button label="Copy & share" disabled={!draft.text.trim()} onPress={() => shareReview(v.name, draft.text)} style={{ flex: 1, height: 48 }} />
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
