import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { AppText } from './AppText';
import { BrandMark } from './BrandMark';

/** Compact monochrome app identifier. */
export function Wordmark({ size = 'small' }: { size?: 'small' | 'large' }) {
  const large = size === 'large';
  return (
    <View
      style={[styles.row, large && styles.column]}
      accessibilityRole="header"
      accessibilityLabel="MiniLedger"
    >
      <BrandMark size={large ? 64 : 34} />
      <AppText
        variant={large ? 'title' : 'section'}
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
  text: { flexShrink: 1 },
});
