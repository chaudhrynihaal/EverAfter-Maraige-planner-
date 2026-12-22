import React, { useState } from 'react';
import { Text, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { signUpWithPassword, MIN_PASSWORD_LENGTH } from '../../services/auth';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = !!email.trim() && password.length >= MIN_PASSWORD_LENGTH && confirm === password;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signUpWithPassword(email, password);
      // Projects with email confirmation on won't have a session yet, so
      // say so rather than leaving someone on a screen that looks stuck.
      setSent(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not create the account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Create account" onBack={() => navigation.goBack()} />
      <Screen edges={['left', 'right']}>
        {sent ? (
          <View style={{ marginTop: spacing.xl }}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>Check your email</Text>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary, marginTop: spacing.sm, lineHeight: 20 }}>
              If your project asks for email confirmation, tap the link we sent to {email.trim()} and then come back and
              sign in. If it doesn't, you're already signed in.
            </Text>
            <Button label="Back to sign in" onPress={() => navigation.navigate('SignIn')} fullWidth style={{ marginTop: spacing.lg }} />
          </View>
        ) : (
          <>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.lg, lineHeight: 19 }}>
              One account per person. You'll link it to your partner's in a moment.
            </Text>

            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="you@example.com"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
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

            {!!error && (
              <Text style={{ fontSize: 12.5, color: colors.primary, marginBottom: spacing.sm, lineHeight: 17 }}>{error}</Text>
            )}

            <Button label={busy ? 'Creating…' : 'Create account'} onPress={submit} disabled={busy || !canSubmit} fullWidth />

            <Pressable onPress={() => navigation.navigate('SignIn')} hitSlop={8} style={{ marginTop: spacing.md }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>I already have an account</Text>
            </Pressable>
          </>
        )}
      </Screen>
    </SafeAreaView>
  );
}
