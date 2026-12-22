import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useProfile } from '../../storage/repositories/useProfile';
import { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Names'>;

export function NamesScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { profile, setProfile } = useProfile();
  // partner1 = groom (his name), partner2 = bride (her name) — asked and
  // displayed groom-first throughout the app.
  const [groomName, setGroomName] = useState(profile.partner1Name);
  const [brideName, setBrideName] = useState(profile.partner2Name);

  const canContinue = groomName.trim().length > 0 && brideName.trim().length > 0;

  return (
    <Screen>
      <Header title="Your names" subtitle="Step 1 of 3" onBack={() => navigation.goBack()} />

      <Card style={{ alignItems: 'center', paddingVertical: 38, marginTop: spacing.md, marginBottom: spacing.lg }}>
        <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary }}>Live preview</Text>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.script, fontSize: 50, lineHeight: 60, color: colors.textPrimary, marginTop: 14, textAlign: 'center' }}>
          {groomName.trim() || 'Him'} &amp; {brideName.trim() || 'Her'}
        </Text>
      </Card>

      <TextField label="His name" value={groomName} onChangeText={setGroomName} placeholder="e.g. Alex" />
      <TextField label="Her name" value={brideName} onChangeText={setBrideName} placeholder="e.g. Jamie" />

      <View style={{ marginTop: spacing.md }}>
        <Button
          label="Continue"
          disabled={!canContinue}
          onPress={() => {
            setProfile({ partner1Name: groomName.trim(), partner2Name: brideName.trim(), activeProfileName: groomName.trim() });
            navigation.navigate('Dates');
          }}
          fullWidth
        />
      </View>
    </Screen>
  );
}
