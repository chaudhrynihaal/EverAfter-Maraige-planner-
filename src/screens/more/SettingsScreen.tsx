import React, { useEffect, useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as LocalAuthentication from 'expo-local-authentication';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { TextField } from '../../components/TextField';
import { DateField } from '../../components/DateField';
import { Toggle } from '../../components/Toggle';
import { Chip } from '../../components/Chip';
import { Select } from '../../components/Select';
import { ListRow } from '../../components/ListRow';
import { BottomSheet } from '../../components/BottomSheet';
import { PinPad } from '../../components/PinPad';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useProfile } from '../../storage/repositories/useProfile';
import { MoreStackParamList } from '../../navigation/types';
import { scheduleVendorReviewPrompt } from '../../services/notifications';
import { CURRENCIES } from '../../utils/currency';
import { getStoredApiKey, setStoredApiKey, getStoredModel, setStoredModel } from '../../services/aiService';
import { getStoredUnsplashKey, setStoredUnsplashKey } from '../../services/imageSearchService';
import { supabaseConfigured } from '../../services/supabase';
import { useAuth } from '../../storage/AuthContext';
import { AccountSection } from '../../components/account/AccountSection';

type Props = NativeStackScreenProps<MoreStackParamList, 'Settings'>;

function SectionHeader({ label, right }: { label: string; right?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: spacing.md, paddingBottom: spacing.sm }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{label}</Text>
      {!!right && <Text style={{ fontSize: 11, color: colors.textSecondary }}>{right}</Text>}
    </View>
  );
}

