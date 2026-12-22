import React, { useState } from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { TextField } from '../../components/TextField';
import { DateField } from '../../components/DateField';
import { Button } from '../../components/Button';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { useProfile } from '../../storage/repositories/useProfile';
import { useOriginStory } from '../../storage/repositories/useOriginStory';
import { OnboardingStackParamList } from '../../navigation/types';
import { todayISO } from '../../utils/date';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'OriginStory'>;

export function OriginStoryScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { completeOnboarding } = useProfile();
  const { addEntry } = useOriginStory();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!result.canceled && result.assets[0]) setPhotoUri(result.assets[0].uri);
  };

  const finish = () => {
    if (title.trim()) {
      addEntry({ title: title.trim(), date, description: description.trim(), photoUri });
    }
    completeOnboarding();
  };

  return (
    <Screen>
      <Header title="Your first memory" subtitle="Step 3 of 3" onBack={() => navigation.goBack()} />

      <Pressable
        onPress={pickPhoto}
        accessibilityRole="button"
        accessibilityLabel="Attach a photo"
        style={[
          { height: 220, borderRadius: 24, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginTop: spacing.md, marginBottom: spacing.lg, overflow: 'hidden' },
          shadows.hero,
        ]}
      >
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        ) : (
          <View style={{ alignItems: 'center' }}>
            <Ionicons name="camera-outline" size={30} color={colors.primary} />
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.primary, fontSize: 13, marginTop: spacing.xs }}>
              Tap to add a photo
            </Text>
          </View>
        )}
      </Pressable>

      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="How we met" />
      <DateField label="Date" value={date} onChange={setDate} />
      <TextField label="Description" value={description} onChangeText={setDescription} placeholder="What happened, in your words…" multiline />

      <View style={{ marginTop: spacing.md }}>
        <Button label="Enter The Wedding Journal" onPress={finish} fullWidth />
        <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: 12 }}>You can skip this — the photo is optional</Text>
      </View>
    </Screen>
  );
}
