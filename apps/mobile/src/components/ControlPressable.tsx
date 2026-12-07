import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, type Insets, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, useHoverGesture } from 'react-native-gesture-handler';

import { androidFocusForeground } from '@/lib/press';
import { useTheme } from '@/theme/theme-provider';

type ControlState = { pressed: boolean; hovered: boolean; focused: boolean; highlighted: boolean };

type Props = Omit<ComponentProps<typeof Pressable>, 'style' | 'children' | 'android_ripple'> & {
  style?: StyleProp<ViewStyle> | ((state: ControlState) => StyleProp<ViewStyle>);
  children?: ReactNode | ((state: ControlState) => ReactNode);
  feedbackColor?: string;
  focusColor?: string | false;
  hoverHitSlop?: Insets;
};

export function ControlPressable({
  children,
  style,
  feedbackColor,
  focusColor,
  onFocus,
  onBlur,
  disabled,
  hoverHitSlop,
  ...props
}: Props) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const hover = useHoverGesture({
    enabled: !disabled,
    disableReanimated: true,
    cancelsJSResponder: false,
    cancelsTouchesInView: false,
    manualActivation: true,
    hitSlop: hoverHitSlop,
    onBegin: () => setHovered(true),
    onFinalize: () => setHovered(false),
  });

  const stateFor = (pressed: boolean): ControlState => ({
    pressed: !disabled && pressed,
    hovered: !disabled && hovered,
    focused: !disabled && focused,
    highlighted: !disabled && (pressed || hovered || focused),
  });

  return (
    <GestureDetector gesture={hover}>
      <Pressable
        {...props}
        disabled={disabled}
        android_ripple={disabled ? undefined : androidFocusForeground}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={({ pressed }) => {
          const state = stateFor(pressed);
          return [
            typeof style === 'function' ? style(state) : style,
            state.highlighted && feedbackColor ? { backgroundColor: feedbackColor } : null,
            state.focused && focusColor !== false
              ? {
                  outlineStyle: 'solid',
                  outlineWidth: 2,
                  outlineOffset: -2,
                  outlineColor: focusColor ?? colors.focusRing,
                }
              : null,
          ];
        }}
      >
        {typeof children === 'function' ? ({ pressed }) => children(stateFor(pressed)) : children}
      </Pressable>
    </GestureDetector>
  );
}
