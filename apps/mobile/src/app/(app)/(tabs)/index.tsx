import { formatPaise, type LoanDto } from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useIsFocused, useRouter, useScrollToTop } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CheckCheck, ChevronRight, CircleAlert, ClipboardList, Plus } from 'lucide-react-native';
import { useCallback, useRef, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Group } from '@/components/Group';
import { IconBadge } from '@/components/IconBadge';
import { InlineNotice } from '@/components/InlineNotice';
import { LoanRow } from '@/components/LoanRow';
import { SectionHeader } from '@/components/SectionHeader';
import { SkeletonBlock, SkeletonList } from '@/components/Skeleton';
import { SummaryHero } from '@/components/SummaryHero';
import { Tappable } from '@/components/Tappable';
import { Wordmark } from '@/components/Wordmark';
import { useAddSheet } from '@/features/ledger/AddSheet';
import { SyncIndicator } from '@/features/ledger/SyncIndicator';
import { useLoanList, useSummary } from '@/features/ledger/api';
import { synchronizeLedger } from '@/features/ledger/local-store';
import { useOpenLoans } from '@/features/ledger/navigation';
import { errorCopy } from '@/lib/error-copy';
import { plural } from '@/lib/format';
import { LightThemeSurface, useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

export default function HomeScreen() {
  const focused = useIsFocused();
  return (
    <LightThemeSurface>
      {focused ? <StatusBar style="dark" /> : null}
      <HomeContent />
    </LightThemeSurface>
  );
}

function HomeContent() {
  const router = useRouter();
  const openLoans = useOpenLoans();
  const { colors } = useTheme();
  const addSheet = useAddSheet();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const openLoan = useCallback((loan: LoanDto) => router.push(`/loans/${loan.id}`), [router]);
  useScrollToTop(scroll);

  const summary = useSummary();
  const attention = useLoanList({ status: 'outstanding', sort: 'attention' }, 5);
  const data = summary.data;
  const loans = attention.data?.pages[0]?.items ?? [];
  const hasLoans = !!data && (data.totalLent > 0 || data.totalBorrowed > 0);
  const hasOverdue = !!data && (data.overdueAmount > 0 || data.overdueBorrowed > 0);
  const overdue = data
    ? [
        data.overdueAmount ? `${formatPaise(data.overdueAmount)} owed to you` : '',
        data.overdueBorrowed ? `${formatPaise(data.overdueBorrowed)} you owe` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const refresh = useMutation({
    mutationFn: async () => {
      await synchronizeLedger();
      await Promise.all([summary.refetch(), attention.refetch()]);
    },
  });

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refresh.isPending}
            onRefresh={() => refresh.mutate()}
            colors={[colors.brandPrimary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.topBar}>
          <Wordmark />
          <SyncIndicator />
        </View>

        <View style={styles.overview}>
          <AppText variant="title" accessibilityRole="header">
            Loan balances
          </AppText>
          {data ? (
            <SummaryHero
              summary={data}
              onReceive={() => openLoans({ direction: 'LENT', status: 'outstanding' })}
              onPay={() => openLoans({ direction: 'BORROWED', status: 'outstanding' })}
            />
          ) : summary.isError ? (
            <InlineNotice
              tone="offline"
              message={errorCopy(summary.error)}
              actionLabel="Retry"
              onAction={() => refresh.mutate()}
            />
          ) : (
            <View accessibilityRole="progressbar" accessibilityLabel="Loading loan balances">
              <SkeletonBlock height={214} rounded={radius.xl} />
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <Button
            label="Add a loan"
            icon={Plus}
            style={styles.action}
            onPress={addSheet.openLoan}
          />
          <Button
            label="New tracker"
            icon={ClipboardList}
            variant="secondary"
            style={styles.action}
            onPress={() => router.push('/trackers/new')}
          />
        </View>

        {hasOverdue ? (
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={`Overdue, ${overdue}`}
            accessibilityHint="Shows overdue loans"
            onPress={() => openLoans({ status: 'overdue' })}
            style={[styles.notice, { backgroundColor: colors.dangerSurface }]}
          >
            <IconBadge icon={CircleAlert} tone="danger" />
            <View style={styles.fill}>
              <AppText variant="rowTitle" color="dangerText">
                {data.overdueLoans > 0
                  ? plural(data.overdueLoans, 'overdue loan')
                  : 'Overdue loans'}
              </AppText>
              <AppText variant="secondary" color="dangerText">
                {overdue}
              </AppText>
            </View>
            <ChevronRight size={18} color={colors.dangerText} strokeWidth={1.75} />
          </Tappable>
        ) : null}

        {data ? (
          <View style={styles.loans}>
            <SectionHeader
              title="Open loans"
              actionLabel={loans.length ? 'View all' : undefined}
              onAction={() => openLoans({ status: 'outstanding' })}
            />
            {attention.isPending ? (
              <SkeletonList rows={3} />
            ) : attention.isError && !attention.data ? (
              <InlineNotice
                tone="offline"
                message="Couldn’t load your loans."
                actionLabel="Retry"
                onAction={() => void attention.refetch()}
              />
            ) : loans.length ? (
              <Group inset={64}>
                {loans.map((loan) => (
                  <LoanRow key={loan.id} loan={loan} onPress={openLoan} remind />
                ))}
              </Group>
            ) : (
              <View style={[styles.notice, { backgroundColor: colors.surfaceRaised }]}>
                <IconBadge icon={CheckCheck} tone={hasLoans ? 'success' : 'neutral'} />
                <View style={styles.fill}>
                  <AppText variant="rowTitle">
                    {hasLoans ? 'All loans are repaid' : 'No loans yet'}
                  </AppText>
                  <AppText variant="secondary" color="textSecondary">
                    {hasLoans
                      ? 'You can find your history in Ledger.'
                      : 'Add money you lent or borrowed to see it here.'}
                  </AppText>
                  {hasLoans ? (
                    <Button
                      label="View loan history"
                      variant="ghost"
                      compact
                      onPress={() => openLoans()}
                    />
                  ) : null}
                </View>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: space.s5,
    paddingTop: space.s2,
    paddingBottom: space.s8,
    gap: space.s4,
  },
  topBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s2,
  },
  overview: { gap: space.s3, marginTop: space.s2 },
  loans: { marginTop: -space.s3, gap: space.s1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 },
  action: {
    flexGrow: 1,
    flexBasis: 130,
    minHeight: 48,
    paddingHorizontal: space.s3,
  },
  notice: {
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.s3,
    gap: space.s3,
    overflow: 'hidden',
  },
});
