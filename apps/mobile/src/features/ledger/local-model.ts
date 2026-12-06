import {
  addDays,
  addTrackerActivity,
  daysBetween,
  nameKey,
  reviseTracker,
  startTracker,
  type LedgerLoan,
  type LedgerPerson,
  type LedgerRepayment,
  type LoanDetailDto,
  type ParsedLedgerOperation,
  type PersonDto,
  type SummaryDto,
  type Tracker,
} from '@miniledger/shared';

import { ApiError } from '@/lib/api-client';

export type Records = {
  person: Record<string, LedgerPerson>;
  loan: Record<string, LedgerLoan>;
  repayment: Record<string, LedgerRepayment>;
  tracker: Record<string, Tracker>;
};

export const emptyRecords = (): Records => ({ person: {}, loan: {}, repayment: {}, tracker: {} });
const missing = () => new ApiError(404, 'NOT_FOUND', 'This record is unavailable.');
const changed = () => new ApiError(409, 'RECORD_CHANGED', 'This record was changed.');

function requireRecord<T>(record: T | undefined): T {
  if (!record) throw missing();
  return record;
}

export function repaymentsOf(records: Records, loanId: string) {
  return Object.values(records.repayment)
    .filter((entry) => entry.loanId === loanId)
    .sort(
      (a, b) =>
        b.paidOn.localeCompare(a.paidOn) ||
        b.createdAt.localeCompare(a.createdAt) ||
        b.id.localeCompare(a.id),
    );
}

export function projectLoan(
  loan: LedgerLoan,
  person: LedgerPerson,
  entries: LedgerRepayment[],
  today: string,
): LoanDetailDto {
  const repaidPaise = entries.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const outstandingPaise = Math.max(0, loan.principalPaise - repaidPaise);
  const isOverdue = outstandingPaise > 0 && loan.dueDate < today;
  return {
    id: loan.id,
    direction: loan.direction,
    principalPaise: loan.principalPaise,
    loanDate: loan.loanDate,
    dueDate: loan.dueDate,
    note: loan.note,
    version: loan.version,
    lastActivityAt: loan.lastActivityAt,
    createdAt: loan.createdAt,
    updatedAt: loan.updatedAt,
    person: { id: person.id, name: person.name, archived: person.archivedAt !== null },
    repaidPaise,
    outstandingPaise,
    repaymentStatus: outstandingPaise === 0 ? 'REPAID' : repaidPaise ? 'PARTIAL' : 'UNPAID',
    isOverdue,
    daysOverdue: isOverdue ? daysBetween(loan.dueDate, today) : 0,
    asOfDate: today,
    repayments: entries,
  };
}

