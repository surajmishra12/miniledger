import { NotebookText } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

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
          <NotebookText
            size={Math.round(markSize * 0.58)}
            color={colors.onBrand}
            strokeWidth={1.8}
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
