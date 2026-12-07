import { useState, type ComponentProps } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Touchable } from 'react-native-gesture-handler';

import { androidFocusForeground } from '@/lib/press';
import { useTheme } from '@/theme/theme-provider';
import { radius } from '@/theme/tokens';

type Props = Pick<
  ComponentProps<typeof Touchable>,
  'accessibilityRole' | 'accessibilityLabel' | 'accessibilityHint' | 'children' | 'disabled'
> & { onPress: () => void; style?: StyleProp<ViewStyle> };

/** One native view per row, with a rounded state layer only while interacting. */
export function Tappable({ style, disabled, ...props }: Props) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const highlighted = !disabled && (pressed || hovered || focused);
  return (
    <Touchable
      {...props}
      accessible
      disabled={disabled}
      accessibilityState={{ disabled }}
      androidRipple={androidFocusForeground}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        highlighted && { borderRadius: radius.sm },
        style,
        !disabled && (pressed || hovered) && { backgroundColor: colors.brandSubtle },
        focused &&
          !disabled && {
            outlineWidth: 2,
            outlineStyle: 'solid',
            outlineOffset: -2,
            outlineColor: colors.focusRing,
          },
      ]}
    />
  );
}