export function projectLedger(records: Records, today: string, timezone: string) {
  const people = new Map<string, PersonDto>();
  const loans = new Map<string, LoanDetailDto>();
  const entries = new Map<string, LedgerRepayment[]>();
  for (const entry of Object.values(records.repayment)) {
    const group = entries.get(entry.loanId);
    if (group) group.push(entry);
    else entries.set(entry.loanId, [entry]);
  }
  for (const person of Object.values(records.person)) {
    people.set(person.id, {
      ...person,
      archived: person.archivedAt !== null,
      owesYouPaise: 0,
      youOwePaise: 0,
      loanCount: 0,
    });
  }
  const summary: SummaryDto = {
    totalLent: 0,
    totalRepaid: 0,
    overdueAmount: 0,
    outstandingLent: 0,
    totalBorrowed: 0,
    totalReturned: 0,
    outstandingBorrowed: 0,
    overdueBorrowed: 0,
    peopleOwingYou: 0,
    peopleYouOwe: 0,
    lentLoans: 0,
    overdueLoans: 0,
    dueSoonLent: 0,
    dueSoonBorrowed: 0,
    dueSoonLoans: 0,
    currency: 'INR',
    unit: 'paise',
    asOfDate: today,
    timezone,
  };
  const dueSoon = addDays(today, 6);
  for (const raw of Object.values(records.loan)) {
    const person = people.get(raw.personId);
    const source = records.person[raw.personId];
    if (!person || !source) continue;
    const repayments =
      entries
        .get(raw.id)
        ?.sort(
          (a, b) =>
            b.paidOn.localeCompare(a.paidOn) ||
            b.createdAt.localeCompare(a.createdAt) ||
            b.id.localeCompare(a.id),
        ) ?? [];
    const loan = projectLoan(raw, source, repayments, today);
    loans.set(loan.id, loan);
    const { outstandingPaise: remaining, principalPaise, repaidPaise } = loan;
    person.loanCount += 1;
    const upcoming = remaining > 0 && !loan.isOverdue && loan.dueDate <= dueSoon;
    if (loan.direction === 'LENT') {
      person.owesYouPaise += remaining;
      summary.totalLent += principalPaise;
      summary.totalRepaid += repaidPaise;
      summary.outstandingLent += remaining;
      summary.lentLoans += 1;
      if (loan.isOverdue) {
        summary.overdueLoans += 1;
        summary.overdueAmount += remaining;
      }
      if (upcoming) summary.dueSoonLent += remaining;
    } else {
      person.youOwePaise += remaining;
      summary.totalBorrowed += principalPaise;
      summary.totalReturned += repaidPaise;
      summary.outstandingBorrowed += remaining;
      if (loan.isOverdue) summary.overdueBorrowed += remaining;
      if (upcoming) summary.dueSoonBorrowed += remaining;
    }
    if (upcoming) summary.dueSoonLoans += 1;
  }
  for (const person of people.values()) {
    if (person.owesYouPaise > 0) summary.peopleOwingYou += 1;
    if (person.youOwePaise > 0) summary.peopleYouOwe += 1;
  }
  return { people, loans, summary, trackers: records.tracker };
}

