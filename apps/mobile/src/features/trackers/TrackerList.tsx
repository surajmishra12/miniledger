import { formatPaise, trackerBalance } from '@miniledger/shared';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { InlineNotice } from '@/components/InlineNotice';
import { SearchField } from '@/components/SearchField';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SkeletonList } from '@/components/Skeleton';
import { Tappable } from '@/components/Tappable';
import { synchronizeLedger, useSyncStatus } from '@/features/ledger/local-store';
import { errorCopy } from '@/lib/error-copy';
import { deviceToday } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

import { useTrackers } from './api';

export function TrackerList() {
  const { colors } = useTheme();
  const query = useTrackers();
  const sync = useSyncStatus();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const needle = search.trim().toLowerCase();
  const today = deviceToday();
  const rows = query.data?.filter(
    (tracker) =>
      Boolean(tracker.archivedAt) === (filter === 'archived') &&
      (tracker.name.toLowerCase().includes(needle) ||
        tracker.personName?.toLowerCase().includes(needle)),
  );
  const refresh = () => void synchronizeLedger().then(() => query.refetch());
  return (
    <FlatList
      data={rows ?? []}
      keyExtractor={(tracker) => tracker.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshing={sync.busy}
      onRefresh={refresh}
      ListHeaderComponent={
        <View style={styles.controls}>
          <SearchField
            accessibilityLabel="Search trackers"
            value={search}
            onChangeText={setSearch}
            placeholder="Search trackers"
          />
          <SegmentedControl
            label="Trackers to show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <Button label="New tracker" compact onPress={() => router.push('/trackers/new')} />
        </View>
      }
      ListEmptyComponent={
        query.isPending ? (
          <SkeletonList rows={3} />
        ) : query.isError ? (
          <InlineNotice message={errorCopy(query.error)} actionLabel="Retry" onAction={refresh} />
        ) : (
          <AppText color="textSecondary">
            {needle
              ? 'No matching trackers.'
              : filter === 'archived'
                ? 'No archived trackers.'
                : 'Create a tracker for an amount you expect to receive or pay.'}
          </AppText>
        )
      }
      renderItem={({ item }) => {
        const balance = trackerBalance(item, today);
        return (
          <Tappable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/trackers/[id]', params: { id: item.id } })}
            style={[styles.row, { borderBottomColor: colors.outline }]}
          >
            <View style={styles.name}>
              <AppText variant="rowTitle">{item.name}</AppText>
              <AppText
                variant="secondary"
                color={
                  balance.status === 'Overdue' && !item.archivedAt ? 'dangerText' : 'textSecondary'
                }
              >
                {item.direction === 'IN' ? 'Money in' : 'Money out'} ·{' '}
                {item.archivedAt ? 'Archived' : balance.status}
              </AppText>
            </View>
            <View style={styles.money}>
              <AppText variant="rowTitle">
                {formatPaise(balance.surplus || balance.remaining)}
              </AppText>
              <AppText variant="secondary" color="textSecondary">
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

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.s5, paddingBottom: space.s6 },
  controls: { gap: space.s3, paddingBottom: space.s4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s2,
    paddingVertical: space.s3,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1 },
  money: { alignItems: 'flex-end', flexShrink: 1 },
});
