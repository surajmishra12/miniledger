import { formatPaise, trackerBalance } from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Plus } from 'lucide-react-native';
import { useDeferredValue, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconBadge } from '@/components/IconBadge';
import { InlineNotice } from '@/components/InlineNotice';
import { SearchField } from '@/components/SearchField';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SkeletonList } from '@/components/Skeleton';
import { Tappable } from '@/components/Tappable';
import { synchronizeLedger } from '@/features/ledger/local-store';
import { errorCopy } from '@/lib/error-copy';
import { deviceToday } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { useTrackers } from './api';
import { trackerPresentation } from './presentation';

type Props = {
  search: string;
  onSearch: (text: string) => void;
  filter: 'active' | 'archived';
  onFilter: (filter: 'active' | 'archived') => void;
};

export function TrackerList({ search, onSearch, filter, onFilter }: Props) {
  const router = useRouter();
  const newTracker = () => router.push('/trackers/new');
  const { colors } = useTheme();
  const query = useTrackers();
  const needle = useDeferredValue(search.trim().toLowerCase());
  const today = deviceToday();
  const rows = useMemo(
    () =>
      query.data?.filter(
        (tracker) =>
          Boolean(tracker.archivedAt) === (filter === 'archived') &&
          (tracker.name.toLowerCase().includes(needle) ||
            tracker.personName?.toLowerCase().includes(needle)),
      ),
    [filter, needle, query.data],
  );
  const refresh = useMutation({
    mutationFn: async () => {
      await synchronizeLedger();
      await query.refetch();
    },
  });
  const showFirstTracker = query.isSuccess && !rows?.length && !needle && filter === 'active';
  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(tracker) => tracker.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshing={refresh.isPending}
      onRefresh={() => refresh.mutate()}
      ListHeaderComponent={
        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <View style={styles.search}>
              <SearchField
                accessibilityLabel="Search trackers"
                value={search}
                onChangeText={onSearch}
                placeholder="Search trackers"
              />
            </View>
            {!showFirstTracker ? (
              <Button label="New tracker" icon={Plus} compact onPress={newTracker} />
            ) : null}
          </View>
          <SegmentedControl
            label="Trackers to show"
            value={filter}
            onChange={onFilter}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </View>
      }
      ListEmptyComponent={
        query.isPending ? (
          <SkeletonList rows={3} />
        ) : query.isError && !query.data ? (
          <InlineNotice
            message={errorCopy(query.error)}
            actionLabel="Retry"
            onAction={() => refresh.mutate()}
          />
        ) : needle ? (
          <EmptyState
            title="No matching trackers"
            body="Search by tracker name or person."
            actionLabel="Clear search"
            actionVariant="secondary"
            onAction={() => onSearch('')}
          />
        ) : filter === 'archived' ? (
          <EmptyState
            title="No archived trackers"
            body="Archived trackers keep their payment history here."
            actionLabel="Show active trackers"
            actionVariant="secondary"
            onAction={() => onFilter('active')}
          />
        ) : (
          <EmptyState
            title="No active trackers"
            body="Track an amount you expect to receive or pay."
            actionLabel="Create a tracker"
            onAction={newTracker}
          />
        )
      }
      ItemSeparatorComponent={TrackerSeparator}
      renderItem={({ item }) => {
        const balance = trackerBalance(item, today);
        const moneyIn = item.direction === 'IN';
        const appearance = trackerPresentation(item, balance, today);
        return (
          <Tappable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/trackers/[id]', params: { id: item.id } })}
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.outline }]}
          >
            <IconBadge
              icon={moneyIn ? ArrowUpRight : ArrowDownLeft}
              tone={moneyIn ? 'lent' : 'borrowed'}
              size={32}
            />
            <View style={styles.name}>
              <AppText variant="rowTitle">{item.name}</AppText>
              {item.personName ? (
                <AppText variant="secondary" color="textSecondary">
                  {item.personName}
                </AppText>
              ) : null}
              <AppText variant="secondary" color={appearance.statusColor}>
                {moneyIn ? 'Money in' : 'Money out'} · {appearance.status}
              </AppText>
            </View>
            <View style={styles.money}>
              <AppText
                variant="rowTitle"
                weight="700"
                color={appearance.amountColor}
                tabular
                align="right"
              >
                {formatPaise(balance.surplus || balance.remaining)}
              </AppText>
              <AppText variant="secondary" color="textSecondary" align="right">
                {balance.surplus ? 'Overpaid' : 'Remaining'}
              </AppText>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </Tappable>
        );
      }}
    />
  );
}

function TrackerSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.s5, paddingBottom: space.s6 },
  controls: { gap: space.s3, paddingBottom: space.s4 },
  searchRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s2 },
  search: { flexGrow: 1, flexBasis: 140 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    padding: space.s3,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.lg,
    overflow: 'hidden',
    minHeight: 72,
  },
  name: { flex: 1, gap: 2 },
  money: { alignItems: 'flex-end', maxWidth: '38%', flexShrink: 1 },
  separator: { height: space.s2 },
});
