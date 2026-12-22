import React, { useState } from 'react';
import { View, Text, TextInput, TextInputProps, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function TextField({ label, error, style, ...rest }: TextFieldProps) {
  const { colors, spacing, radii, typography, shadows } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text
        maxFontSizeMultiplier={1.3}
        style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}
      >
        {label}
      </Text>
      <View
        style={[
          {
            borderRadius: radii.md,
            backgroundColor: colors.fieldBackground,
            minHeight: rest.multiline ? 92 : 50,
            justifyContent: rest.multiline ? 'flex-start' : 'center',
            paddingHorizontal: spacing.md,
            paddingVertical: rest.multiline ? spacing.sm + 2 : 0,
          },
          shadows.card,
          focused && { borderWidth: 1.5, borderColor: error ? colors.error : colors.primary },
        ]}
      >
        <TextInput
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          maxFontSizeMultiplier={1.3}
          placeholderTextColor={colors.textTertiary}
          style={[
            styles.input,
            // lineHeight must exceed fontSize here — with padding:0 above,
            // Android's TextInput otherwise clips ascenders/descenders
            // (and the placeholder) to a box sized from fontSize alone.
            { color: colors.textPrimary, fontSize: typography.body.fontSize, lineHeight: typography.body.lineHeight },
            style,
          ]}
        />
      </View>
      {!!error && (
        <Text maxFontSizeMultiplier={1.3} style={{ color: colors.error, fontSize: 12, marginTop: spacing.xs }}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    padding: 0,
  },
});
