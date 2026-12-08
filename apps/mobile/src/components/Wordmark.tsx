import { Image, StyleSheet, View } from 'react-native';

import ledgerMark from '@/assets/brand/ledger-mark-dark.png';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';

/** Compact monochrome app identifier. */
export function Wordmark({
  size = 'small',
  mark = true,
}: {
  size?: 'small' | 'large';
  mark?: boolean;
}) {
  const { colors } = useTheme();
  const markSize = size === 'large' ? 64 : 34;
  return (
    <View
      style={[styles.row, size === 'large' && styles.column]}
      accessibilityRole="header"
      accessibilityLabel="MiniLedger"
    >
      {mark ? (
        <View
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.mark,
            { width: markSize, height: markSize, backgroundColor: colors.brandPrimary },
          ]}
        >
          <Image
            source={ledgerMark}
            fadeDuration={0}
            style={{ width: markSize, height: markSize, tintColor: colors.onBrand }}
          />
        </View>
      ) : null}
      <AppText
        variant={size === 'large' ? 'title' : 'section'}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.text}
      >
        MiniLedger
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s2, flexShrink: 1 },
  column: { flexDirection: 'column', gap: space.s3 },
  mark: { borderRadius: radius.sm, justifyContent: 'center', alignItems: 'center' },
  text: { flexShrink: 1 },
});
