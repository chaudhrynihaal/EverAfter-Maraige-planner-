import React, { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { setPassword, MIN_PASSWORD_LENGTH } from '../../services/auth';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SetPassword'>;

// Reached after an emailed code has already signed the user in, so there's
// no separate reset token to carry around — this just sets a new password on
// the live session.
export function SetPasswordScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const [password, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = password.length >= MIN_PASSWORD_LENGTH && confirm === password;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await setPassword(password);
      // Session is already live; RootNavigator moves on by itself.
    } catch (e: any) {
      setError(e?.message ?? 'Could not set the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="New password" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <Screen edges={['left', 'right']}>
        <Text style={{ fontSize: 13.5, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.lg, lineHeight: 20 }}>
          You're signed in. Pick a new password for next time.
        </Text>

        <TextField
          label="New password"
          value={password}
          onChangeText={setValue}
          secureTextEntry
          autoCapitalize="none"
          error={tooShort ? `At least ${MIN_PASSWORD_LENGTH} characters` : undefined}
        />
        <TextField
          label="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoCapitalize="none"
          error={mismatch ? "These don't match" : undefined}
        />

        {!!error && <Text style={{ fontSize: 12.5, color: colors.primary, marginBottom: spacing.sm, lineHeight: 17 }}>{error}</Text>}

        <Button label={busy ? 'Saving…' : 'Save password'} onPress={submit} disabled={busy || !canSubmit} fullWidth />
      </Screen>
    </SafeAreaView>
  );
}
