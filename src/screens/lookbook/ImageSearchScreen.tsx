import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useLookbook } from '../../storage/repositories/useLookbook';
import { getStoredUnsplashKey, searchImages, ImageResult } from '../../services/imageSearchService';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'ImageSearch'>;

export function ImageSearchScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { addItem } = useLookbook();
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImageResult[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const check = () => getStoredUnsplashKey().then((key) => setHasKey(!!key));
    check();
    const unsubscribe = navigation.addListener('focus', check);
    return unsubscribe;
  }, [navigation]);

  const goToSettings = () => {
    (navigation.getParent() as any)?.navigate('SettingsTab', { screen: 'Settings' });
  };

  const search = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setSearched(true);
    setSelected(new Set());
    try {
      const found = await searchImages(query.trim());
      setResults(found);
    } catch (err: any) {
      Alert.alert('Search failed', err?.message ?? 'Something went wrong.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addSelected = () => {
    const picked = results.filter((r) => selected.has(r.id));
    picked.forEach((r) => addItem(route.params.boardId, r.fullUrl, r.attribution));
    navigation.goBack();
  };

  const canSearch = hasKey !== false;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Search photos" subtitle="Powered by Unsplash" onBack={() => navigation.goBack()} />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 190 }}>
        {hasKey === false && (
          <InlineNotice tone="honey" message="Add an Unsplash access key to search." actions={[{ label: 'Go to Settings', onPress: goToSettings }]} />
        )}

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[{ flex: 1, height: 44, borderRadius: 999, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md }, shadows.card]}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="e.g. wedding arch roses"
              placeholderTextColor={colors.textTertiary}
              onSubmitEditing={search}
              returnKeyType="search"
              editable={canSearch}
              style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}
            />
          </View>
          <Pressable
            onPress={search}
            disabled={!canSearch || !query.trim() || loading}
            accessibilityRole="button"
            accessibilityLabel="Search"
            style={{ height: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: !canSearch || !query.trim() || loading ? colors.disabled : colors.secondary, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.background }}>Search</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6, marginTop: spacing.lg - 6 }}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[{ width: '47%', height: 180, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Loading…</Text>
              </View>
            ))}
          </View>
        ) : !searched ? (
          canSearch && <EmptyState icon="search-outline" title="Search for inspiration" subtitle="Try “rustic wedding decor” or “blush bridesmaid dresses”." />
        ) : results.length === 0 ? (
          <EmptyState icon="image-outline" title="No results" subtitle="Try a different search term." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6, marginTop: spacing.lg - 6 }}>
              {results.map((r) => {
                const isSelected = selected.has(r.id);
                return (
                  <Pressable
                    key={r.id}
                    onPress={() => toggle(r.id)}
                    accessibilityRole="button"
                    accessibilityLabel={r.attribution}
                    accessibilityState={{ selected: isSelected }}
                    style={{ width: '47%', height: 180, borderRadius: 20, overflow: 'hidden', borderWidth: 3, borderColor: isSelected ? colors.secondary : 'transparent' }}
                  >
                    <Image source={{ uri: r.thumbUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    {isSelected && (
                      <View style={{ position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ fontSize: 11, color: colors.textSecondary, textAlign: 'center', marginTop: 14 }}>Photos by their photographers on Unsplash</Text>
          </>
        )}
      </ScrollView>

      {selected.size > 0 && (
        <View style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: 104 }}>
          <Button label={`Add ${selected.size} photo${selected.size === 1 ? '' : 's'}`} onPress={addSelected} fullWidth />
        </View>
      )}
    </SafeAreaView>
  );
}
