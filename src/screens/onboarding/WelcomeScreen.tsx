import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Button } from '../../components/Button';
import { OnboardingStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();

  return (
    <LinearGradient colors={['#4A3A33', '#2A211C']} style={styles.flex}>
      <LinearGradient colors={['rgba(42,33,28,0)', 'rgba(42,33,28,0.45)']} style={[StyleSheet.absoluteFill, { top: '40%' }]} />
      <SafeAreaView style={styles.flex}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.script, fontSize: 36, color: 'rgba(246,241,234,0.35)' }}>the wedding journal</Text>
        </View>
        <View
          style={{
            marginHorizontal: 20,
            marginBottom: 48,
            backgroundColor: colors.surface,
            borderRadius: 28,
            paddingTop: 30,
            paddingHorizontal: spacing.lg + 2,
            paddingBottom: spacing.lg + 2,
            alignItems: 'center',
            shadowColor: '#2A211C',
            shadowOpacity: 0.3,
            shadowRadius: 60,
            shadowOffset: { width: 0, height: 24 },
            elevation: 12,
          }}
        >
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: colors.primary }}>Welcome to</Text>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.script, fontSize: 44, lineHeight: 52, color: colors.textPrimary, textAlign: 'center', marginTop: 12, marginBottom: 10 }}>
            The Wedding Journal
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 14, lineHeight: 22, color: '#5C524B', textAlign: 'center', marginBottom: spacing.lg }}>
            Everything for the two of you — guests, budget, vendors and the day itself — in one calm place.
          </Text>
          <Button label="Get started" onPress={() => navigation.navigate('Names')} fullWidth />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
