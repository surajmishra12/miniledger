import {
  formatPaise,
  paiseToRupeesInput,
  trackerActivitySchema,
  trackerPayments,
  type Tracker,
  type TrackerActivityInput,
} from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FormSheet, useSheetDraft } from '@/components/FormSheet';
import { AppText } from '@/components/AppText';
import { InlineNotice } from '@/components/InlineNotice';
import { MoneyField } from '@/components/MoneyField';
import { SkeletonList } from '@/components/Skeleton';
import { TextField } from '@/components/TextField';
import { recordActivity, useTracker } from '@/features/trackers/api';
import { errorCopy } from '@/lib/error-copy';
import { haptics } from '@/lib/haptics';
import { deviceToday } from '@/lib/format';

const titles = {
  payment: 'Record payment',
  refund: 'Record refund',
  correction: 'Correct payment',
  void: 'Void payment',
} as const;
type Mode = keyof typeof titles;

function ActivityForm({
  tracker,
  mode,
  paymentId,
}: {
  tracker: Tracker;
  mode: Mode;
  paymentId: string;
}) {
  const router = useRouter();
  const payment = useMemo(
    () => (mode === 'payment' ? undefined : trackerPayments(tracker).get(paymentId)),
    [mode, paymentId, tracker],
  );
  const today = deviceToday();
  const [version] = useState(tracker.version);
  const [initial] = useState(() => ({
    amount: mode === 'correction' && payment ? paiseToRupeesInput(payment.amountPaise) : '',
    date: mode === 'correction' && payment ? payment.paidOn : today,
    note: mode === 'correction' ? (payment?.note ?? '') : '',
  }));
  const [amount, setAmount] = useState(initial.amount);
  const [date, setDate] = useState(initial.date);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: async () => {
      const body: TrackerActivityInput =
        mode === 'payment'
          ? { kind: mode, amount, paidOn: date, note }
          : mode === 'void'
            ? { kind: mode, paymentId, note }
            : { kind: mode, paymentId, amount, paidOn: date, note };
      const checked = trackerActivitySchema.safeParse(body);
      if (!checked.success) {
        const next: Record<string, string> = {};
        for (const issue of checked.error.issues) next[String(issue.path[0])] ??= issue.message;
        setErrors(next);
        haptics.error();
        return;
      }
      await recordActivity(tracker.id, version, body);
      return true;
    },
  });
  const { allowLeave, discardStep } = useSheetDraft(
    amount !== initial.amount || date !== initial.date || note !== initial.note,
    save.isPending,
  );
  const submit = async () => {
    setErrors({});
    try {
      if (!(await save.mutateAsync())) return;
      allowLeave();
      haptics.success();
      router.back();
    } catch (error) {
      setErrors({ form: errorCopy(error) });
    }
  };
  const available = !tracker.archivedAt && (mode === 'payment' || (payment && !payment.voided));
  const title =
    mode === 'payment'
      ? tracker.direction === 'IN'
        ? 'Record money received'
        : 'Record money paid'
      : titles[mode];
  return (
    <FormSheet
      title={title}
      dismissDisabled={save.isPending}
      step={discardStep}
      footer={
        available ? (
          <Button
            label={
              mode === 'void'
                ? 'Void payment'
                : mode === 'refund'
                  ? 'Save refund'
                  : mode === 'correction'
                    ? 'Save correction'
                    : 'Save payment'
            }
            loadingLabel="Saving…"
            loading={save.isPending}
            variant={mode === 'void' ? 'destructive' : 'primary'}
            onPress={() => void submit()}
          />
        ) : null
      }
    >
      <AppText variant="rowTitle">{tracker.name}</AppText>
      {available && mode === 'refund' && payment ? (
        <AppText variant="secondary" color="textSecondary">
          Available to refund {formatPaise(payment.amountPaise - payment.refundedPaise)}
        </AppText>
      ) : null}
      {errors.form ? <InlineNotice tone="danger" message={errors.form} /> : null}
      {!available ? (
        <InlineNotice message="This payment action is unavailable." />
      ) : mode === 'void' ? (
        <InlineNotice message="Voiding removes the payment from your balance and keeps it visible in history." />
      ) : (
        <>
          <MoneyField
            label={
              mode === 'refund'
                ? 'Refund amount'
                : tracker.direction === 'IN'
                  ? 'Amount received'
                  : 'Amount paid'
            }
            value={amount}
            onChangeText={setAmount}
            error={errors.amount}
          />
          <DateField
            label={mode === 'refund' ? 'Refund date' : 'Payment date'}
            value={date}
            onChange={setDate}
            maximumDate={today}
            error={errors.paidOn}
          />
        </>
      )}
      {available ? (
        <TextField
          label="Note (optional)"
          multiline
          value={note}
          onChangeText={setNote}
          error={errors.note}
        />
      ) : null}
    </FormSheet>
  );
}

export default function ActivityScreen() {
  const { id, mode, paymentId } = useLocalSearchParams<{
    id: string;
    mode?: string;
    paymentId?: string;
  }>();
  const query = useTracker(id);
  const action = mode === 'refund' || mode === 'correction' || mode === 'void' ? mode : 'payment';
  if (query.data)
    return <ActivityForm tracker={query.data} mode={action} paymentId={paymentId ?? ''} />;
  return (
    <FormSheet title={titles[action]}>
      {query.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <InlineNotice
          tone="danger"
          message={errorCopy(query.error)}
          actionLabel="Retry"
          onAction={() => void query.refetch()}
        />
      )}
    </FormSheet>
  );
}
