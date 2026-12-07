/**
 * S05 Loans: every loan, searchable and filterable, grouped by urgency under the default sort
 * (design.md S05). This is the brief's "loan list with overdue highlighted".
 */
import type { LoanDto } from '@miniledger/shared';
import { useLocalSearchParams, useRouter, useScrollToTop } from 'expo-router';
import {
  CalendarClock,
  CheckCheck,
  CircleAlert,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FilterChips } from '@/components/FilterChips';
import { InlineNotice } from '@/components/InlineNotice';
import { LoanRow } from '@/components/LoanRow';
import { RadioRow } from '@/components/RadioRow';
import { SearchField } from '@/components/SearchField';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SkeletonList } from '@/components/Skeleton';
import { Header } from '@/components/Header';
import { useAddSheet } from '@/features/ledger/AddSheet';
import { useLoanList, useSummary, type LoanFilters } from '@/features/ledger/api';
import { TrackerList } from '@/features/trackers/TrackerList';
import { EmptyLedgerIllustration } from '@/features/ledger/illustrations';
import {
  buildLoanItems,
  filterSummary,
  type ListItem,
  type LoanSection,
} from '@/features/ledger/sections';
import { useDebounced } from '@/lib/hooks';
import { useTheme } from '@/theme/theme-provider';
import { radius, space, type ColorTokens } from '@/theme/tokens';

type Direction = 'ALL' | 'LENT' | 'BORROWED';
type Status = 'all' | 'outstanding' | 'overdue' | 'repaid';
type Sort = LoanFilters['sort'];
type LoanSelection = { direction: Direction; status: Status; sort: Sort };
const DEFAULT_SELECTION: LoanSelection = { direction: 'ALL', status: 'all', sort: 'attention' };

const SORTS: { value: Sort; label: string }[] = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'recent', label: 'Recent activity' },
];

const SECTIONS: Record<
  LoanSection,
  { title: string; icon?: LucideIcon; color: keyof ColorTokens }
> = {
  overdue: { title: 'Overdue', icon: CircleAlert, color: 'dangerText' },
  soon: { title: 'Due soon', icon: CalendarClock, color: 'warningText' },
  upcoming: { title: 'Upcoming', color: 'textSecondary' },
  repaid: { title: 'Repaid', icon: CheckCheck, color: 'textSecondary' },
};

const isDirection = (v: unknown): v is Direction => v === 'ALL' || v === 'LENT' || v === 'BORROWED';
const isStatus = (v: unknown): v is Status =>
  v === 'all' || v === 'outstanding' || v === 'overdue' || v === 'repaid';

