import { Image, View } from 'react-native';

import bookmark from '@/assets/brand/ledger-mark-dark.png';
import { useTheme } from '@/theme/theme-provider';
import { radius } from '@/theme/tokens';

export function BrandMark({ size }: { size: number }) {
  const { colors } = useTheme();
  const glyphSize = Math.round(size * 0.58);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: radius.sm,
        backgroundColor: colors.brandPrimary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Image
        source={bookmark}
        fadeDuration={0}
        style={{ width: glyphSize, height: glyphSize, tintColor: colors.onBrand }}
      />
    </View>
  );
}
