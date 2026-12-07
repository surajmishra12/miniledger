import { formatPaise, type SummaryDto } from '@miniledger/shared';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { plural } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';
import { ControlPressable } from './ControlPressable';

function Balance({
  label,
  paise,
  breakdown,
  icon: Icon,
  onPress,
  positive,
}: {
  label: string;
  paise: number;
  breakdown: string;
  icon: LucideIcon;
  onPress: () => void;
  positive?: boolean;
}) {
  const { colors } = useTheme();
  const amount = formatPaise(paise);
  return (
    <ControlPressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${amount}, ${breakdown}`}
      accessibilityHint="Shows matching loans"
      feedbackColor={colors.brandPressed}
      focusColor={colors.onHeroMuted}
      style={styles.balance}
      onPress={onPress}
    >
      <View style={styles.balanceTop}>
        <View style={[styles.direction, { backgroundColor: `${colors.onHero}18` }]}>
          <Icon
            size={19}
            color={positive ? colors.onHeroPositive : colors.onHeroMuted}
            strokeWidth={2}
          />
        </View>
        <ChevronRight size={16} color={colors.onHeroMuted} strokeWidth={1.75} />
      </View>
      <AppText variant="secondary" color="onHeroMuted" weight="600">
        {label}
      </AppText>
      <AppText
        variant="title"
        color={positive && paise > 0 ? 'onHeroPositive' : 'onHero'}
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {amount}
      </AppText>
      <AppText variant="secondary" color="onHeroMuted">
        {breakdown}
      </AppText>
    </ControlPressable>
  );
}

export function SummaryHero({
  summary,
  onReceive,
  onPay,
}: {
  summary: SummaryDto;
  onReceive: () => void;
  onPay: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.heroSurface }]}>
      <View style={styles.balances}>
        <Balance
          label="You’re owed"
          positive
          paise={summary.outstandingLent}
          breakdown={
            summary.peopleOwingYou
              ? `From ${plural(summary.peopleOwingYou, 'person', 'people')}`
              : 'Nothing to receive'
          }
          icon={ArrowUpRight}
          onPress={onReceive}
        />
        <View style={[styles.divider, { backgroundColor: `${colors.onHero}35` }]} />
        <Balance
          label="You owe"
          paise={summary.outstandingBorrowed}
          breakdown={
            summary.peopleYouOwe
              ? `To ${plural(summary.peopleYouOwe, 'person', 'people')}`
              : 'Nothing to pay'
          }
          icon={ArrowDownLeft}
          onPress={onPay}
        />
      </View>
      {summary.totalLent > 0 ? (
        <View style={[styles.totals, { borderColor: `${colors.onHero}35` }]}>
          <AppText variant="secondary" color="onHeroMuted" tabular>
            Lent to date{' '}
            <AppText variant="secondary" color="onHero" weight="600" tabular>
              {formatPaise(summary.totalLent)}
            </AppText>
          </AppText>
          <AppText variant="secondary" color="onHeroMuted" tabular>
            Repaid to you{' '}
            <AppText variant="secondary" color="onHero" weight="600" tabular>
              {formatPaise(summary.totalRepaid)}
            </AppText>
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, overflow: 'hidden' },
  balances: { flexDirection: 'row', padding: space.s2 },
  balance: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.lg,
    paddingHorizontal: space.s3,
    paddingVertical: space.s3,
    gap: space.s1,
  },
  balanceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.s1,
  },
  direction: {
    height: 34,
    width: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: space.s4 },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.s4,
    rowGap: space.s1,
    justifyContent: 'space-between',
    paddingHorizontal: space.s5,
    paddingVertical: space.s3,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