function LoansScreen({
  selection,
  onSelect,
  search,
  onSearch,
  handover,
}: {
  selection: LoanSelection;
  onSelect: (next: LoanSelection) => void;
  search: string;
  onSearch: (text: string) => void;
  handover?: string;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const openLoan = useCallback((loan: LoanDto) => router.push(`/loans/${loan.id}`), [router]);
  const addSheet = useAddSheet();
  const list = useRef<FlatList<ListItem<LoanDto>>>(null);
  useScrollToTop(list);

  const { direction, status, sort } = selection;
  const [draft, setDraft] = useState(selection);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debouncedSearch = useDebounced(search.trim());

  useEffect(() => {
    if (handover) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [handover]);

  const filters: LoanFilters = {
    sort,
    ...(direction !== 'ALL' ? { direction } : {}),
    ...(status !== 'all' ? { status } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  };
  const narrowed = filterSummary(filters);
  const filtersLabel = filterSummary({ direction: filters.direction, status: filters.status });
  const sortLabel = SORTS.find((option) => option.value === sort)?.label;
  const activeCount =
    Number(direction !== 'ALL') + Number(status !== 'all') + Number(sort !== 'attention');

  const summary = useSummary();
  const loans = useLoanList(filters);

  const loanItems = useMemo(() => {
    const seen = new Set<string>();
    const out: LoanDto[] = [];
    for (const page of loans.data?.pages ?? []) {
      for (const loan of page.items) {
        if (!seen.has(loan.id)) {
          seen.add(loan.id);
          out.push(loan);
        }
      }
    }
    return out;
  }, [loans.data]);

  const noLoansAtAll =
    !!summary.data && summary.data.totalLent === 0 && summary.data.totalBorrowed === 0;

  const rows = useMemo(() => buildLoanItems(loanItems, sort === 'attention'), [loanItems, sort]);

  const clearFilters = () => {
    onSelect(DEFAULT_SELECTION);
    onSearch('');
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const filtersBlock = (
    <View
      style={[
        styles.filters,
        { backgroundColor: colors.canvas, borderBottomColor: colors.outline },
      ]}
    >
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <SearchField
            value={search}
            onChangeText={(text) => {
              onSearch(text);
              list.current?.scrollToOffset({ offset: 0, animated: false });
            }}
            placeholder="Search loans"
            accessibilityLabel="Search loans by name"
          />
        </View>
        <Button
          label={activeCount ? `Filters (${activeCount})` : 'Filters'}
          accessibilityHint="Opens direction, status and sort options"
          icon={SlidersHorizontal}
          variant={activeCount ? 'primary' : 'secondary'}
          compact
          onPress={() => {
            Keyboard.dismiss();
            setDraft(selection);
            setFiltersOpen(true);
          }}
        />
      </View>
      {activeCount ? (
        <AppText
          variant="secondary"
          color="textSecondary"
          style={[styles.filterSummary, { backgroundColor: colors.surfaceMuted }]}
        >
          {[filtersLabel, sort !== 'attention' ? `Sorted by ${sortLabel?.toLowerCase()}` : null]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      ) : null}
    </View>
  );

  const state = loans.isPending ? (
    <SkeletonList />
  ) : loans.isError && !loans.data ? (
    <InlineNotice
      tone="offline"
      message="Couldn't load your loans."
      actionLabel="Retry"
      onAction={() => void loans.refetch()}
    />
  ) : !narrowed && (noLoansAtAll || loans.isSuccess) ? (
    <EmptyState
      illustration={<EmptyLedgerIllustration />}
      title="No loans yet"
      body="Record money you've lent or borrowed."
      actionLabel="Add your first loan"
      actionVariant="secondary"
      onAction={addSheet.openLoan}
    />
  ) : (
    <EmptyState
      title="No matching loans"
      body="Try another name or filter."
      actionLabel="Clear filters"
      actionVariant="secondary"
      onAction={clearFilters}
    />
  );

  const renderItem = useCallback(
    ({ item }: { item: ListItem<LoanDto> }) => {
      switch (item.kind) {
        case 'section': {
          const s = SECTIONS[item.section];
          const Icon = s.icon;
          return (
            <View style={styles.groupHeader}>
              {Icon ? <Icon size={16} color={colors[s.color]} strokeWidth={2} /> : null}
              <AppText variant="rowTitle" color={s.color} accessibilityRole="header">
                {s.title}
              </AppText>
            </View>
          );
        }
        case 'loan':
          return <LoanRow loan={item.loan} onPress={openLoan} compact separated={!item.last} />;
      }
    },
    [colors, openLoan],
  );

  return (
    <View style={[styles.fill, { backgroundColor: colors.canvas }]}>
      {/* The toolbar is always pinned. Keeping it outside the list avoids a scroll-driven transform. */}
      {filtersBlock}
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) => (row.kind === 'loan' ? row.loan.id : `s-${row.section}`)}
        renderItem={renderItem}
        ListEmptyComponent={<View style={styles.state}>{state}</View>}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (loans.hasNextPage && !loans.isFetchingNextPage && !loans.isError) {
            void loans.fetchNextPage();
          }
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            {loans.isFetchingNextPage ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : loans.isFetchNextPageError ? (
              <Button
                variant="ghost"
                compact
                label="Couldn't load more. Retry"
                onPress={() => void loans.fetchNextPage()}
              />
            ) : null}
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={loans.isRefetching && !loans.isFetchingNextPage}
            onRefresh={() => {
              void loans.refetch();
              void summary.refetch();
            }}
            colors={[colors.brandPrimary]}
            progressBackgroundColor={colors.surface}
          />
        }
        contentContainerStyle={styles.content}
      />

      <BottomSheet visible={filtersOpen} title="Loan filters" onClose={() => setFiltersOpen(false)}>
        <View style={styles.filterGroup}>
          <AppText variant="rowTitle" accessibilityRole="header">
            Direction
          </AppText>
          <FilterChips
            label="Direction"
            value={draft.direction}
            onChange={(value) => setDraft({ ...draft, direction: value })}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'LENT', label: 'Lent' },
              { value: 'BORROWED', label: 'Borrowed' },
            ]}
          />
        </View>
        <View style={styles.filterGroup}>
          <AppText variant="rowTitle" accessibilityRole="header">
            Status
          </AppText>
          <FilterChips
            label="Status"
            value={draft.status}
            onChange={(value) => setDraft({ ...draft, status: value })}
            options={[
              { value: 'all', label: 'All' },
              { value: 'outstanding', label: 'Outstanding' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'repaid', label: 'Repaid' },
            ]}
          />
        </View>
        <View style={styles.filterGroup}>
          <AppText variant="rowTitle" accessibilityRole="header">
            Sort by
          </AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel="Sort by">
            {SORTS.map((option) => (
              <RadioRow
                key={option.value}
                label={option.label}
                selected={draft.sort === option.value}
                onPress={() => setDraft({ ...draft, sort: option.value })}
              />
            ))}
          </View>
        </View>
        <View style={styles.filterActions}>
          <Button label="Reset" variant="ghost" onPress={() => setDraft(DEFAULT_SELECTION)} />
          <Button
            label="Apply filters"
            style={styles.fill}
            onPress={() => {
              onSelect(draft);
              setFiltersOpen(false);
              list.current?.scrollToOffset({ offset: 0, animated: false });
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

export default function LedgerScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ f?: string; direction?: string; status?: string }>();
  const [view, setView] = useState<'loans' | 'trackers'>('loans');
  const [selection, setSelection] = useState(DEFAULT_SELECTION);
  const [search, setSearch] = useState('');
  const [trackerSearch, setTrackerSearch] = useState('');
  const [trackerFilter, setTrackerFilter] = useState<'active' | 'archived'>('active');
  const [handover, setHandover] = useState<string>();
  if (params.f !== handover) {
    setHandover(params.f);
    if (params.f) {
      setView('loans');
      setSearch('');
      setSelection({
        direction: isDirection(params.direction) ? params.direction : 'ALL',
        status: isStatus(params.status) ? params.status : 'all',
        sort: 'attention',
      });
    }
  }
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.canvas }]} edges={['top']}>
      <View style={{ paddingHorizontal: space.s5, paddingBottom: space.s3 }}>
        <Header title="Ledger" large />
        <SegmentedControl
          label="Ledger view"
          value={view}
          onChange={(next) => {
            Keyboard.dismiss();
            setView(next);
          }}
          options={[
            { value: 'loans', label: 'Loans' },
            { value: 'trackers', label: 'Trackers' },
          ]}
        />
      </View>
      {view === 'loans' ? (
        <LoansScreen
          selection={selection}
          onSelect={setSelection}
          search={search}
          onSearch={setSearch}
          handover={handover}
        />
      ) : (
        <TrackerList
          search={trackerSearch}
          onSearch={setTrackerSearch}
          filter={trackerFilter}
          onFilter={setTrackerFilter}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.s5, paddingBottom: space.s10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: space.s2, flexWrap: 'wrap' },
  search: { flexGrow: 1, flexBasis: 140 },
  filters: {
    gap: space.s2,
    paddingBottom: space.s3,
    paddingHorizontal: space.s5,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s2,
    minHeight: 44,
    paddingHorizontal: space.s3,
    paddingTop: space.s2,
  },
  filterSummary: {
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    paddingVertical: space.s1,
    paddingHorizontal: space.s2,
  },
  filterGroup: { gap: space.s2 },
  filterActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 },
  state: { marginTop: space.s2 },
  footer: { minHeight: space.s10, alignItems: 'center', justifyContent: 'center' },
});
