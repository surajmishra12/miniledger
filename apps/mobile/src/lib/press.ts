import { useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

// A transparent stateful foreground replaces Android's default focus highlight.
// The native touchable skips color 0, so retain one RGB bit with alpha set to zero.
export const androidFocusForeground = { color: '#01000000', foreground: true } as const;

/**
 * Press feedback over ~120 ms. Reduce motion keeps the control at its default scale.
 */
export function usePressFeedback(reduceMotion: boolean, scaleTo = 0.98) {
  const [scale] = useState(() => new Animated.Value(1));
  const animation = useRef<Animated.CompositeAnimation | null>(null);

  const to = (value: number) => {
    animation.current?.stop();
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    animation.current = Animated.timing(scale, {
      toValue: value,
      duration: 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.current.start();
  };

  return {
    scaleStyle: { transform: [{ scale }] },
    onPressIn: () => to(scaleTo),
    onPressOut: () => to(1),
  };
}
