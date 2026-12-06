import { z } from 'zod';

import {
  createTrackerSchema,
  patchTrackerSchema,
  trackerActivitySchema,
  trackerSchema,
} from './payment-tracker';
import { directionSchema, uuidSchema } from './schemas/fields';
import {
  createLoanSchema,
  createPersonSchema,
  createRepaymentSchema,
  patchLoanSchema,
  patchPersonSchema,
  patchRepaymentSchema,
} from './schemas/requests';
import { repaymentDtoSchema } from './schemas/responses';

const stamp = z.iso.datetime();
const version = z.number().int().positive();
const stamped = z.object({ id: uuidSchema, createdAt: stamp, updatedAt: stamp });
export const ledgerPersonSchema = stamped.extend({
  name: z.string(),
  archivedAt: stamp.nullable(),
  version,
});
export const ledgerLoanSchema = stamped.extend({
  personId: uuidSchema,
  direction: directionSchema,
  principalPaise: z.number().int().positive(),
  loanDate: z.iso.date(),
  dueDate: z.iso.date(),
  note: z.string().nullable(),
  version,
  lastActivityAt: stamp,
});

export type LedgerPerson = z.infer<typeof ledgerPersonSchema>;
export type LedgerLoan = z.infer<typeof ledgerLoanSchema>;

const base = z.object({ id: uuidSchema });
const operation = z.discriminatedUnion('kind', [
  base.extend({ kind: z.literal('createPerson'), body: createPersonSchema }),
  base.extend({
    kind: z.literal('updatePerson'),
    target: uuidSchema,
    expected: version,
    body: patchPersonSchema,
  }),
  base.extend({ kind: z.literal('deletePerson'), target: uuidSchema, expected: version }),
  base.extend({
    kind: z.literal('createLoan'),
    body: createLoanSchema,
    newPerson: createPersonSchema.optional(),
  }),
  base.extend({ kind: z.literal('updateLoan'), target: uuidSchema, body: patchLoanSchema }),
  base.extend({ kind: z.literal('deleteLoan'), target: uuidSchema, expected: version }),
  base.extend({
    kind: z.literal('createRepayment'),
    target: uuidSchema,
    body: createRepaymentSchema,
  }),
  base.extend({
    kind: z.literal('updateRepayment'),
    target: uuidSchema,
    repayment: uuidSchema,
    expected: version,
    body: patchRepaymentSchema,
  }),
  base.extend({
    kind: z.literal('deleteRepayment'),
    target: uuidSchema,
    repayment: uuidSchema,
    expected: version,
  }),
  base.extend({ kind: z.literal('createTracker'), body: createTrackerSchema }),
  base.extend({
    kind: z.literal('updateTracker'),
    target: uuidSchema,
    expected: version,
    body: patchTrackerSchema,
  }),
  base.extend({
    kind: z.literal('trackerActivity'),
    target: uuidSchema,
    expected: version,
    body: trackerActivitySchema,
  }),
]);

export const ledgerOperationSchema = operation;
export type LedgerOperation = z.input<typeof operation>;
export type ParsedLedgerOperation = z.output<typeof operation>;

const change = z.object({ id: uuidSchema, revision: z.string().regex(/^\d+$/) });
export const ledgerRepaymentSchema = repaymentDtoSchema.extend({ version });
export type LedgerRepayment = z.infer<typeof ledgerRepaymentSchema>;
export const ledgerChangeSchema = z.discriminatedUnion('kind', [
  change.extend({ kind: z.literal('person'), data: ledgerPersonSchema.nullable() }),
  change.extend({ kind: z.literal('loan'), data: ledgerLoanSchema.nullable() }),
  change.extend({ kind: z.literal('repayment'), data: ledgerRepaymentSchema.nullable() }),
  change.extend({ kind: z.literal('tracker'), data: trackerSchema.nullable() }),
]);
export const ledgerChangesSchema = z.object({
  items: z.array(ledgerChangeSchema),
  more: z.boolean(),
});
export type LedgerChange = z.infer<typeof ledgerChangeSchema>;