export function applyOperation(
  records: Records,
  op: ParsedLedgerOperation,
  now: string,
  today: string,
) {
  switch (op.kind) {
    case 'createTracker':
      records.tracker[op.body.id] ??= startTracker(op.body, now);
      return;
    case 'updateTracker':
    case 'trackerActivity': {
      const tracker = requireRecord(records.tracker[op.target]);
      if (tracker.version !== op.expected) throw changed();
      records.tracker[op.target] =
        op.kind === 'updateTracker'
          ? reviseTracker(tracker, op.body, op.id, now)
          : addTrackerActivity(tracker, op.body, op.id, now, today);
      return;
    }
    case 'createPerson':
      records.person[op.body.id] ??= {
        id: op.body.id,
        name: op.body.name,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      return;
    case 'updatePerson': {
      const person = requireRecord(records.person[op.target]);
      if (person.version !== op.expected) throw changed();
      records.person[op.target] = {
        ...person,
        name: op.body.name ?? person.name,
        updatedAt: now,
        version: person.version + 1,
        archivedAt:
          op.body.archived === undefined
            ? person.archivedAt
            : op.body.archived
              ? (person.archivedAt ?? now)
              : null,
      };
      return;
    }
    case 'deletePerson': {
      const person = requireRecord(records.person[op.target]);
      if (person.version !== op.expected) throw changed();
      if (Object.values(records.loan).some((loan) => loan.personId === person.id)) {
        throw new ApiError(409, 'PERSON_HAS_LOANS', 'This person has loans. Archive them instead.');
      }
      delete records.person[person.id];
      return;
    }
    case 'createLoan': {
      if (records.loan[op.body.id]) return;
      const person =
        op.newPerson && op.newPerson.id === op.body.personId
          ? (records.person[op.newPerson.id] ?? {
              ...op.newPerson,
              archivedAt: null,
              createdAt: now,
              updatedAt: now,
              version: 1,
            })
          : requireRecord(records.person[op.body.personId ?? '']);
      if (person.archivedAt)
        throw new ApiError(409, 'PERSON_ARCHIVED', 'Unarchive this person first.');
      records.person[person.id] = person;
      records.loan[op.body.id] = {
        id: op.body.id,
        personId: person.id,
        direction: op.body.direction,
        principalPaise: op.body.amount,
        loanDate: op.body.loanDate ?? today,
        dueDate: op.body.dueDate,
        note: op.body.note ?? null,
        version: 1,
        lastActivityAt: now,
        createdAt: now,
        updatedAt: now,
      };
      return;
    }
    case 'updateLoan': {
      const loan = requireRecord(records.loan[op.target]);
      if (loan.version !== op.body.version) throw changed();
      const repaid = repaymentsOf(records, loan.id).reduce((sum, row) => sum + row.amountPaise, 0);
      const principal = op.body.amount ?? loan.principalPaise;
      if (principal < repaid)
        throw new ApiError(
          409,
          'PRINCIPAL_BELOW_REPAID',
          'The amount is below what has been repaid.',
        );
      const direction = op.body.direction ?? loan.direction;
      if (direction !== loan.direction && repaid > 0)
        throw new ApiError(409, 'DIRECTION_LOCKED', 'Direction cannot change after repayment.');
      const personId = op.body.personId ?? loan.personId;
      const person = requireRecord(records.person[personId]);
      if (personId !== loan.personId && person.archivedAt)
        throw new ApiError(409, 'PERSON_ARCHIVED', 'Unarchive this person first.');
      records.loan[loan.id] = {
        ...loan,
        principalPaise: principal,
        direction,
        personId,
        updatedAt: now,
        lastActivityAt: now,
        version: loan.version + 1,
        loanDate: op.body.loanDate ?? loan.loanDate,
        dueDate: op.body.dueDate ?? loan.dueDate,
        note: op.body.note === undefined ? loan.note : op.body.note,
      };
      return;
    }
    case 'deleteLoan': {
      const loan = requireRecord(records.loan[op.target]);
      if (loan.version !== op.expected) throw changed();
      for (const entry of repaymentsOf(records, loan.id)) delete records.repayment[entry.id];
      delete records.loan[loan.id];
      return;
    }
    case 'createRepayment':
    case 'updateRepayment':
    case 'deleteRepayment': {
      const loan = requireRecord(records.loan[op.target]);
      if (op.kind === 'createRepayment' && records.repayment[op.body.id]) return;
      const previous =
        op.kind === 'createRepayment' ? undefined : requireRecord(records.repayment[op.repayment]);
      if (
        previous &&
        (op.kind === 'createRepayment' ||
          previous.version !== op.expected ||
          previous.loanId !== loan.id)
      )
        throw changed();
      if (op.kind === 'deleteRepayment') {
        delete records.repayment[op.repayment];
      } else {
        const other = repaymentsOf(records, loan.id).reduce(
          (sum, row) => sum + (row.id === previous?.id ? 0 : row.amountPaise),
          0,
        );
        const amount = op.body.amount ?? previous!.amountPaise;
        if (amount > loan.principalPaise - other)
          throw new ApiError(
            409,
            'AMOUNT_EXCEEDS_OUTSTANDING',
            'The repayment exceeds the available balance.',
          );
        const id = op.kind === 'createRepayment' ? op.body.id : op.repayment;
        records.repayment[id] = {
          id,
          loanId: loan.id,
          amountPaise: amount,
          paidOn: op.body.paidOn ?? previous?.paidOn ?? today,
          note: op.body.note === undefined ? (previous?.note ?? null) : op.body.note,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
          version: (previous?.version ?? 0) + 1,
        };
      }
      records.loan[loan.id] = {
        ...loan,
        version: loan.version + 1,
        lastActivityAt: now,
        updatedAt: now,
      };
    }
  }
}

export function matchesName(name: string, search?: string) {
  return !search || nameKey(name).includes(nameKey(search));
}
