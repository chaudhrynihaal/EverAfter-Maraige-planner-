import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useLookbook } from '../../storage/repositories/useLookbook';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'Lookbook'>;

export function LookbookScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { boards, addBoard, topChoice } = useLookbook();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');

  const pins = boards.reduce((s, b) => s + b.items.length, 0);
  const hero = boards
    .map((b) => ({ board: b, item: topChoice(b) }))
    .find((h) => h.item && h.item.imageUri);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Lookbook" subtitle={`${boards.length} board${boards.length === 1 ? '' : 's'} · ${pins} pin${pins === 1 ? '' : 's'}`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        {hero && hero.item && (
          <Pressable
            onPress={() => navigation.navigate('LookbookBoard', { boardId: hero.board.id })}
            accessibilityRole="button"
            accessibilityLabel={`Top choice: ${hero.item.caption || hero.board.name}`}
            style={[{ height: 260, borderRadius: 24, overflow: 'hidden', marginTop: spacing.sm, justifyContent: 'flex-end', padding: spacing.md }, shadows.hero]}
          >
            <Image source={{ uri: hero.item.imageUri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" />
            <View style={{ backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 14, paddingHorizontal: spacing.md }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.primary }}>Top choice</Text>
              <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary, marginTop: 6 }} numberOfLines={1}>
                {hero.board.name}
                {hero.item.caption ? ` · ${hero.item.caption}` : ''}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>Both of you liked this</Text>
            </View>
          </Pressable>
        )}

        <SectionHeader label="Boards" />
        {boards.length === 0 ? (
          <EmptyState icon="images-outline" title="No boards yet" subtitle="Create a mood board to start collecting inspiration." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {boards.map((b) => {
              const cover = b.items.find((i) => i.imageUri)?.imageUri;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => navigation.navigate('LookbookBoard', { boardId: b.id })}
                  accessibilityRole="button"
                  accessibilityLabel={b.name}
                  style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: 10, paddingBottom: 14 }, shadows.card]}
                >
                  <View style={{ height: 110, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
                    {cover ? <Image source={{ uri: cover }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Ionicons name="images-outline" size={24} color={colors.textTertiary} />}
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 12, marginHorizontal: 6 }} numberOfLines={1}>
                    {b.name}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, marginHorizontal: 6 }}>
                    {b.items.length} pin{b.items.length === 1 ? '' : 's'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="New board" label="New board" />
      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>New board</Text>
        <TextField label="Board name" value={name} onChangeText={setName} placeholder="e.g. Table settings" />
        <Button
          label="Create board"
          fullWidth
          disabled={!name.trim()}
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            addBoard(name.trim());
            setName('');
            setSheetOpen(false);
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}
