import { describe, expect, it } from 'vitest';

import {
  addTrackerActivity,
  createTrackerSchema,
  startTracker,
  trackerActivitySchema,
  trackerBalance,
  trackerPayments,
  type Tracker,
  type TrackerActivityInput,
} from '../src';

const at = '2026-12-07T06:30:00.000Z';
const today = '2026-12-07';
let sequence = 0;
const randomUUID = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
const make = () =>
  startTracker(
    createTrackerSchema.parse({
      id: randomUUID(),
      name: 'Shared costs',
      total: '500',
      direction: 'OUT',
      personName: null,
      dueDate: '2026-12-06',
    }),
    at,
  );
const activity = (tracker: Tracker, body: TrackerActivityInput, id = randomUUID()) =>
  addTrackerActivity(tracker, trackerActivitySchema.parse(body), id, at, today);

describe('payment trackers', () => {
  it('derives open, overdue, settled and overpaid balances from the payment history', () => {
    const tracker = make();
    expect(trackerBalance(tracker, '2026-12-06')).toMatchObject({
      status: 'Open',
      remaining: 50000,
    });
    expect(trackerBalance(tracker, today).status).toBe('Overdue');
    const paid = activity(tracker, { kind: 'payment', amount: '500', paidOn: today });
    expect(trackerBalance(paid, today)).toEqual({
      net: 50000,
      remaining: 0,
      surplus: 0,
      status: 'Settled',
    });
    const extra = activity(paid, {
      kind: 'payment',
      amount: '25',
      paidOn: today,
      note: '  Extra  ',
    });
    expect(trackerBalance(extra, today)).toMatchObject({ surplus: 2500, status: 'Overpaid' });
    expect(extra.history.at(-1)).toMatchObject({ note: 'Extra' });
  });

  it('applies refunds to the original payment and keeps prior values after correction', () => {
    const id = randomUUID();
    const paid = activity(
      make(),
      { kind: 'payment', amount: '100', paidOn: '2026-12-06', note: 'Initial' },
      id,
    );
    const refund = { kind: 'refund', amount: '60', paymentId: id, paidOn: today } as const;
    expect(() => activity(paid, { ...refund, paidOn: '2026-12-05' })).toThrow('on or after');
    const refunded = activity(paid, refund);
    expect(() => activity(refunded, { ...refund, amount: '41' })).toThrow('unrefunded balance');
    expect(() => activity(refunded, { kind: 'void', paymentId: id })).toThrow('cannot be voided');
    expect(() => activity(refunded, { ...refund, kind: 'correction', amount: '59' })).toThrow(
      'cover existing refunds',
    );
    const corrected = activity(refunded, {
      ...refund,
      kind: 'correction',
      amount: '80',
      note: 'Corrected',
    });
    expect(corrected.history[0]).toMatchObject({ amountPaise: 10000, note: 'Initial' });
    expect(trackerPayments(corrected).get(id)).toMatchObject({
      amountPaise: 8000,
      refundedPaise: 6000,
      note: 'Corrected',
    });
    expect(trackerBalance(corrected, today).net).toBe(2000);
  });
});
