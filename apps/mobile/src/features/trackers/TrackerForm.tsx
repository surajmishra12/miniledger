import { createTrackerSchema, paiseToRupeesInput, type Tracker } from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FormSheet, useSheetDraft } from '@/components/FormSheet';
import { AppText } from '@/components/AppText';
import { InlineNotice } from '@/components/InlineNotice';
import { MoneyField } from '@/components/MoneyField';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { errorCopy } from '@/lib/error-copy';
import { haptics } from '@/lib/haptics';
import { newId } from '@/lib/ids';

import { createTracker, updateTracker } from './api';

export function TrackerForm({ tracker }: { tracker?: Tracker }) {
  const router = useRouter();
  const [initial] = useState(tracker);
  const [id] = useState(() => initial?.id ?? newId());
  const [version] = useState(initial?.version);
  const [name, setName] = useState(tracker?.name ?? '');
  const [amount, setAmount] = useState(tracker ? paiseToRupeesInput(tracker.totalPaise) : '');
  const [person, setPerson] = useState(tracker?.personName ?? '');
  const [due, setDue] = useState<string | null>(tracker?.dueDate ?? null);
  const [direction, setDirection] = useState<'IN' | 'OUT'>(tracker?.direction ?? 'IN');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: async () => {
      const fields = {
        name,
        total: amount,
        direction,
        personName: person.trim() || null,
        dueDate: due,
      };
      const checked = createTrackerSchema.safeParse({ id, ...fields });
      if (!checked.success) {
        const next: Record<string, string> = {};
        for (const issue of checked.error.issues) next[String(issue.path[0])] ??= issue.message;
        setErrors(next);
        haptics.error();
        return;
      }
      if (version !== undefined) {
        await updateTracker(id, version, fields);
      } else {
        await createTracker({ id, ...fields });
      }
      return true;
    },
  });
  const dirty =
    name !== (initial?.name ?? '') ||
    amount !== (initial ? paiseToRupeesInput(initial.totalPaise) : '') ||
    person !== (initial?.personName ?? '') ||
    due !== (initial?.dueDate ?? null) ||
    direction !== (initial?.direction ?? 'IN');
  const { allowLeave, discardStep } = useSheetDraft(dirty, save.isPending);
  const submit = async () => {
    setErrors({});
    try {
      if (!(await save.mutateAsync())) return;
      allowLeave();
      haptics.success();
      if (initial) router.back();
      else router.replace({ pathname: '/trackers/[id]', params: { id } });
    } catch (error) {
      setErrors({ form: errorCopy(error) });
    }
  };
  return (
    <FormSheet
      title={tracker ? 'Edit tracker' : 'New tracker'}
      dismissDisabled={save.isPending}
      step={discardStep}
      footer={
        <Button
          label={tracker ? 'Save changes' : 'Create tracker'}
          loadingLabel="Saving…"
          loading={save.isPending}
          onPress={() => void submit()}
        />
      }
    >
      {errors.form ? <InlineNotice tone="danger" message={errors.form} /> : null}
      <TextField
        label="Tracker name"
        placeholder="e.g. Website project"
        value={name}
        onChangeText={setName}
        error={errors.name}
      />
      <AppText variant="secondary" weight="600" color="textSecondary">
        Payment direction
      </AppText>
      <SegmentedControl
        label="Payment direction"
        value={direction}
        onChange={setDirection}
        disabled={tracker?.history.some((entry) => entry.kind === 'payment')}
        options={[
          { value: 'IN', label: 'Money in' },
          { value: 'OUT', label: 'Money out' },
        ]}
      />
      <MoneyField
        label="Agreed amount"
        value={amount}
        onChangeText={setAmount}
        error={errors.total}
      />
      <TextField
        label="Person or organization (optional)"
        value={person}
        onChangeText={setPerson}
        error={errors.personName}
      />
      <DateField label="Due date (optional)" value={due} onChange={setDue} error={errors.dueDate} />
      {due ? (
        <Button label="Clear due date" variant="secondary" compact onPress={() => setDue(null)} />
      ) : null}
    </FormSheet>
  );
}
