import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { ControlPressable } from './ControlPressable';

import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH_TARGET, radius, type ColorTokens } from '@/theme/tokens';

type Props = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: keyof ColorTokens;
  disabled?: boolean;
};

/** Icon-only button with a 48dp target and an accessibility label (design.md §10.1). */
export function IconButton({ icon: Icon, label, onPress, color = 'textPrimary', disabled }: Props) {
  const { colors } = useTheme();
  return (
    <ControlPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ disabled }}
      feedbackColor={colors.brandSubtle}
      hitSlop={4}
      onPress={onPress}
      style={[styles.base, disabled && { opacity: 0.5 }]}
    >
      <Icon size={24} color={colors[color]} strokeWidth={1.75} />
    </ControlPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
