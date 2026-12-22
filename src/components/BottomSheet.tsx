import React, { useState } from 'react';
import { Modal, View, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxHeightRatio?: number;
  // When true, the sheet is a single standard height with no collapse
  // toggle — for sheets where a variable height doesn't make sense.
  fixed?: boolean;
}

// Plain native Modal + a flat color backdrop. No gesture-handler pan on top
// of the content — that fought with the inner ScrollView's own scrolling and
// risked swallowing taps meant for buttons/fields inside the sheet.
// "Collapsible" is a tap on the handle to toggle between two fixed heights,
// which gets the same benefit without any gesture-recognizer conflicts.
export function BottomSheet({ visible, onClose, children, maxHeightRatio = 0.85, fixed = false }: BottomSheetProps) {
  const { colors, radii, spacing } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRatio = Math.min(0.45, maxHeightRatio);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => setCollapsed(false)}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.avoider}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              maxHeight: `${(fixed ? maxHeightRatio : collapsed ? collapsedRatio : maxHeightRatio) * 100}%`,
              paddingTop: 14,
              paddingBottom: 46,
              overflow: 'hidden',
            },
          ]}
        >
          {fixed ? (
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: '#E3DCD3' }]} />
            </View>
          ) : (
            <Pressable
              onPress={() => setCollapsed((c) => !c)}
              style={styles.handleWrap}
              accessibilityRole="button"
              accessibilityLabel={collapsed ? 'Expand sheet' : 'Collapse sheet'}
              hitSlop={{ top: 8, bottom: 8, left: 40, right: 40 }}
            >
              <View style={[styles.handle, { backgroundColor: '#E3DCD3' }]} />
              <Ionicons
                name={collapsed ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={colors.textSecondary}
                style={{ marginTop: 2 }}
              />
            </Pressable>
          )}
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: spacing.lg }}
            keyboardShouldPersistTaps="handled"
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              <View>{children}</View>
            </TouchableWithoutFeedback>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  avoider: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
