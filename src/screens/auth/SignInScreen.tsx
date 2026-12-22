import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { signInWithPassword, sendEmailCode } from '../../services/auth';
import { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithPassword(email, password);
      // No navigation needed — RootNavigator swaps the whole stack once the
      // session lands.
    } catch (e: any) {
      setError(e?.message ?? 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  // Doubles as the "forgot password" path: verifying an emailed code signs
  // you in, and the next screen offers to set a new password.
  const emailCode = async (intent: 'signin' | 'reset') => {
    if (!email.trim()) {
      setError('Enter your email first, then we can send you a code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email);
      navigation.navigate('EmailCode', { email: email.trim(), intent });
    } catch (e: any) {
      setError(e?.message ?? 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Screen>
        <Text style={{ fontFamily: fonts.script, fontSize: 36, color: colors.primary, marginTop: spacing.xl }}>the wedding journal</Text>
        <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: colors.textPrimary, marginTop: spacing.sm }}>Welcome back</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6, marginBottom: spacing.lg }}>
          Sign in to plan together from both your phones.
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
        <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />

        {!!error && (
          <Text style={{ fontSize: 12.5, color: colors.primary, marginBottom: spacing.sm, lineHeight: 17 }}>{error}</Text>
        )}

        <Button label={busy ? 'Signing in…' : 'Sign in'} onPress={submit} disabled={busy || !email.trim() || !password} fullWidth />

        <Pressable onPress={() => emailCode('signin')} disabled={busy} hitSlop={8} style={{ marginTop: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary, textAlign: 'center' }}>
            Email me a code instead
          </Text>
        </Pressable>

        <Pressable onPress={() => emailCode('reset')} disabled={busy} hitSlop={8} style={{ marginTop: spacing.sm }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>Forgot your password?</Text>
        </Pressable>

        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl, gap: 6 }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>New here?</Text>
          <Pressable onPress={() => navigation.navigate('SignUp')} hitSlop={8}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>Create an account</Text>
          </Pressable>
        </View>
      </Screen>
    </SafeAreaView>
  );
}
