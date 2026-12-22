import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, Alert, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Chip } from '../../components/Chip';
import { useTheme } from '../../theme/ThemeProvider';
import { useChat } from '../../storage/repositories/useChat';
import { callAI, getStoredApiKey, VERA_SYSTEM_PROMPT, VERA_QUICK_PROMPTS } from '../../services/aiService';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'AskVera'>;

export function AskVeraScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { messages, addMessage, clear } = useChat();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const confirmClear = () => {
    if (messages.length === 0) return;
    Alert.alert('Clear conversation?', 'This removes every message in this chat. Older messages may still show raw markdown from before a recent fix — clearing starts you fresh.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clear },
    ]);
  };

  useEffect(() => {
    const check = () => getStoredApiKey().then((key) => setHasApiKey(!!key));
    check();
    const unsubscribe = navigation.addListener('focus', () => {
      check();
      // Jump straight to the latest message whenever this screen comes back
      // into view (switching tabs away and back, or returning from
      // Settings) rather than leaving the scroll wherever it happened to be.
      scrollRef.current?.scrollToEnd({ animated: false });
    });
    return unsubscribe;
  }, [navigation]);

  const send = async (text: string) => {
    if (!text.trim() || sending) return;
    Keyboard.dismiss();
    addMessage('user', text.trim());
    setInput('');
    setSending(true);
    const reply = await callAI(VERA_SYSTEM_PROMPT, text.trim());
    addMessage(
      'assistant',
      reply ??
        "I'm not able to answer right now — either you're offline, or today's shared question limit is reached (add your own key in Settings to skip that). Here's a tip in the meantime: break big questions into smaller ones — venue, then vows, then vendors — and tackle one a day."
    );
    setSending(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Vera" subtitle="Your planning assistant" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightLabel="Clear" onRightPress={confirmClear} />
      {hasApiKey === false && (
        <Pressable
          onPress={() => navigation.navigate('Settings')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.primaryLight,
            marginHorizontal: spacing.lg,
            marginTop: spacing.xs,
            paddingVertical: 10,
            paddingHorizontal: spacing.md,
            borderRadius: 14,
          }}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginRight: spacing.sm }} />
          <Text style={{ color: colors.textPrimary, fontSize: 12, flex: 1 }}>
            Using The Wedding Journal's shared connection — add your own key in Settings for unlimited questions
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textPrimary} />
        </Pressable>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && (
            <Text style={{ color: colors.textSecondary, marginBottom: spacing.md, fontSize: 14 }}>
              Ask Vera anything about your wedding — vows, budgets, tricky family dynamics.
            </Text>
          )}
          {messages.map((m) => (
            <View
              key={m.id}
              style={[
                {
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  backgroundColor: m.role === 'user' ? colors.secondary : colors.surface,
                  borderRadius: 20,
                  borderBottomRightRadius: m.role === 'user' ? 6 : 20,
                  borderBottomLeftRadius: m.role === 'user' ? 20 : 6,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  marginBottom: spacing.sm,
                  maxWidth: '84%',
                },
                m.role === 'assistant' && shadows.card,
              ]}
            >
              <Text style={{ color: m.role === 'user' ? colors.background : colors.textPrimary, fontSize: 14, lineHeight: 21 }}>{m.text}</Text>
            </View>
          ))}
          {sending && (
            <View
              style={[
                {
                  alignSelf: 'flex-start',
                  backgroundColor: colors.surface,
                  borderRadius: 20,
                  borderBottomLeftRadius: 6,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  marginBottom: spacing.sm,
                },
                shadows.card,
              ]}
            >
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Vera is thinking…</Text>
            </View>
          )}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingLeft: spacing.lg, flexGrow: 0 }}>
          {VERA_QUICK_PROMPTS.map((p) => (
            <Chip key={p} label={p} onPress={() => send(p)} />
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
          <View style={[{ flex: 1, height: 52, borderRadius: 999, backgroundColor: colors.surface, paddingHorizontal: spacing.md, justifyContent: 'center' }, shadows.card]}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask Vera anything…"
              placeholderTextColor={colors.textTertiary}
              style={{ color: colors.textPrimary, fontSize: 14 }}
              onSubmitEditing={() => send(input)}
            />
          </View>
          <Pressable
            onPress={() => send(input)}
            accessibilityRole="button"
            accessibilityLabel="Send"
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-up" size={20} color={colors.background} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
