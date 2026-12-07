import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Animated, StyleSheet, View, type ViewStyle } from 'react-native';

import { usePressFeedback } from '@/lib/press';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH_TARGET, radius, space, type ColorTokens } from '@/theme/tokens';

import { AppText } from './AppText';
import { ControlPressable } from './ControlPressable';

const AnimatedPressable = Animated.createAnimatedComponent(ControlPressable);

export type ButtonVariant = 'primary' | 'tonal' | 'secondary' | 'destructive' | 'ghost';

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  /** Label while loading, e.g. "Saving…". */
  loadingLabel?: string;
  disabled?: boolean;
  icon?: LucideIcon;
  compact?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
};

type Palette = { bg: string; pressed: string; text: keyof ColorTokens; border?: string };

function palette(variant: ButtonVariant, c: ColorTokens): Palette {
  switch (variant) {
    case 'primary':
      return { bg: c.brandPrimary, pressed: c.brandPressed, text: 'onBrand' };
    case 'tonal':
      return { bg: c.brandSubtle, pressed: c.surfaceMuted, text: 'brandPrimary' };
    case 'secondary':
      return {
        bg: c.surface,
        pressed: c.surfaceMuted,
        text: 'textPrimary',
        border: c.outlineStrong,
      };
    case 'destructive':
      return {
        bg: c.surface,
        pressed: c.dangerSurface,
        text: 'dangerText',
        border: c.outlineStrong,
      };
    case 'ghost':
      return { bg: 'transparent', pressed: c.brandSubtle, text: 'brandPrimary' };
  }
}

/** 52dp buttons with pressed/disabled/loading states (design.md §4, §7.1, §7.3). */
export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  loadingLabel,
  disabled = false,
  icon: Icon,
  compact = false,
  style,
  accessibilityHint,
}: Props) {
  const { colors, reduceMotion } = useTheme();
  const press = usePressFeedback(reduceMotion);
  const p = palette(variant, colors);
  const inactive = disabled || loading;
  // Disabled = textTertiary on surfaceMuted, never faded opacity (design.md §2.3).
  // Loading keeps the button's own colours so it reads as busy, not unavailable.
  const disabledLook = disabled && !loading;
  const textColor: keyof ColorTokens = disabledLook ? 'textTertiary' : p.text;
  const background = disabledLook
    ? variant === 'ghost'
      ? 'transparent'
      : colors.surfaceMuted
    : p.bg;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={loading && loadingLabel ? loadingLabel : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      feedbackColor={p.pressed}
      focusColor={variant === 'primary' ? colors.onBrand : colors.focusRing}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: background,
          borderColor: disabledLook ? 'transparent' : (p.border ?? 'transparent'),
          borderWidth: p.border && !disabledLook ? 1 : 0,
        },
        press.scaleStyle,
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator size="small" color={colors[p.text]} />
        ) : Icon ? (
          <Icon size={20} color={colors[textColor]} strokeWidth={1.75} />
        ) : null}
        <AppText variant="button" color={textColor} align="center" style={styles.label}>
          {loading && loadingLabel ? loadingLabel : label}
        </AppText>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.s5,
    paddingVertical: space.s2,
  },
  regular: { minHeight: 52 },
  compact: { minHeight: MIN_TOUCH_TARGET, alignSelf: 'flex-start', paddingHorizontal: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s2, flexShrink: 1 },
  label: { flexShrink: 1 },
});
