import { createHash } from 'node:crypto';

import {
  addTrackerActivity,
  ledgerChangesSchema,
  ledgerOperationSchema,
  reviseTracker,
  startTracker,
  trackerSchema,
  TrackerRuleError,
  type ParsedLedgerOperation,
} from '@miniledger/shared';
import { Router } from 'express';
import { z } from 'zod';

import { TX_OPTIONS, type AppContext } from '../../context';
import type { LedgerChange, Prisma, User } from '../../generated/prisma/client';
import { todayIn } from '../../lib/dates';
import { AppError, notFound } from '../../lib/errors';
import { authOf } from '../../middleware/require-auth';
import { createLoansService } from '../loans/loans.service';
import { createPeopleService } from '../people/people.service';
import { createRepaymentsService } from '../repayments/repayments.service';

function serialize({ entityId, revision, kind, data }: LedgerChange) {
  const fields =
    data && typeof data === 'object' && !Array.isArray(data)
      ? Object.fromEntries(
          Object.entries(data).map(([key, value]) => {
            const camel = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
            return [
              camel,
              key.endsWith('_at') && typeof value === 'string'
                ? new Date(value).toISOString()
                : value,
            ];
          }),
        )
      : null;
  if (fields) delete fields.nameKey;
  return { id: entityId, revision: String(revision), kind, data: fields };
}

function expectVersion(row: { version: number } | undefined, expected: number) {
  if (!row) throw notFound();
  if (row.version !== expected) {
    throw new AppError(
      'RECORD_CHANGED',
      'This record was changed on another device.',
      {},
      {
        currentVersion: row.version,
      },
    );
  }
}

async function apply(
  ctx: AppContext,
  tx: Prisma.TransactionClient,
  user: User,
  op: ParsedLedgerOperation,
) {
  const loans = createLoansService(ctx, tx);
  const people = createPeopleService(ctx, tx);
  const repayments = createRepaymentsService(ctx, tx);
  switch (op.kind) {
    case 'createPerson':
      await people.create(user.id, op.body);
      break;
    case 'updatePerson':
    case 'deletePerson': {
      const [person] = await tx.$queryRaw<{ version: number }[]>`
        SELECT version FROM people WHERE id = ${op.target}::uuid AND user_id = ${user.id}::uuid FOR UPDATE`;
      expectVersion(person, op.expected);
      if (op.kind === 'updatePerson') await people.update(user.id, op.target, op.body);
      else await people.remove(user.id, op.target);
      break;
    }
    case 'createLoan':
      if (op.newPerson) {
        if (op.newPerson.id !== op.body.personId)
          throw new AppError('VALIDATION_FAILED', 'Choose the new person for this loan.');
        await people.create(user.id, op.newPerson);
      }
      await loans.create(user, op.body);
      break;
    case 'updateLoan':
      await loans.update(user, op.target, op.body);
      break;
    case 'deleteLoan': {
      const [loan] = await tx.$queryRaw<{ version: number }[]>`
        SELECT version FROM loans WHERE id = ${op.target}::uuid AND user_id = ${user.id}::uuid FOR UPDATE`;
      expectVersion(loan, op.expected);
      await loans.remove(user, op.target);
      break;
    }
    case 'createRepayment':
      await repayments.create(user, op.target, op.body);
      break;
    case 'updateRepayment':
    case 'deleteRepayment': {
      // Match the existing service's lock order.
      await tx.$queryRaw`SELECT id FROM loans
        WHERE id = ${op.target}::uuid AND user_id = ${user.id}::uuid FOR UPDATE`;
      const [repayment] = await tx.$queryRaw<{ version: number }[]>`
        SELECT version FROM repayments WHERE id = ${op.repayment}::uuid
        AND loan_id = ${op.target}::uuid AND user_id = ${user.id}::uuid FOR UPDATE`;
      expectVersion(repayment, op.expected);
      if (op.kind === 'updateRepayment')
        await repayments.update(user, op.target, op.repayment, op.body);
      else await repayments.remove(user, op.target, op.repayment);
      break;
    }
    case 'createTracker': {
      const snapshot = startTracker(op.body, ctx.clock.now().toISOString());
      const inserted = await tx.paymentTracker.createMany({
        data: { id: snapshot.id, userId: user.id, snapshot },
        skipDuplicates: true,
      });
      if (!inserted.count) throw new AppError('ID_CONFLICT', 'Tracker ID already used.');
      break;
    }
    case 'updateTracker':
    case 'trackerActivity': {
      const [record] = await tx.$queryRaw<{ snapshot: unknown }[]>`
        SELECT snapshot FROM payment_trackers WHERE id = ${op.target}::uuid AND user_id = ${user.id}::uuid FOR UPDATE`;
      if (!record) throw notFound();
      const tracker = trackerSchema.parse(record.snapshot);
      expectVersion(tracker, op.expected);
      const now = ctx.clock.now();
      try {
        const snapshot =
          op.kind === 'updateTracker'
            ? reviseTracker(tracker, op.body, op.id, now.toISOString())
            : addTrackerActivity(
                tracker,
                op.body,
                op.id,
                now.toISOString(),
                todayIn(user.timezone, now),
              );
        await tx.paymentTracker.update({
          where: { id: tracker.id },
          data: { snapshot },
        });
      } catch (error) {
        if (error instanceof TrackerRuleError)
          throw new AppError('VALIDATION_FAILED', error.message);
        throw error;
      }
      break;
    }
  }
}

export function createSyncRoutes(ctx: AppContext) {
  const router = Router();
  const pageSize = 200;
  const revisionSchema = z
    .string()
    .regex(/^\d{1,19}$/)
    .default('0')
    .transform(BigInt)
    .refine((revision) => revision <= 9223372036854775807n);

  router.get('/changes', async (req, res) => {
    const { user } = authOf(req);
    const revision = revisionSchema.parse(req.query.after);
    const rows = await ctx.prisma.ledgerChange.findMany({
      where: { userId: user.id, revision: { gt: revision } },
      orderBy: { revision: 'asc' },
      take: pageSize + 1,
    });
    res.json(
      ledgerChangesSchema.parse({
        items: rows.slice(0, pageSize).map(serialize),
        more: rows.length > pageSize,
      }),
    );
  });

  router.post('/operations', async (req, res) => {
    const { user } = authOf(req);
    const op = ledgerOperationSchema.parse(req.body);
    const digest = createHash('sha256').update(JSON.stringify(op)).digest('hex');
    await ctx.prisma.$transaction(async (tx) => {
      const inserted = await tx.ledgerOperation.createMany({
        data: { userId: user.id, id: op.id, digest },
        skipDuplicates: true,
      });
      if (inserted.count === 0) {
        const previous = await tx.ledgerOperation.findUniqueOrThrow({
          where: { userId_id: { userId: user.id, id: op.id } },
        });
        if (previous.digest !== digest)
          throw new AppError('ID_CONFLICT', 'Operation ID already used.');
        return;
      }
      await apply(ctx, tx, user, op);
    }, TX_OPTIONS);
    res.status(204).end();
  });

  return router;
}
