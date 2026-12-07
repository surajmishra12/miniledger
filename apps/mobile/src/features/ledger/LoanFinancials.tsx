import { formatPaise, type LoanDto } from '@miniledger/shared';
import { Send } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AnimatedAmount } from '@/components/AnimatedAmount';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { StatusChip, type ChipKind } from '@/components/StatusChip';
import { dueStatus, formatDateLong } from '@/lib/format';
import { curves, durations } from '@/theme/motion';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

const COUNTDOWN: Record<ReturnType<typeof dueStatus>['tone'], ChipKind> = {
  danger: 'danger',
  warning: 'warning',
  success: 'success',
  neutral: 'due',
};

/** Lead with the remaining balance, then show the original amount and repayment progress. */
export function LoanFinancials({ loan, onRemind }: { loan: LoanDto; onRemind?: () => void }) {
  const { colors, reduceMotion } = useTheme();
  const lent = loan.direction === 'LENT';
  const status = dueStatus(loan);
  const repaid = loan.repaymentStatus === 'REPAID';
  const ratio = loan.principalPaise > 0 ? loan.repaidPaise / loan.principalPaise : 0;
  const balanceColor = repaid
    ? 'successText'
    : loan.isOverdue
      ? 'dangerText'
      : lent
        ? 'lentText'
        : 'textPrimary';

  const progress = useSharedValue(ratio);
  useEffect(() => {
    progress.set(
      reduceMotion
        ? ratio
        : withTiming(ratio, { duration: durations.progress, easing: curves.standard }),
    );
  }, [ratio, reduceMotion, progress]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, progress.get()) }] }));

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
      <View style={styles.top}>
        <View style={styles.chips}>
          <StatusChip kind={lent ? 'lent' : 'borrowed'} label={lent ? 'Lent' : 'Borrowed'} />
          <StatusChip kind={COUNTDOWN[status.tone]} label={status.label} />
        </View>
        <View>
          <AppText variant="secondary" color="textSecondary">
            {repaid ? 'Remaining balance' : lent ? 'Remaining to receive' : 'Remaining to pay back'}
          </AppText>
          <AnimatedAmount
            paise={loan.outstandingPaise}
            variant="hero"
            color={balanceColor}
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
          />
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.outline }]} />

      <View style={styles.body}>
        <View style={styles.columns}>
          <View style={styles.column}>
            <AppText variant="secondary" color="textSecondary">
              Original
            </AppText>
            <AppText variant="rowTitle" tabular selectable>
              {formatPaise(loan.principalPaise)}
            </AppText>
          </View>
          <View style={styles.column}>
            <AppText variant="secondary" color="textSecondary">
              {lent ? 'Received' : 'Paid back'}
            </AppText>
            <AnimatedAmount
              paise={loan.repaidPaise}
              variant="rowTitle"
              color={loan.repaidPaise > 0 && lent ? 'lentText' : 'textPrimary'}
              selectable
            />
          </View>
        </View>

        <View style={styles.progressRow}>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Repaid"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
            style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
          >
            <Animated.View style={[styles.fill, { backgroundColor: colors.successText }, bar]} />
          </View>
          <AppText variant="secondary" color="textSecondary" tabular>
            {Math.floor(ratio * 100)}% repaid
          </AppText>
        </View>

        <View style={styles.dueRow}>
          <AppText
            variant="secondary"
            color={
              status.tone === 'danger'
                ? 'dangerText'
                : status.tone === 'warning'
                  ? 'warningText'
                  : 'textSecondary'
            }
            style={styles.flex}
          >
            {repaid
              ? `Was due ${formatDateLong(loan.dueDate)}`
              : `Due ${formatDateLong(loan.dueDate)}`}
          </AppText>
          {onRemind ? (
            <Button variant="ghost" compact icon={Send} label="Remind" onPress={onRemind} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2 },
  top: { padding: space.s5, gap: space.s4 },
  divider: { height: StyleSheet.hairlineWidth * 2, marginHorizontal: space.s5 },
  body: { padding: space.s5, gap: space.s4 },
  chips: { flexDirection: 'row', gap: space.s2, flexWrap: 'wrap' },
  columns: { flexDirection: 'row', gap: space.s4 },
  column: { flex: 1, gap: 2 },
  progressRow: { flexDirection: 'row', gap: space.s3, alignItems: 'center' },
  track: { flex: 1, height: 6, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.full, transformOrigin: 'left center' },
  dueRow: { flexDirection: 'row', alignItems: 'center', gap: space.s2, minHeight: 32 },
  flex: { flex: 1 },
});
