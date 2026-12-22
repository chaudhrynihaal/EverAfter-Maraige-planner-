import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { PinPad } from '../../components/PinPad';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVault } from '../../storage/repositories/useVault';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'VaultGate'>;

const INK = '#2A211C';
const IVORY = '#F6F1EA';

export function VaultGateScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { vault, isSetUp, setPin } = useVault();
  const [pin, setPinInput] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [stage, setStage] = useState<'enter' | 'confirm'>('enter');
  const [error, setError] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (vault.decoyMode) return;
    if (!isSetUp && pin.length === 4) {
      if (stage === 'enter') {
        setConfirmPin(pin);
        setPinInput('');
        setStage('confirm');
      } else if (pin === confirmPin) {
        setPin(pin);
        navigation.replace('VaultHome');
      } else {
        setError(true);
        resetTimer.current = setTimeout(() => {
          setPinInput('');
          setConfirmPin('');
          setStage('enter');
          setError(false);
        }, 500);
      }
    } else if (isSetUp && pin.length === 4) {
      if (pin === vault.pin) {
        navigation.replace('VaultHome');
      } else {
        setError(true);
        resetTimer.current = setTimeout(() => {
          setPinInput('');
          setError(false);
        }, 500);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  // Cancel any pending "clear wrong PIN" reset if this screen unmounts
  // first (e.g. successfully unlocking navigates away mid-timeout).
  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const subtitle = !isSetUp ? (stage === 'enter' ? 'Set your PIN' : 'Confirm your new PIN') : error ? 'Incorrect PIN' : 'Enter your PIN';

  // Section 4.3: Decoy Mode shows only dummy content, bypassing the PIN gate.
  if (vault.decoyMode) {
    return (
      <Screen>
        <Header title="Notes" onBack={() => navigation.goBack()} />
        <Text style={{ color: colors.textSecondary }}>No notes yet. Tap the + button to add one.</Text>
      </Screen>
    );
  }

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
        <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: IVORY }}>The Vault</Text>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 30 }}>
        <Text style={{ fontFamily: fonts.script, fontSize: 44, color: '#E8C7CD' }}>Just for you</Text>
        <Text style={{ fontSize: 14, color: 'rgba(246,241,234,0.7)', marginTop: 10, textAlign: 'center' }}>{subtitle}</Text>
        <View style={{ marginTop: 28, marginBottom: 34 }}>
          <PinPad value={pin} onChange={setPinInput} dark />
        </View>
        <Text style={{ fontSize: 12, color: 'rgba(246,241,234,0.5)', textAlign: 'center' }}>
          Decoy mode shows a plain "No notes yet" screen here instead.
        </Text>
      </View>
    </SafeAreaView>
  );
}
