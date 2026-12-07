import { formatPaise, type SummaryDto } from '@miniledger/shared';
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
  onPress,
  direction,
}: {
  label: string;
  paise: number;
  breakdown?: string;
  onPress: () => void;
  direction: 'incoming' | 'outgoing';
}) {
  const { colors } = useTheme();
  const amount = formatPaise(paise);
  const amountColor =
    paise === 0 ? 'onHero' : direction === 'incoming' ? 'onHeroPositive' : 'onHeroOutgoing';
  return (
    <ControlPressable
      accessibilityRole="button"
      accessibilityLabel={breakdown ? `${label}, ${amount}, ${breakdown}` : `${label}, ${amount}`}
      accessibilityHint="Shows matching loans"
      feedbackColor={`${colors.onHero}14`}
      focusColor={colors.onHeroMuted}
      style={styles.balance}
      onPress={onPress}
    >
      <AppText variant="secondary" color="onHeroMuted" weight="600">
        {label}
      </AppText>
      <AppText variant="title" color={amountColor} tabular numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </AppText>
      {breakdown ? (
        <AppText variant="secondary" color="onHeroMuted">
          {breakdown}
        </AppText>
      ) : null}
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
          label="To receive"
          direction="incoming"
          paise={summary.outstandingLent}
          breakdown={
            summary.peopleOwingYou
              ? `From ${plural(summary.peopleOwingYou, 'person', 'people')}`
              : undefined
          }
          onPress={onReceive}
        />
        <View style={[styles.divider, { backgroundColor: `${colors.onHero}35` }]} />
        <Balance
          label="To repay"
          direction="outgoing"
          paise={summary.outstandingBorrowed}
          breakdown={
            summary.peopleYouOwe
              ? `To ${plural(summary.peopleYouOwe, 'person', 'people')}`
              : undefined
          }
          onPress={onPay}
        />
      </View>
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
    paddingVertical: space.s2,
    gap: space.s1,
  },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: space.s2 },
});
