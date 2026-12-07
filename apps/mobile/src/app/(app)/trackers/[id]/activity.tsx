import {
  paiseToRupeesInput,
  trackerActivitySchema,
  trackerPayments,
  type Tracker,
  type TrackerActivityInput,
} from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Header } from '@/components/Header';
import { InlineNotice } from '@/components/InlineNotice';
import { MoneyField } from '@/components/MoneyField';
import { Screen } from '@/components/Screen';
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
  const payment = trackerPayments(tracker).get(paymentId);
  const today = deviceToday();
  const [version] = useState(tracker.version);
  const [amount, setAmount] = useState(
    mode === 'correction' && payment ? paiseToRupeesInput(payment.amountPaise) : '',
  );
  const [date, setDate] = useState(mode === 'correction' && payment ? payment.paidOn : today);
  const [note, setNote] = useState(mode === 'correction' ? (payment?.note ?? '') : '');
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
      haptics.success();
      router.back();
    },
  });
  const submit = async () => {
    setErrors({});
    try {
      await save.mutateAsync();
    } catch (error) {
      setErrors({ form: errorCopy(error) });
    }
  };
  const available = !tracker.archivedAt && (mode === 'payment' || (payment && !payment.voided));
  return (
    <Screen
      scroll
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
      <Header back title={titles[mode]} />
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
    </Screen>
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
    <Screen>
      <Header back title={titles[action]} />
      {query.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <InlineNotice message={errorCopy(query.error)} />
      )}
    </Screen>
  );
}
