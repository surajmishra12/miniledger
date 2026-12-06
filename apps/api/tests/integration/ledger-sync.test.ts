import { randomUUID } from 'node:crypto';

import { ledgerChangesSchema, trackerBalance } from '@miniledger/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createTestApp, resetDatabase, signIn } from '../helpers';

describe('ledger sync', () => {
  beforeEach(resetDatabase);

  it('commits a loan and its new person together and publishes changes only to their owner', async () => {
    const t = createTestApp();
    const owner = await signIn(t);
    const other = await signIn(t);
    const personId = randomUUID();
    const loanId = randomUUID();
    const write = (body: object) =>
      request(t.app).post('/v1/ledger-sync/operations').set(owner.auth).send(body);
    const pull = async (auth: typeof owner.auth, after = '0') =>
      ledgerChangesSchema.parse(
        (await request(t.app).get(`/v1/ledger-sync/changes?after=${after}`).set(auth).expect(200))
          .body,
      );
    const createLoan = {
      id: loanId,
      kind: 'createLoan',
      newPerson: { id: personId, name: 'Mina' },
      body: { id: loanId, personId, amount: '500', loanDate: '2026-10-23', dueDate: '2026-11-01' },
    };
    await write(createLoan).expect(422);
    expect((await pull(owner.auth)).items).toEqual([]);
    await write({ ...createLoan, body: { ...createLoan.body, loanDate: '2026-10-22' } }).expect(
      204,
    );
    const first = await pull(owner.auth);
    expect(first.items.map((item) => item.kind)).toEqual(['person', 'loan']);
    expect((await pull(other.auth)).items).toEqual([]);

    const repaymentId = randomUUID();
    const payment = {
      id: repaymentId,
      kind: 'createRepayment',
      target: loanId,
      body: { id: repaymentId, amount: '200' },
    };
    await Promise.all([write(payment).expect(204), write(payment).expect(204)]);
    const next = await pull(owner.auth, first.items.at(-1)?.revision);
    expect(next.items.find((item) => item.kind === 'repayment')?.data).toMatchObject({
      amountPaise: 20000,
      version: 1,
    });
    expect(next.items.find((item) => item.kind === 'loan')?.data).toMatchObject({ version: 2 });
    await write({ ...payment, body: { ...payment.body, amount: '100' } }).expect(409);
    await write({ id: randomUUID(), kind: 'deleteLoan', target: loanId, expected: 1 }).expect(409);
    await write({ id: randomUUID(), kind: 'deleteLoan', target: loanId, expected: 2 }).expect(204);
    const removed = await pull(owner.auth, next.items.at(-1)?.revision);
    expect(removed.items).toHaveLength(2);
    expect(removed.items.every((item) => item.data === null)).toBe(true);
  });

  it('replays tracker activity once and retains payment history through corrections and archive', async () => {
    const t = createTestApp();
    const owner = await signIn(t);
    const id = randomUUID();
    const write = (body: object) =>
      request(t.app).post('/v1/ledger-sync/operations').set(owner.auth).send(body);
    await write({
      id,
      kind: 'createTracker',
      body: {
        id,
        name: 'Website',
        direction: 'IN',
        total: '50000',
        personName: null,
        dueDate: null,
      },
    }).expect(204);
    const paymentId = randomUUID();
    const payment = {
      id: paymentId,
      target: id,
      kind: 'trackerActivity',
      expected: 1,
      body: {
        kind: 'payment',
        amount: '20000',
        paidOn: '2026-10-20',
        note: 'Deposit',
      },
    };
    await write(payment).expect(204);
    await write(payment).expect(204);
    await write({ ...payment, id: randomUUID() }).expect(409);
    await write({
      id: randomUUID(),
      target: id,
      kind: 'trackerActivity',
      expected: 2,
      body: {
        kind: 'refund',
        paymentId,
        amount: '2000',
        paidOn: '2026-10-21',
        note: 'Scope change',
      },
    }).expect(204);
    await write({
      id: randomUUID(),
      target: id,
      kind: 'trackerActivity',
      expected: 3,
      body: {
        kind: 'correction',
        paymentId,
        amount: '25000',
        paidOn: '2026-10-20',
      },
    }).expect(204);
    await write({
      id: randomUUID(),
      target: id,
      kind: 'updateTracker',
      expected: 4,
      body: {
        total: '45000',
        archived: true,
      },
    }).expect(204);
    const response = await request(t.app)
      .get('/v1/ledger-sync/changes')
      .set(owner.auth)
      .expect(200);
    const entry = ledgerChangesSchema
      .parse(response.body)
      .items.find((item) => item.kind === 'tracker');
    if (!entry?.data) throw new Error('Tracker missing');
    expect(entry.data.history.map((event) => event.kind)).toEqual([
      'payment',
      'refund',
      'correction',
      'total',
      'archive',
    ]);
    expect(entry.data.archivedAt).not.toBeNull();
    expect(trackerBalance(entry.data, '2026-10-22')).toMatchObject({
      net: 2300000,
      remaining: 2200000,
      surplus: 0,
    });
  });
});
