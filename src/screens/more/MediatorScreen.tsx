import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useProfile } from '../../storage/repositories/useProfile';
import { callAI, MEDIATOR_SYSTEM_PROMPT, MEDIATOR_FALLBACK_TIPS } from '../../services/aiService';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'Mediator'>;

export function MediatorScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { profile } = useProfile();
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [constraint, setConstraint] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);

  const mediate = async () => {
    setLoading(true);
    setResult(null);
    const prompt = `${profile.partner1Name || 'Partner 1'}'s non-negotiable: ${p1}\n${profile.partner2Name || 'Partner 2'}'s non-negotiable: ${p2}\nConstraint: ${constraint}`;
    const reply = await callAI(MEDIATOR_SYSTEM_PROMPT, prompt);
    if (reply) {
      setResult(reply);
      setUsedFallback(false);
    } else {
      setResult(MEDIATOR_FALLBACK_TIPS.map((t) => `• ${t}`).join('\n'));
      setUsedFallback(true);
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Mediator" subtitle="Find the middle, kindly" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        <TextField label={`${profile.partner1Name || 'Partner 1'}'s non-negotiable`} value={p1} onChangeText={setP1} multiline />
        <TextField label={`${profile.partner2Name || 'Partner 2'}'s non-negotiable`} value={p2} onChangeText={setP2} multiline />
        <TextField label="Key constraint" value={constraint} onChangeText={setConstraint} placeholder="Budget, timeline, guest count…" />

        <Button label={loading ? 'Mediating…' : 'Mediate'} onPress={mediate} disabled={loading || (!p1.trim() && !p2.trim())} fullWidth />

        {result && (
          <Card style={{ marginTop: spacing.lg }}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>
              {usedFallback ? 'Offline suggestions' : "Vera's compromise"}
            </Text>
            {/* fonts.serifItalic gives the compromise the same elegant voice as the
                mockup's headline treatment, but at body size rather than display
                size — AI replies (and the offline bullet fallback) run much longer
                than the mockup's curated one-liner example. */}
            <Text style={{ fontFamily: fonts.serifItalic, fontSize: 18, lineHeight: 25, color: colors.textPrimary, marginTop: 10 }}>{result}</Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
