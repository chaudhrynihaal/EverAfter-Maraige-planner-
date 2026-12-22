import React, { useState } from 'react';
import { View, Text, Image, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { TextField } from '../../components/TextField';
import { Toggle } from '../../components/Toggle';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVault } from '../../storage/repositories/useVault';
import { useProfile } from '../../storage/repositories/useProfile';
import { formatCurrency } from '../../utils/currency';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'VaultHome'>;

const INK = '#2A211C';
const IVORY = '#F6F1EA';

export function VaultHomeScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { vault, setVault, toggleDecoyMode } = useVault();
  const { profile } = useProfile();
  const [budgetText, setBudgetText] = useState(String(vault.ringBudget));

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) setVault({ ringSizePhotoUri: result.assets[0].uri });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: INK }} edges={['top', 'left', 'right']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingHorizontal: 20 }}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={22} color={IVORY} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: IVORY }}>The Vault</Text>
          <Text style={{ fontSize: 12, color: 'rgba(246,241,234,0.6)', marginTop: 3 }}>Only you can see this</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: spacing.md, paddingBottom: spacing.xxl }}>
        <View style={{ backgroundColor: IVORY, borderRadius: 24, padding: spacing.lg }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: '#B9695E' }}>Ring budget</Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 56, color: INK, letterSpacing: -1.5, marginTop: 8 }}>
            {formatCurrency(vault.ringBudget, profile.currencyCode)}
          </Text>
          <Slider
            minimumValue={0}
            maximumValue={50000}
            step={100}
            value={vault.ringBudget}
            onValueChange={(v) => {
              setVault({ ringBudget: v });
              setBudgetText(String(v));
            }}
            minimumTrackTintColor="#B9695E"
            maximumTrackTintColor="#E3DCD3"
            style={{ marginTop: spacing.sm }}
          />
          <TextField
            label="Exact amount"
            value={budgetText}
            onChangeText={(v) => {
              setBudgetText(v);
              const n = parseFloat(v);
              if (!isNaN(n)) setVault({ ringBudget: n });
            }}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm + 2, marginTop: spacing.md + 6 }}>
          <Pressable onPress={pickPhoto} style={{ flex: 1, height: 150, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {vault.ringSizePhotoUri ? (
              <Image source={{ uri: vault.ringSizePhotoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="camera-outline" size={24} color="rgba(246,241,234,0.6)" />
                <Text style={{ color: 'rgba(246,241,234,0.6)', fontSize: 11, marginTop: 4, textAlign: 'center', paddingHorizontal: 8 }}>Ring-size photo</Text>
              </View>
            )}
          </Pressable>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20, padding: spacing.md }}>
            <TextField
              label="Ring size notes"
              value={vault.ringSizeNotes}
              onChangeText={(v) => setVault({ ringSizeNotes: v })}
              multiline
              placeholder="Size, measurement, which hand…"
              style={{ minHeight: 60 }}
            />
          </View>
        </View>

        <View style={{ marginTop: spacing.md, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20, padding: spacing.md + 2 }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: 'rgba(246,241,234,0.6)' }}>
            Proposal plan
          </Text>
          <View style={{ marginTop: spacing.sm }}>
            <TextField
              label="Your plan"
              value={vault.secretNotes}
              onChangeText={(v) => setVault({ secretNotes: v })}
              multiline
              placeholder="Speech ideas, location, timing…"
            />
          </View>
        </View>

        <View
          style={{
            marginTop: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            backgroundColor: 'rgba(255,255,255,0.08)',
            borderRadius: 16,
            padding: spacing.md,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '500', color: IVORY }}>Decoy mode</Text>
            <Text style={{ fontSize: 12, color: 'rgba(246,241,234,0.6)', marginTop: 2 }}>Vault appears as "Notes" in the More menu</Text>
          </View>
          <Toggle value={vault.decoyMode} onChange={toggleDecoyMode} accessibilityLabel="Decoy mode" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