export function SettingsScreen({ navigation }: Props) {
  const { colors, spacing, mode, setMode } = useTheme();
  const { profile, setProfile, setWeddingDate } = useProfile();
  const { userId } = useAuth();
  const [pinSheetOpen, setPinSheetOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [checkingApiKey, setCheckingApiKey] = useState(true);
  const [apiKeySheetOpen, setApiKeySheetOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [model, setModel] = useState('');
  const [hasUnsplashKey, setHasUnsplashKey] = useState(false);
  const [checkingUnsplashKey, setCheckingUnsplashKey] = useState(true);
  const [unsplashKeySheetOpen, setUnsplashKeySheetOpen] = useState(false);
  const [unsplashKeyInput, setUnsplashKeyInput] = useState('');

  useEffect(() => {
    getStoredApiKey()
      .then((key) => setHasApiKey(!!key))
      .finally(() => setCheckingApiKey(false));
    getStoredModel().then(setModel);
    getStoredUnsplashKey()
      .then((key) => setHasUnsplashKey(!!key))
      .finally(() => setCheckingUnsplashKey(false));
  }, []);

  const saveApiKey = async () => {
    if (!apiKeyInput.trim()) return;
    await setStoredApiKey(apiKeyInput.trim());
    setApiKeyInput('');
    setHasApiKey(true);
    setApiKeySheetOpen(false);
  };

  const removeApiKey = async () => {
    await setStoredApiKey('');
    setHasApiKey(false);
  };

  const saveModel = async (value: string) => {
    setModel(value);
    await setStoredModel(value);
  };

  const saveUnsplashKey = async () => {
    if (!unsplashKeyInput.trim()) return;
    await setStoredUnsplashKey(unsplashKeyInput.trim());
    setUnsplashKeyInput('');
    setHasUnsplashKey(true);
    setUnsplashKeySheetOpen(false);
  };

  const removeUnsplashKey = async () => {
    await setStoredUnsplashKey('');
    setHasUnsplashKey(false);
  };

  const toggleAppLock = async (value: boolean) => {
    if (value && !profile.appLockPin) {
      setPinSheetOpen(true);
      return;
    }
    setProfile({ appLockEnabled: value });
  };

  const toggleBiometric = async (value: boolean) => {
    if (value) {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !isEnrolled) {
        Alert.alert('Biometrics unavailable', 'No biometric authentication is set up on this device.');
        return;
      }
    }
    setProfile({ biometricEnabled: value });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Settings" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <Screen edges={['left', 'right']}>
        <SectionHeader label="The two of you" />
        <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
          <View style={{ flex: 1 }}>
            <TextField label="His name" value={profile.partner1Name} onChangeText={(v) => setProfile({ partner1Name: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Her name" value={profile.partner2Name} onChangeText={(v) => setProfile({ partner2Name: v })} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
          <View style={{ flex: 1 }}>
            <DateField label="Engagement" value={profile.engagementDate} onChange={(v) => setProfile({ engagementDate: v })} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField
              label="Wedding"
              value={profile.weddingDate}
              onChange={(v) => {
                setWeddingDate(v);
                scheduleVendorReviewPrompt(v);
              }}
            />
          </View>
        </View>
        <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 16, marginTop: -spacing.xs }}>
          Changing the wedding date shifts task due dates and reschedules reminders.
        </Text>

        <View style={{ marginTop: spacing.md }}>
          <Select
            label="Currency"
            value={profile.currencyCode}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.label} (${c.symbol})` }))}
            onChange={(code) => setProfile({ currencyCode: code })}
          />
        </View>

        {supabaseConfigured && !!userId && (
          <>
            <SectionHeader label="Account" />
            <AccountSection />
          </>
        )}

        <SectionHeader label="Vera & photos" right="stored securely on device" />
        {!checkingApiKey && (
          <ListRow
            title="OpenRouter API key"
            subtitle={hasApiKey ? 'Saved' : 'Not set — shared access, capped per day'}
            left={<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: hasApiKey ? colors.success : colors.disabled }} />}
            action={hasApiKey ? 'Remove' : 'Add key'}
            onAction={hasApiKey ? removeApiKey : () => setApiKeySheetOpen(true)}
          />
        )}
        {hasApiKey && (
          <TextField label="Model" value={model} onChangeText={saveModel} placeholder="openai/gpt-4o-mini" autoCapitalize="none" autoCorrect={false} />
        )}
        {!checkingUnsplashKey && (
          <ListRow
            title="Unsplash access key"
            subtitle={hasUnsplashKey ? 'Saved' : 'Not set — image search disabled'}
            left={<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: hasUnsplashKey ? colors.success : colors.disabled }} />}
            action={hasUnsplashKey ? 'Remove' : 'Add key'}
            onAction={hasUnsplashKey ? removeUnsplashKey : () => setUnsplashKeySheetOpen(true)}
            last
          />
        )}
        <Button
          label="Open Ask Vera →"
          variant="tertiary"
          onPress={() => navigation.navigate('AskVera')}
          style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}
        />

        <SectionHeader label="Appearance" />
        <View style={{ flexDirection: 'row' }}>
          {(['light', 'dark', 'system'] as const).map((m) => (
            <Chip key={m} label={m[0].toUpperCase() + m.slice(1)} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </View>

        <SectionHeader label="Security" />
        <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
          <Toggle value={profile.appLockEnabled} onChange={toggleAppLock} accessibilityLabel="App lock" label="App lock" sub="4-digit PIN · asks after 5 min away" />
          <Toggle value={profile.biometricEnabled} onChange={toggleBiometric} accessibilityLabel="Biometric unlock" label="Unlock with biometrics" sub="Needs a PIN set first" />
        </View>
      </Screen>

      <BottomSheet visible={apiKeySheetOpen} onClose={() => setApiKeySheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.sm }}>OpenRouter API key</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: spacing.md, lineHeight: 17 }}>
          Stored securely on this device and sent directly to OpenRouter, never anywhere else.
        </Text>
        <TextField label="API Key" value={apiKeyInput} onChangeText={setApiKeyInput} placeholder="sk-or-v1-…" secureTextEntry autoCapitalize="none" autoCorrect={false} />
        <Button label="Save key" onPress={saveApiKey} disabled={!apiKeyInput.trim()} fullWidth style={{ marginBottom: spacing.lg }} />
      </BottomSheet>

      <BottomSheet visible={unsplashKeySheetOpen} onClose={() => setUnsplashKeySheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Unsplash access key</Text>
        <TextField label="Access Key" value={unsplashKeyInput} onChangeText={setUnsplashKeyInput} placeholder="e.g. a1B2c3D4…" secureTextEntry autoCapitalize="none" autoCorrect={false} />
        <Button label="Save key" onPress={saveUnsplashKey} disabled={!unsplashKeyInput.trim()} fullWidth style={{ marginBottom: spacing.lg }} />
      </BottomSheet>

      <BottomSheet visible={pinSheetOpen} onClose={() => setPinSheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Set a 4-digit PIN</Text>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <PinPad value={newPin} onChange={setNewPin} />
        </View>
        <Button
          label="Save PIN"
          fullWidth
          disabled={newPin.length !== 4}
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            setProfile({ appLockPin: newPin, appLockEnabled: true });
            setNewPin('');
            setPinSheetOpen(false);
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}
