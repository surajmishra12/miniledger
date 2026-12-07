import {
  formatPaise,
  trackerBalance,
  trackerPayments,
  type TrackerEvent,
} from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Ellipsis,
  Pencil,
  RotateCcw,
  XCircle,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { InlineNotice } from '@/components/InlineNotice';
import { Screen } from '@/components/Screen';
import { SkeletonList } from '@/components/Skeleton';
import { StatusChip } from '@/components/StatusChip';
import { Tappable } from '@/components/Tappable';
import { synchronizeLedger } from '@/features/ledger/local-store';
import { updateTracker, useTracker } from '@/features/trackers/api';
import { trackerPresentation } from '@/features/trackers/presentation';
import { errorCopy } from '@/lib/error-copy';
import { deviceToday, formatDateLong } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

function eventTitle(entry: TrackerEvent, moneyIn: boolean) {
  switch (entry.kind) {
    case 'payment':
      return moneyIn ? 'Payment received' : 'Payment sent';
    case 'refund':
      return moneyIn ? 'Refund sent' : 'Refund received';
    case 'correction':
      return 'Payment corrected';
    case 'void':
      return 'Payment voided';
    case 'total':
      return 'Agreed amount changed';
    case 'archive':
      return entry.archived ? 'Tracker archived' : 'Tracker restored';
  }
}

