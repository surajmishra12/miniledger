import { z } from 'zod';

import {
  amountSchema,
  dateSchema,
  noteSchema,
  personNameSchema,
  uuidSchema,
} from './schemas/fields';

const direction = z.enum(['IN', 'OUT']);
const metadata = z.object({
  name: personNameSchema,
  direction,
  total: amountSchema,
  personName: personNameSchema.nullable(),
  dueDate: dateSchema.nullable(),
});
export const createTrackerSchema = metadata.strict().extend({ id: uuidSchema });
export const patchTrackerSchema = metadata
  .partial()
  .strict()
  .extend({ archived: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, 'Provide an update');

const paymentFields = {
  amount: amountSchema,
  paidOn: dateSchema,
  note: noteSchema.optional(),
};
export const trackerActivitySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('payment'), ...paymentFields }),
  z.strictObject({ kind: z.literal('refund'), paymentId: uuidSchema, ...paymentFields }),
  z.strictObject({ kind: z.literal('correction'), paymentId: uuidSchema, ...paymentFields }),
  z.strictObject({ kind: z.literal('void'), paymentId: uuidSchema, note: noteSchema.optional() }),
]);

const eventBase = z.object({ id: uuidSchema, at: z.iso.datetime() });
const moneyEvent = eventBase.extend({
  amountPaise: z.number().int().positive(),
  paidOn: z.iso.date(),
  note: z.string().nullable(),
});
const trackerEventSchema = z.discriminatedUnion('kind', [
  moneyEvent.extend({ kind: z.literal('payment') }),
  moneyEvent.extend({ kind: z.literal('refund'), paymentId: uuidSchema }),
  moneyEvent.extend({ kind: z.literal('correction'), paymentId: uuidSchema }),
  eventBase.extend({ kind: z.literal('void'), paymentId: uuidSchema, note: z.string().nullable() }),
  eventBase.extend({
    kind: z.literal('total'),
    previous: z.number().int().positive(),
    amountPaise: z.number().int().positive(),
  }),
  eventBase.extend({ kind: z.literal('archive'), archived: z.boolean() }),
]);

export const trackerSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  direction,
  totalPaise: z.number().int().positive(),
  personName: z.string().nullable(),
  dueDate: z.iso.date().nullable(),
  archivedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  version: z.number().int().positive(),
  history: z.array(trackerEventSchema),
});

export type Tracker = z.infer<typeof trackerSchema>;
export type TrackerEvent = z.infer<typeof trackerEventSchema>;
export type TrackerInput = z.input<typeof createTrackerSchema>;
export type PatchTrackerInput = z.input<typeof patchTrackerSchema>;
export type TrackerActivityInput = z.input<typeof trackerActivitySchema>;

type Payment = {
  amountPaise: number;
  paidOn: string;
  note: string | null;
  refundedPaise: number;
  firstRefund: string | null;
  voided: boolean;
};

export function trackerPayments(tracker: Tracker): Map<string, Payment> {
  const payments = new Map<string, Payment>();
  for (const entry of tracker.history) {
    if (entry.kind === 'payment') {
      payments.set(entry.id, { ...entry, refundedPaise: 0, firstRefund: null, voided: false });
    } else if (entry.kind === 'refund' || entry.kind === 'correction' || entry.kind === 'void') {
      const payment = payments.get(entry.paymentId);
      if (!payment) continue;
      if (entry.kind === 'refund') {
        payment.refundedPaise += entry.amountPaise;
        if (!payment.firstRefund || entry.paidOn < payment.firstRefund)
          payment.firstRefund = entry.paidOn;
      } else if (entry.kind === 'correction') {
        payment.amountPaise = entry.amountPaise;
        payment.paidOn = entry.paidOn;
        payment.note = entry.note;
      } else payment.voided = true;
    }
  }
  return payments;
}

