import React, { useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, Alert, ActivityIndicator, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useLookbook } from '../../storage/repositories/useLookbook';
import { useProfile } from '../../storage/repositories/useProfile';
import { fetchLinkPreview } from '../../services/linkPreviewService';
import { LookbookItem } from '../../storage/types';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'LookbookBoard'>;

const P1_COLOR = '#B9695E';
const P2_COLOR = '#5E8AA8';

function VoteDot({ initial, liked, color, onPress, label }: { initial: string; liked: boolean; color: string; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: liked ? color : 'transparent', borderWidth: liked ? 0 : 1.5, borderColor: colors.disabled, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 9, color: liked ? '#FFFFFF' : colors.textTertiary }}>{initial}</Text>
    </Pressable>
  );
}

export function LookbookBoardScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { boards, addItem, vote, topChoice } = useLookbook();
  const { profile } = useProfile();
  const board = boards.find((b) => b.id === route.params.boardId);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [fetchingLink, setFetchingLink] = useState(false);
  const [viewingItem, setViewingItem] = useState<LookbookItem | null>(null);

  if (!board) return null;
  const top = topChoice(board);
  const p1 = (profile.partner1Name || 'A').slice(0, 1).toUpperCase();
  const p2 = (profile.partner2Name || 'B').slice(0, 1).toUpperCase();
  const p1Likes = board.items.filter((i) => i.votesPartner1 === 'like').length;
  const p2Likes = board.items.filter((i) => i.votesPartner2 === 'like').length;

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) setImageUri(result.assets[0].uri);
  };

  const fetchFromLink = async () => {
    if (!linkInput.trim() || fetchingLink) return;
    setFetchingLink(true);
    try {
      const preview = await fetchLinkPreview(linkInput.trim());
      if (!preview) {
        Alert.alert('Could not find an image', "That link didn't have a usable preview image. Try copying the link again, or pick a photo instead.");
        return;
      }
      setImageUri(preview.imageUrl);
      if (!caption.trim() && preview.title) setCaption(preview.title);
      setLinkInput('');
    } catch {
      Alert.alert('Could not load link', 'Something went wrong fetching that page.');
    } finally {
      setFetchingLink(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title={board.name} subtitle={`${board.items.length} pin${board.items.length === 1 ? '' : 's'} · ${p1} ♥ ${p1Likes} · ${p2} ♥ ${p2Likes}`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 130 }}>
        {board.items.length === 0 ? (
          <EmptyState icon="image-outline" title="No pins yet" subtitle="Tap + to add inspiration." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {board.items.map((item) => (
              <View key={item.id} style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: 10 }, shadows.card]}>
                <Pressable
                  onPress={() => item.imageUri && setViewingItem(item)}
                  disabled={!item.imageUri}
                  accessibilityRole={item.imageUri ? 'button' : undefined}
                  accessibilityLabel={item.imageUri ? `View "${item.caption || 'photo'}" full screen` : undefined}
                  style={{ height: 170, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}
                >
                  {item.imageUri ? <Image source={{ uri: item.imageUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Ionicons name="image-outline" size={24} color={colors.textTertiary} />}
                </Pressable>
                {top?.id === item.id && (
                  <View style={{ position: 'absolute', top: 18, left: 18, backgroundColor: colors.secondary, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 8 }}>
                    <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 9, letterSpacing: 1, textTransform: 'uppercase', color: colors.background }}>Top choice</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginHorizontal: 4, marginBottom: 2, gap: 6 }}>
                  <Text style={{ fontSize: 12, color: '#5C524B', flex: 1 }} numberOfLines={1}>
                    {item.caption || 'Untitled'}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <VoteDot initial={p1} liked={item.votesPartner1 === 'like'} color={P1_COLOR} label={`${profile.partner1Name || 'Partner 1'} likes`} onPress={() => vote(board.id, item.id, 'partner1', item.votesPartner1 === 'like' ? 'dislike' : 'like')} />
                    <VoteDot initial={p2} liked={item.votesPartner2 === 'like'} color={P2_COLOR} label={`${profile.partner2Name || 'Partner 2'} likes`} onPress={() => vote(board.id, item.id, 'partner2', item.votesPartner2 === 'like' ? 'dislike' : 'like')} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="Add inspiration" label="Add inspiration" />

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md + 2 }}>Add inspiration</Text>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable
            onPress={() => {
              setSheetOpen(false);
              navigation.navigate('ImageSearch', { boardId: board.id });
            }}
            accessibilityRole="button"
            accessibilityLabel="Search photos on Unsplash"
            style={{ flex: 1, backgroundColor: colors.background, borderRadius: 20, paddingVertical: 18, paddingHorizontal: spacing.md, alignItems: 'center' }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="search" size={20} color={colors.textPrimary} />
            </View>
            <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 10 }}>Search photos</Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>Unsplash</Text>
          </Pressable>
          <Pressable onPress={pickImage} accessibilityRole="button" accessibilityLabel="Pick from your photo library" style={{ flex: 1, backgroundColor: colors.background, borderRadius: 20, paddingVertical: 18, paddingHorizontal: spacing.md, alignItems: 'center', overflow: 'hidden' }}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" />
            ) : (
              <>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="image-outline" size={20} color={colors.textPrimary} />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 10 }}>From library</Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>Your photos</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField label="Or paste a link" value={linkInput} onChangeText={setLinkInput} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          </View>
          <Pressable
            onPress={fetchFromLink}
            disabled={!linkInput.trim() || fetchingLink}
            accessibilityRole="button"
            accessibilityLabel="Fetch link preview"
            style={{ height: 50, paddingHorizontal: 18, borderRadius: 999, backgroundColor: !linkInput.trim() || fetchingLink ? colors.disabled : colors.secondary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}
          >
            {fetchingLink ? <ActivityIndicator color={colors.background} /> : <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.background }}>Fetch</Text>}
          </Pressable>
        </View>

        <TextField label="Caption" value={caption} onChangeText={setCaption} placeholder="Optional" />
        <Button
          label="Add to board"
          fullWidth
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            addItem(board.id, imageUri ?? '', caption.trim());
            setImageUri(null);
            setCaption('');
            setSheetOpen(false);
          }}
        />
      </BottomSheet>

      <Modal visible={!!viewingItem} transparent animationType="fade" onRequestClose={() => setViewingItem(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#1A1512EE', alignItems: 'center', justifyContent: 'center' }} onPress={() => setViewingItem(null)}>
          {!!viewingItem?.imageUri && <Image source={{ uri: viewingItem.imageUri }} style={{ width: '100%', height: '75%' }} resizeMode="contain" />}
          {!!viewingItem?.caption && (
            <Text style={{ color: '#F6F1EA', marginTop: spacing.md, paddingHorizontal: spacing.lg, textAlign: 'center', fontSize: 15 }}>{viewingItem.caption}</Text>
          )}
          <Pressable onPress={() => setViewingItem(null)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityRole="button" accessibilityLabel="Close" style={{ position: 'absolute', top: 50, right: 20 }}>
            <Ionicons name="close" size={30} color="#F6F1EA" />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
