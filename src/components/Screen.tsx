import React from 'react';
import { ScrollView, View, StyleSheet, ViewStyle, StyleProp, Platform, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}

export function Screen({ children, scroll = true, style, edges = ['top', 'left', 'right'] }: ScreenProps) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }, style]} edges={edges}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl }}
          contentInsetAdjustmentBehavior="automatic"
          // Deliberately no KeyboardAvoidingView here — that shifts the whole
          // page up whenever ANY field is focused, even one already visible
          // above the keyboard. This alone lets iOS scroll just enough to
          // reveal the focused field only when the keyboard would actually
          // cover it, and leaves the page alone otherwise.
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <View>{children}</View>
          </TouchableWithoutFeedback>
        </ScrollView>
      ) : (
        <View style={[styles.flex, { paddingHorizontal: spacing.lg, paddingVertical: spacing.md }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
