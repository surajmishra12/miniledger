import { formatPaise, type LoanDto } from '@miniledger/shared';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { dueStatus } from '@/lib/format';
import { loanReminder, shareReminder } from '@/lib/remind';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH_TARGET, radius, space, type ColorTokens } from '@/theme/tokens';

import { AppText } from './AppText';
import { ControlPressable } from './ControlPressable';
import { IconBadge } from './IconBadge';
import { Tappable } from './Tappable';

type Props = {
  loan: LoanDto;
  /** Stable handler (rows are memoised); receives the row's loan. */
  onPress: (loan: LoanDto) => void;
  /** Person column; off inside Person detail where the person is the page. */
  showPerson?: boolean;
  /** Inline Remind on overdue money you lent (Home). */
  remind?: boolean;
  /** The long Ledger list uses text for direction and a single hairline between entries. */
  compact?: boolean;
  separated?: boolean;
};

const TONE_TEXT: Record<ReturnType<typeof dueStatus>['tone'], keyof ColorTokens> = {
  danger: 'dangerText',
  warning: 'warningText',
  success: 'textTertiary',
  neutral: 'textSecondary',
};

/** The borrower or lender, payment direction, due status, and balance. */
export const LoanRow = memo(function LoanRow({
  loan,
  onPress,
  showPerson = true,
  remind = false,
  compact = false,
  separated = false,
}: Props) {
  const { colors } = useTheme();
  const lent = loan.direction === 'LENT';
  const status = dueStatus(loan);
  const repaid = loan.repaymentStatus === 'REPAID';
  const partial = loan.repaymentStatus === 'PARTIAL';
  const canRemind = remind && lent && loan.isOverdue;
  const balance = formatPaise(repaid ? loan.principalPaise : loan.outstandingPaise);

  const title = showPerson
    ? loan.person.name
    : `${lent ? 'Lent' : 'Borrowed'} ${repaid ? balance : formatPaise(loan.principalPaise)}`;
  const amountColor = repaid
    ? 'textTertiary'
    : compact && loan.isOverdue
      ? 'dangerText'
      : compact && lent
        ? 'lentText'
        : 'textPrimary';

  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={[
        showPerson ? loan.person.name : null,
        lent ? 'lent' : 'borrowed',
        repaid ? `${balance}, repaid` : `remaining ${balance}`,
        repaid ? null : status.label,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => onPress(loan)}
      style={[
        styles.row,
        compact && styles.compact,
        separated && {
          borderBottomColor: colors.outline,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      {!compact ? (
        <IconBadge
          icon={lent ? ArrowUpRight : ArrowDownLeft}
          tone={repaid ? 'neutral' : lent ? 'lent' : 'borrowed'}
        />
      ) : null}
      <View style={styles.middle}>
        <AppText
          variant="rowTitle"
          numberOfLines={1}
          color={repaid ? 'textSecondary' : 'textPrimary'}
          tabular={!showPerson}
        >
          {title}
        </AppText>
        <AppText variant="secondary" color={TONE_TEXT[status.tone]} numberOfLines={2}>
          {showPerson ? (
            <AppText variant="secondary" color="textSecondary">
              {lent ? 'Lent' : 'Borrowed'} ·{' '}
            </AppText>
          ) : null}
          {status.label}
        </AppText>
      </View>
      <View style={styles.right}>
        {/* Inside Person detail a repaid loan's title already carries its amount. */}
        {repaid && !showPerson ? null : (
          <AppText variant="rowTitle" weight="700" tabular align="right" color={amountColor}>
            {balance}
          </AppText>
        )}
        {canRemind ? (
          <ControlPressable
            accessibilityRole="button"
            accessibilityLabel={`Remind ${loan.person.name}`}
            accessibilityHint="Opens your apps to send a reminder message"
            feedbackColor={colors.brandSubtle}
            onPress={() => void shareReminder(loanReminder(loan))}
            style={styles.remind}
          >
            <AppText variant="secondary" weight="600" color="brandPrimary">
              Remind
            </AppText>
          </ControlPressable>
        ) : partial ? (
          <AppText variant="secondary" color="textSecondary" tabular>
            of {formatPaise(loan.principalPaise)}
          </AppText>
        ) : !showPerson && !repaid ? (
          <AppText variant="secondary" color="textSecondary">
            left
          </AppText>
        ) : null}
      </View>
    </Tappable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    paddingHorizontal: space.s4,
    paddingVertical: space.s3,
    minHeight: 72,
  },
  compact: { paddingHorizontal: space.s3, minHeight: 68 },
  middle: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end', gap: 2, flexShrink: 1, maxWidth: '40%' },
  remind: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    borderRadius: radius.full,
    paddingHorizontal: space.s2,
  },
});
