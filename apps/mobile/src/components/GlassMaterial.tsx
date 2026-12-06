import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

/** A single translucent layer and two hairlines keep this material cheap to composite. */
export function GlassMaterial({ radius }: { radius: number }) {
  const { colors, reduceTransparency } = useTheme();
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: radius,
          backgroundColor: reduceTransparency ? colors.surfaceRaised : colors.glass,
          borderColor: reduceTransparency ? colors.outlineStrong : colors.glassRim,
          borderWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      {!reduceTransparency ? (
        <View
          style={[
            styles.highlight,
            {
              borderTopColor: colors.glassHighlight,
              borderRadius: Math.max(0, radius - 1),
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  highlight: {
    position: 'absolute',
    bottom: 0,
    top: 1,
    left: 1,
    right: 1,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
