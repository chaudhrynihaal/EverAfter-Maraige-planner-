import React, { useState } from 'react';
import { Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { verifyEmailCode, sendEmailCode } from '../../services/auth';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'EmailCode'>;

export function EmailCodeScreen({ route, navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { email, intent } = route.params;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(email, code);
      // Verifying signs you in. For a forgotten password that's exactly the
      // opening needed to set a new one; for a normal sign-in we're done and
      // RootNavigator takes over.
      if (intent === 'reset') navigation.replace('SetPassword');
    } catch (e: any) {
      setError(e?.message ?? 'That code did not work.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email);
    } catch (e: any) {
      setError(e?.message ?? 'Could not resend the code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Enter your code" onBack={() => navigation.goBack()} />
      <Screen edges={['left', 'right']}>
        <Text style={{ fontSize: 13.5, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.lg, lineHeight: 20 }}>
          We emailed a code to {email}. It's good for a few minutes.
        </Text>

        <TextField
          label="Code"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="123456"
        />

        {!!error && <Text style={{ fontSize: 12.5, color: colors.primary, marginBottom: spacing.sm, lineHeight: 17 }}>{error}</Text>}

        <Button label={busy ? 'Checking…' : 'Continue'} onPress={submit} disabled={busy || code.trim().length < 6} fullWidth />

        <Pressable onPress={resend} disabled={busy} hitSlop={8} style={{ marginTop: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary, textAlign: 'center' }}>
            Send another code
          </Text>
        </Pressable>
      </Screen>
    </SafeAreaView>
  );
}