export function trackerBalance(tracker: Tracker, today: string) {
  let net = 0;
  for (const payment of trackerPayments(tracker).values()) {
    if (!payment.voided) net += payment.amountPaise - payment.refundedPaise;
  }
  const remaining = Math.max(0, tracker.totalPaise - net);
  const surplus = Math.max(0, net - tracker.totalPaise);
  const overdue = remaining > 0 && tracker.dueDate !== null && tracker.dueDate < today;
  return {
    net,
    remaining,
    surplus,
    status: surplus ? 'Overpaid' : remaining ? (overdue ? 'Overdue' : 'Open') : 'Settled',
  };
}

export class TrackerRuleError extends Error {}

export function startTracker(input: z.output<typeof createTrackerSchema>, at: string): Tracker {
  const { total, ...fields } = input;
  return {
    ...fields,
    totalPaise: total,
    history: [],
    archivedAt: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
  };
}

export function reviseTracker(
  current: Tracker,
  input: z.output<typeof patchTrackerSchema>,
  id: string,
  at: string,
): Tracker {
  if (
    input.direction !== undefined &&
    input.direction !== current.direction &&
    current.history.some((entry) => entry.kind === 'payment')
  ) {
    throw new TrackerRuleError('Direction cannot change after a payment has been recorded.');
  }
  const { total, archived, ...fields } = input;
  const history = [...current.history];
  const archivedAt =
    archived === undefined ? current.archivedAt : archived ? (current.archivedAt ?? at) : null;
  if (total !== undefined && total !== current.totalPaise) {
    history.push({ kind: 'total', id, at, previous: current.totalPaise, amountPaise: total });
  }
  if (Boolean(archivedAt) !== Boolean(current.archivedAt)) {
    // A change can update the total and archive state in the same operation.
    history.push({ kind: 'archive', id, at, archived: Boolean(archivedAt) });
  }
  return {
    ...current,
    ...fields,
    history,
    archivedAt,
    totalPaise: total ?? current.totalPaise,
    version: current.version + 1,
    updatedAt: at,
  };
}

export function addTrackerActivity(
  current: Tracker,
  input: z.output<typeof trackerActivitySchema>,
  id: string,
  at: string,
  today: string,
): Tracker {
  if (current.archivedAt) throw new TrackerRuleError('Restore the tracker to record activity.');
  if (input.kind !== 'void' && input.paidOn > today)
    throw new TrackerRuleError('Choose a payment date on or before today.');
  const note = input.note ?? null;
  let event: TrackerEvent;
  if (input.kind === 'payment') {
    event = { id, at, kind: input.kind, amountPaise: input.amount, paidOn: input.paidOn, note };
  } else {
    const payment = trackerPayments(current).get(input.paymentId);
    if (!payment || payment.voided)
      throw new TrackerRuleError('This payment is no longer available.');
    if (input.kind === 'void') {
      if (payment.refundedPaise)
        throw new TrackerRuleError('Payments with refunds cannot be voided.');
      event = { id, at, kind: input.kind, paymentId: input.paymentId, note };
    } else {
      if (
        input.kind === 'refund' &&
        (input.amount > payment.amountPaise - payment.refundedPaise ||
          input.paidOn < payment.paidOn)
      ) {
        throw new TrackerRuleError(
          'A refund must fit the unrefunded balance and be dated on or after the payment.',
        );
      }
      if (
        input.kind === 'correction' &&
        (input.amount < payment.refundedPaise ||
          (payment.firstRefund && input.paidOn > payment.firstRefund))
      ) {
        throw new TrackerRuleError(
          'The corrected payment must cover existing refunds and precede their dates.',
        );
      }
      event = {
        id,
        at,
        kind: input.kind,
        paymentId: input.paymentId,
        amountPaise: input.amount,
        paidOn: input.paidOn,
        note,
      };
    }
  }
  return {
    ...current,
    history: [...current.history, event],
    version: current.version + 1,
    updatedAt: at,
  };
}
