/**
 * S07 Loan details and history (design.md S07, S13).
 */
import { formatPaise, type RepaymentDto } from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCheck, ChevronRight, EllipsisVertical, Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { BottomSheet, confirmInSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { ControlPressable } from '@/components/ControlPressable';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { InlineNotice } from '@/components/InlineNotice';
import { Screen } from '@/components/Screen';
import { SkeletonBlock } from '@/components/Skeleton';
import { useSnackbar } from '@/components/Snackbar';
import { useSession } from '@/features/auth/session';
import { deleteLoan, deleteRepayment, settleLoan, useLoan } from '@/features/ledger/api';
import { LoanFinancials } from '@/features/ledger/LoanFinancials';
import { RECEIPT_COPY } from '@/features/receipts/capture';
import { useSavedReceipt } from '@/features/receipts/hooks';
import { ReceiptAttach } from '@/features/receipts/ReceiptAttach';
import { ApiError } from '@/lib/api-client';
import { errorCopy } from '@/lib/error-copy';
import { formatDateLong } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { invalidateLedger, queryClient, queryKeys } from '@/lib/query-client';
import { loanReminder, shareReminder } from '@/lib/remind';
import { springLively } from '@/theme/motion';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

type Dialog =
  | { kind: 'menu' }
  | { kind: 'settle' }
  | { kind: 'delete' }
  | { kind: 'repaymentMenu'; repayment: RepaymentDto }
  | { kind: 'removeRepayment'; repayment: RepaymentDto }
  | null;

type TimelineEntry =
  | { kind: 'repayment'; repayment: RepaymentDto }
  | { kind: 'created'; date: string; amountPaise: number };

/** One step of the repayment timeline: dot and rail on the left, details on the right. */
function TimelineItem({
  entry,
  moneyIn,
  onMenu,
}: {
  entry: TimelineEntry;
  moneyIn: boolean;
  onMenu?: () => void;
}) {
  const { colors } = useTheme();
  const created = entry.kind === 'created';
  const amount = created ? entry.amountPaise : entry.repayment.amountPaise;
  const date = created ? entry.date : entry.repayment.paidOn;
  return (
    <View style={[styles.step, { backgroundColor: colors.surface }]}>
      <View style={styles.rail}>
        <View
          style={[
            styles.dot,
            created
              ? { borderColor: colors.outlineStrong, backgroundColor: colors.surface }
              : { borderColor: colors.successText, backgroundColor: colors.successSurface },
          ]}
        />
        {created ? null : <View style={[styles.line, { backgroundColor: colors.outline }]} />}
      </View>
      <View style={[styles.flex, styles.stepBody]}>
        <AppText
          variant="rowTitle"
          weight="700"
          tabular
          color={created ? 'textSecondary' : moneyIn ? 'lentText' : 'textPrimary'}
        >
          {created ? `Loan created · ${formatPaise(amount)}` : formatPaise(amount)}
        </AppText>
        <AppText variant="secondary" color="textSecondary">
          {created
            ? formatDateLong(date)
            : `${moneyIn ? 'Received' : 'Paid back'} · ${formatDateLong(date)}`}
        </AppText>
        {!created && entry.repayment.note ? (
          <AppText variant="secondary" color="textSecondary">
            {entry.repayment.note}
          </AppText>
        ) : null}
      </View>
      {onMenu ? (
        <IconButton
          icon={EllipsisVertical}
          label={`Options for repayment of ${formatPaise(amount)}`}
          onPress={onMenu}
          color="textSecondary"
        />
      ) : null}
    </View>
  );
}
/** Fully repaid. When it has just happened, the check springs in: a small ending worth feeling. */
function SettledBlock({ celebrate }: { celebrate: boolean }) {
  const { colors, reduceMotion } = useTheme();
  const pop = useSharedValue(celebrate && !reduceMotion ? 0 : 1);
  useEffect(() => {
    if (celebrate && !reduceMotion) pop.set(withDelay(120, withSpring(1, springLively)));
  }, [celebrate, reduceMotion, pop]);
  const checkStyle = useAnimatedStyle(() => ({
    opacity: pop.get(),
    transform: [{ scale: 0.4 + pop.get() * 0.6 }, { rotate: `${(1 - pop.get()) * -30}deg` }],
  }));
  return (
    <View
      accessible
      accessibilityRole="summary"
      style={[styles.settled, { backgroundColor: colors.successSurface }]}
    >
      <Animated.View style={[styles.settledCheck, { backgroundColor: colors.surface }, checkStyle]}>
        <CheckCheck size={20} color={colors.successText} strokeWidth={2.25} />
      </Animated.View>
      <View style={styles.flex}>
        <AppText variant="rowTitle" color="successText">
          All settled.
        </AppText>
        <AppText variant="secondary" color="successText">
          No balance remains on this loan.
        </AppText>
      </View>
    </View>
  );
}

export default function LoanDetailScreen() {
  const router = useRouter();
  const { id, receiptFailed } = useLocalSearchParams<{ id: string; receiptFailed?: string }>();
  const { colors } = useTheme();
  const { user } = useSession();
  const loan = useLoan(id);
  const receipt = useSavedReceipt(user?.id, id);
  const snackbar = useSnackbar();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState<string | null>(null);

  const moneyIn = loan.data?.direction === 'LENT';
  const renderRepayment = useCallback(
    ({ item }: { item: RepaymentDto }) => (
      <TimelineItem
        entry={{ kind: 'repayment', repayment: item }}
        moneyIn={moneyIn}
        onMenu={() => setDialog({ kind: 'repaymentMenu', repayment: item })}
      />
    ),
    [moneyIn],
  );

  // Celebrate only the transition from open to settled while this screen is showing.
  const outstandingNow = loan.data?.outstandingPaise;
  const [lastOutstanding, setLastOutstanding] = useState(outstandingNow);
  const [celebrate, setCelebrate] = useState(false);
  if (outstandingNow !== lastOutstanding) {
    setLastOutstanding(outstandingNow);
    setCelebrate(outstandingNow === 0 && (lastOutstanding ?? 0) > 0);
  }

  const missing = loan.error instanceof ApiError && loan.error.code === 'NOT_FOUND';

  const settle = useMutation({ mutationFn: () => settleLoan(id) });
  const remove = useMutation({ mutationFn: () => deleteLoan(id) });
  const removeRepayment = useMutation({
    mutationFn: (repaymentId: string) => deleteRepayment(id, repaymentId),
  });

  if (loan.isPending) {
    return (
      <Screen>
        <Header back />
        <SkeletonBlock height={40} width="60%" />
        <SkeletonBlock height={236} />
        <SkeletonBlock height={26} width="40%" />
        <SkeletonBlock height={72} />
      </Screen>
    );
  }
  if (loan.isError) {
    return (
      <Screen>
        <Header back />
        {missing ? (
          <EmptyState
            title="This item no longer exists."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        ) : (
          <InlineNotice
            tone="offline"
            message={errorCopy(loan.error)}
            actionLabel="Retry"
            onAction={() => void loan.refetch()}
          />
        )}
      </Screen>
    );
  }

  const data = loan.data;
  const lent = data.direction === 'LENT';
  const outstanding = data.outstandingPaise > 0;

  /** Runs a confirmed action; failures stay on screen as a persistent notice. */
  const run = async (action: () => Promise<unknown>, success: string) => {
    setError(null);
    try {
      await action();
      setDialog(null);
      haptics.success();
      await invalidateLedger(data.id, data.person.id);
      snackbar(success);
    } catch (e) {
      setDialog(null);
      setError(errorCopy(e));
      if (e instanceof ApiError && e.code === 'NOT_FOUND') void loan.refetch();
    }
  };

  const doDelete = async () => {
    setError(null);
    try {
      await remove.mutateAsync();
      setDialog(null);
      queryClient.removeQueries({ queryKey: queryKeys.loan(data.id) });
      await invalidateLedger(undefined, data.person.id);
      router.back();
      snackbar('Loan deleted');
    } catch (e) {
      setDialog(null);
      setError(errorCopy(e));
    }
  };

  return (
    <Screen
      contentStyle={styles.screen}
      footer={
        outstanding ? (
          <View style={styles.actions}>
            <Button
              label="Record repayment"
              style={styles.recordAction}
              onPress={() => router.push(`/loans/${data.id}/repayments/new`)}
            />
            <Button
              variant="tonal"
              style={styles.settleAction}
              label="Mark as repaid"
              onPress={() => setDialog({ kind: 'settle' })}
            />
          </View>
        ) : null
      }
    >
      <Header
        back
        right={
          <IconButton
            icon={EllipsisVertical}
            label="More options"
            onPress={() => setDialog({ kind: 'menu' })}
          />
        }
      />
      <FlatList
        data={data.repayments}
        keyExtractor={(repayment) => repayment.id}
        renderItem={renderRepayment}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loan.isRefetching}
            onRefresh={() => void loan.refetch()}
            colors={[colors.brandPrimary]}
            progressBackgroundColor={colors.surface}
          />
        }
        ListHeaderComponent={
          <View style={styles.detailHeader}>
            <ControlPressable
              accessibilityRole="link"
              accessibilityHint="Opens this person's loans"
              onPress={() => router.push(`/people/${data.person.id}`)}
              style={styles.person}
              feedbackColor={colors.surfaceMuted}
            >
              <AppText
                variant="title"
                accessibilityRole="header"
                numberOfLines={2}
                style={styles.flex}
              >
                {data.person.name}
              </AppText>
              <ChevronRight size={24} color={colors.textSecondary} strokeWidth={1.75} />
            </ControlPressable>

            <LoanFinancials
              loan={data}
              onRemind={
                lent && outstanding ? () => void shareReminder(loanReminder(data)) : undefined
              }
            />

            {outstanding ? null : <SettledBlock celebrate={celebrate} />}

            {receiptFailed === '1' && !receipt.uri ? (
              <InlineNotice tone="danger" message={RECEIPT_COPY.saveFailed} />
            ) : null}
            {error ? <InlineNotice tone="danger" message={error} /> : null}

            {data.note ? (
              <View style={styles.section}>
                <AppText variant="secondary" color="textSecondary">
                  Note
                </AppText>
                <AppText selectable>{data.note}</AppText>
              </View>
            ) : null}

            <AppText variant="section" accessibilityRole="header">
              Repayment history
            </AppText>
            {data.repayments.length === 0 ? (
              <AppText variant="secondary" color="textSecondary">
                No repayments recorded yet.
              </AppText>
            ) : null}
          </View>
        }
        ListFooterComponent={
          <>
            <TimelineItem
              entry={{ kind: 'created', date: data.loanDate, amountPaise: data.principalPaise }}
              moneyIn={lent}
            />
            <View style={styles.receipt}>
              <ReceiptAttach
                uri={receipt.uri}
                version={receipt.version}
                onPicked={(file) => {
                  receipt.attach(file);
                  snackbar('Receipt saved on this device');
                }}
                onRemove={() => {
                  receipt.remove();
                  snackbar('Receipt removed');
                }}
                onOpen={() => router.push(`/loans/${data.id}/receipt`)}
              />
            </View>
          </>
        }
      />

      <ActionSheet
        visible={dialog?.kind === 'menu' || dialog?.kind === 'delete'}
        title="Loan"
        dismissDisabled={remove.isPending}
        onClose={() => setDialog(null)}
        step={
          dialog?.kind === 'delete'
            ? confirmInSheet({
                title: 'Delete this loan?',
                message: 'This will remove its repayment history and update your totals.',
                label: 'Delete loan',
                destructive: true,
                loading: remove.isPending,
                onBack: () => setDialog({ kind: 'menu' }),
                onConfirm: () => void doDelete(),
              })
            : undefined
        }
        actions={[
          {
            label: 'Edit loan',
            icon: Pencil,
            onPress: () => router.push(`/loans/${data.id}/edit`),
          },
          {
            label: 'Delete loan',
            icon: Trash2,
            destructive: true,
            opensStep: true,
            onPress: () => setDialog({ kind: 'delete' }),
          },
        ]}
      />
      <ActionSheet
        visible={dialog?.kind === 'repaymentMenu' || dialog?.kind === 'removeRepayment'}
        title="Repayment"
        dismissDisabled={removeRepayment.isPending}
        onClose={() => setDialog(null)}
        step={
          dialog?.kind === 'removeRepayment'
            ? confirmInSheet({
                title: 'Remove this repayment?',
                message: 'The remaining balance will increase.',
                label: 'Remove',
                destructive: true,
                loading: removeRepayment.isPending,
                onBack: () => setDialog({ kind: 'repaymentMenu', repayment: dialog.repayment }),
                onConfirm: () =>
                  void run(
                    () => removeRepayment.mutateAsync(dialog.repayment.id),
                    'Repayment removed',
                  ),
              })
            : undefined
        }
        actions={
          dialog?.kind === 'repaymentMenu'
            ? [
                {
                  label: 'Edit',
                  icon: Pencil,
                  onPress: () => router.push(`/loans/${data.id}/repayments/${dialog.repayment.id}`),
                },
                {
                  label: 'Remove',
                  icon: Trash2,
                  destructive: true,
                  opensStep: true,
                  onPress: () =>
                    setDialog({ kind: 'removeRepayment', repayment: dialog.repayment }),
                },
              ]
            : []
        }
      />

      <BottomSheet
        visible={dialog?.kind === 'settle'}
        title="Mark as repaid"
        dismissDisabled={settle.isPending}
        onClose={() => setDialog(null)}
        footer={
          <Button
            label="Confirm full repayment"
            loading={settle.isPending}
            onPress={() => void run(() => settle.mutateAsync(), 'Marked as repaid')}
          />
        }
      >
        <AppText variant="cardAmount" color={lent ? 'lentText' : 'textPrimary'} tabular>
          {formatPaise(data.outstandingPaise)}
        </AppText>
        <AppText color="textSecondary">
          {lent
            ? `Record the remaining balance received from ${data.person.name} today.`
            : `Record the remaining balance paid back to ${data.person.name} today.`}
        </AppText>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s2,
    minHeight: 48,
    borderRadius: radius.md,
  },
  section: { gap: space.s3 },
  screen: { gap: 0, paddingBottom: 0 },
  list: { paddingBottom: space.s5 },
  detailHeader: { paddingBottom: space.s3, gap: space.s4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 },
  recordAction: { flexGrow: 2, flexBasis: 152, minHeight: 48, paddingHorizontal: space.s2 },
  settleAction: { flexGrow: 1, flexBasis: 126, minHeight: 48, paddingHorizontal: space.s2 },
  receipt: { marginTop: space.s5 },
  settledCheck: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    padding: space.s4,
    borderRadius: radius.lg,
  },
  step: {
    flexDirection: 'row',
    gap: space.s3,
    paddingLeft: space.s3,
    paddingTop: space.s2,
    paddingRight: space.s1,
    minHeight: 64,
  },
  rail: { width: 14, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, marginTop: 5 },
  line: { width: 2, flex: 1, marginTop: 4, marginBottom: -1, borderRadius: 1 },
  stepBody: { paddingBottom: space.s4, gap: 2 },
});