export default function TrackerDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const query = useTracker(id);
  const tracker = query.data;
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = deviceToday();
  const balance = useMemo(
    () => (tracker ? trackerBalance(tracker, today) : null),
    [tracker, today],
  );
  const history = useMemo(() => tracker?.history.slice().reverse() ?? [], [tracker]);
  const payments = useMemo(() => (tracker ? trackerPayments(tracker) : null), [tracker]);
  const archive = useMutation({
    mutationFn: async () => {
      if (tracker) await updateTracker(id, tracker.version, { archived: !tracker.archivedAt });
    },
  });
  const refresh = useMutation({
    mutationFn: async () => {
      await synchronizeLedger();
      await query.refetch();
    },
  });
  const payment = menu ? payments?.get(menu) : undefined;
  const openActivity = (mode: 'payment' | 'refund' | 'correction' | 'void', paymentId?: string) => {
    router.push({
      pathname: '/trackers/[id]/activity',
      params: { id, mode, ...(paymentId ? { paymentId } : {}) },
    });
  };
  if (!tracker || !balance) {
    return (
      <Screen>
        <Header back title="Tracker" />
        {query.isPending ? (
          <SkeletonList rows={3} />
        ) : (
          <InlineNotice
            message={errorCopy(query.error)}
            actionLabel="Retry"
            onAction={() => refresh.mutate()}
          />
        )}
      </Screen>
    );
  }
  const moneyIn = tracker.direction === 'IN';
  const appearance = trackerPresentation(tracker, balance, today);
  const actions: SheetAction[] = [];
  if (menu === 'tracker') {
    actions.push({
      label: 'Edit tracker',
      icon: Pencil,
      onPress: () => router.push({ pathname: '/trackers/[id]/edit', params: { id } }),
    });
    if (!archive.isPending)
      actions.push({
        label: tracker.archivedAt ? 'Restore tracker' : 'Archive tracker',
        icon: tracker.archivedAt ? ArchiveRestore : Archive,
        onPress: () => {
          setError(null);
          void archive.mutateAsync().catch((failure: unknown) => setError(errorCopy(failure)));
        },
      });
  } else if (payment && menu) {
    if (payment.amountPaise > payment.refundedPaise)
      actions.push({
        label: 'Record refund',
        icon: RotateCcw,
        onPress: () => openActivity('refund', menu),
      });
    actions.push({
      label: 'Correct payment',
      icon: Pencil,
      onPress: () => openActivity('correction', menu),
    });
    if (!payment.refundedPaise)
      actions.push({
        label: 'Void payment',
        icon: XCircle,
        destructive: true,
        onPress: () => openActivity('void', menu),
      });
  }
  return (
    <Screen
      footer={
        !tracker.archivedAt ? (
          <Button
            label={moneyIn ? 'Record money received' : 'Record money paid'}
            onPress={() => openActivity('payment')}
          />
        ) : null
      }
    >
      <Header
        back
        title={tracker.name}
        right={
          <IconButton icon={Ellipsis} label="Tracker options" onPress={() => setMenu('tracker')} />
        }
      />
      <FlatList
        data={history}
        keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
        refreshing={refresh.isPending}
        onRefresh={() => refresh.mutate()}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.heading}>
            {error ? <InlineNotice tone="danger" message={error} /> : null}
            <View
              style={[
                styles.statement,
                { backgroundColor: colors.surface, borderColor: colors.outline },
              ]}
            >
              <View style={styles.line}>
                <AppText variant="secondary" weight="600" color="textSecondary">
                  {appearance.amountLabel}
                </AppText>
                <StatusChip kind={appearance.chip} label={appearance.status} />
              </View>
              <AppText
                variant="hero"
                color={appearance.amountColor}
                tabular
                selectable
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatPaise(balance.surplus || balance.remaining)}
              </AppText>
              <View style={[styles.rule, { backgroundColor: colors.outline }]} />
              <View style={styles.line}>
                <AppText color="textSecondary">{moneyIn ? 'Net received' : 'Net paid'}</AppText>
                <AppText
                  variant="rowTitle"
                  color={moneyIn && balance.net > 0 ? 'lentText' : 'textPrimary'}
                  tabular
                >
                  {formatPaise(balance.net)}
                </AppText>
              </View>
              <View style={styles.line}>
                <AppText color="textSecondary">Agreed amount</AppText>
                <AppText variant="rowTitle" tabular>
                  {formatPaise(tracker.totalPaise)}
                </AppText>
              </View>
              {tracker.personName || tracker.dueDate ? (
                <View style={styles.line}>
                  {tracker.personName ? (
                    <AppText variant="secondary" color="textSecondary">
                      {tracker.personName}
                    </AppText>
                  ) : null}
                  {tracker.dueDate ? (
                    <AppText variant="secondary" color="textSecondary">
                      Due {formatDateLong(tracker.dueDate)}
                    </AppText>
                  ) : null}
                </View>
              ) : null}
            </View>
            <AppText variant="section" accessibilityRole="header" style={styles.historyTitle}>
              Activity
            </AppText>
          </View>
        }
        ListEmptyComponent={
          <AppText color="textSecondary">Payments and changes will appear here.</AppText>
        }
        renderItem={({ item }) => {
          const voided = item.kind === 'payment' && payments?.get(item.id)?.voided;
          const editable = item.kind === 'payment' && !tracker.archivedAt && !voided;
          const incoming =
            (item.kind === 'payment' && moneyIn) || (item.kind === 'refund' && !moneyIn);
          const amountColor = voided ? 'textTertiary' : incoming ? 'lentText' : 'textPrimary';
          const inner = (
            <View style={[styles.event, { borderBottomColor: colors.outline }]}>
              <View style={styles.eventText}>
                <AppText variant="rowTitle" color={voided ? 'textTertiary' : 'textPrimary'}>
                  {eventTitle(item, moneyIn)}
                  {voided ? ' · Voided' : ''}
                </AppText>
                <AppText color="textSecondary" variant="secondary">
                  {formatDateLong('paidOn' in item ? item.paidOn : item.at.slice(0, 10))}
                </AppText>
                {'note' in item && item.note ? (
                  <AppText color="textSecondary" selectable>
                    {item.note}
                  </AppText>
                ) : null}
                {item.kind === 'total' ? (
                  <AppText color="textSecondary">Previously {formatPaise(item.previous)}</AppText>
                ) : null}
              </View>
              {'amountPaise' in item ? (
                <AppText
                  variant="rowTitle"
                  color={amountColor}
                  tabular
                  align="right"
                  style={styles.eventAmount}
                >
                  {formatPaise(item.amountPaise)}
                </AppText>
              ) : null}
              {editable ? <ChevronRight color={colors.textSecondary} size={18} /> : null}
            </View>
          );
          return editable ? (
            <Tappable
              accessibilityRole="button"
              accessibilityHint="Opens payment actions"
              onPress={() => setMenu(item.id)}
            >
              {inner}
            </Tappable>
          ) : (
            inner
          );
        }}
      />
      <ActionSheet
        visible={menu !== null}
        title={menu === 'tracker' ? 'Tracker options' : 'Payment actions'}
        onClose={() => setMenu(null)}
        actions={actions}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.s3, paddingBottom: space.s3 },
  historyTitle: { marginTop: space.s2 },
  statement: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: space.s5,
    gap: space.s2,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: space.s3,
  },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: space.s2 },
  list: { paddingBottom: space.s3 },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s2,
    paddingVertical: space.s3,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eventText: { flex: 1, gap: space.s1 },
  eventAmount: { maxWidth: '40%', flexShrink: 1 },
});
