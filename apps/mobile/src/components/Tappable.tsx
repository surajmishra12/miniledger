import { Pressable, type PressableProps } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

/** Native state feedback keeps every scrolling row free of React state and animation nodes. */
export function Tappable({ style, disabled, ...props }: PressableProps) {
  const { colors, ripple } = useTheme();
  return (
    <Pressable
      {...props}
      disabled={disabled}
      android_ripple={disabled ? undefined : { color: ripple }}
      style={
        process.env.EXPO_OS === 'android'
          ? style
          : (state) => [
              typeof style === 'function' ? style(state) : style,
              state.pressed ? { backgroundColor: colors.surfaceMuted } : null,
            ]
      }
    />
  );
}
