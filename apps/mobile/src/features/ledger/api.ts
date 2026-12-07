import {
  nameKey,
  paiseToRupeesInput,
  type CreateLoanInput,
  type CreateRepaymentInput,
  type LoanDto,
  type LoanSort,
  type PatchLoanInput,
  type PatchPersonInput,
  type PatchRepaymentInput,
} from '@miniledger/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { ApiError } from '@/lib/api-client';
import { newId } from '@/lib/ids';
import { queryKeys } from '@/lib/query-client';

import { matchesName, repaymentsOf } from './local-model';
import { enqueueLedger, readLedger, synchronizeLedger } from './local-store';

export type LoanFilters = {
  direction?: 'LENT' | 'BORROWED';
  status?: 'outstanding' | 'overdue' | 'repaid';
  search?: string;
  personId?: string;
  sort: LoanSort;
};

function withSync<T, R extends { refetch: () => Promise<T> }>(result: R) {
  return {
    ...result,
    refetch: async () => {
      await synchronizeLedger();
      return result.refetch();
    },
  };
}

const absent = () => new ApiError(404, 'NOT_FOUND', 'This record is unavailable.');
const required = <T>(value: T | undefined): T => {
  if (!value) throw absent();
  return value;
};
const attention = (loan: LoanDto) => (loan.isOverdue ? 0 : loan.outstandingPaise > 0 ? 1 : 2);
const sortedLists = new WeakMap<Map<string, LoanDto>, Map<LoanSort, LoanDto[]>>();

function sortedLoans(loans: Map<string, LoanDto>, sort: LoanSort): LoanDto[] {
  let lists = sortedLists.get(loans);
  if (!lists) {
    lists = new Map();
    sortedLists.set(loans, lists);
  }
  const existing = lists.get(sort);
  if (existing) return existing;
  const rows = [...loans.values()].sort((a, b) => {
    if (sort === 'recent')
      return b.lastActivityAt.localeCompare(a.lastActivityAt) || b.id.localeCompare(a.id);
    const byAttention = sort === 'attention' ? attention(a) - attention(b) : 0;
    return byAttention || a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id);
  });
  lists.set(sort, rows);
  return rows;
}

export function useSummary() {
  return withSync(
    useQuery({ queryKey: queryKeys.summary, queryFn: async () => (await readLedger()).summary }),
  );
}

export function useLoanList(filters: LoanFilters, pageSize = 20) {
  return withSync(
    useInfiniteQuery({
      queryKey: queryKeys.loans({ ...filters, pageSize }),
      initialPageParam: 0,
      queryFn: async ({ pageParam }) => {
        const { loans, summary } = await readLedger();
        const matching = sortedLoans(loans, filters.sort).filter(
          (loan) =>
            (!filters.direction || loan.direction === filters.direction) &&
            (!filters.personId || loan.person.id === filters.personId) &&
            (!filters.status ||
              (filters.status === 'overdue'
                ? loan.isOverdue
                : filters.status === 'repaid'
                  ? loan.outstandingPaise === 0
                  : loan.outstandingPaise > 0)) &&
            matchesName(loan.person.name, filters.search),
        );
        return {
          items: matching.slice(pageParam, pageParam + pageSize),
          nextCursor: pageParam + pageSize < matching.length ? pageParam + pageSize : null,
          asOfDate: summary.asOfDate,
          timezone: summary.timezone,
        };
      },
      getNextPageParam: (last) => last.nextCursor,
    }),
  );
}

export function useLoan(id: string) {
  return withSync(
    useQuery({
      queryKey: queryKeys.loan(id),
      queryFn: async () => required((await readLedger()).loans.get(id)),
    }),
  );
}

export function usePeople(filters: { search?: string; archived?: boolean }, enabled = true) {
  return withSync(
    useQuery({
      queryKey: queryKeys.people(filters),
      enabled,
      queryFn: async () => {
        const { people } = await readLedger();
        return {
          items: [...people.values()]
            .filter(
              (person) =>
                person.archived === Boolean(filters.archived) &&
                matchesName(person.name, filters.search),
            )
            .sort(
              (a, b) => nameKey(a.name).localeCompare(nameKey(b.name)) || a.id.localeCompare(b.id),
            ),
        };
      },
    }),
  );
}

export function usePerson(id: string) {
  return withSync(
    useQuery({
      queryKey: queryKeys.person(id),
      queryFn: async () => required((await readLedger()).people.get(id)),
    }),
  );
}

export async function createLoan(body: CreateLoanInput) {
  await enqueueLedger((records, today) => {
    const { personName, createNewPerson, ...fields } = body;
    if (body.personId || !personName) {
      return [
        { id: body.id, kind: 'createLoan', body: { ...fields, loanDate: body.loanDate ?? today } },
      ];
    }
    const matches = createNewPerson
      ? []
      : Object.values(records.person).filter(
          (person) => person.archivedAt === null && nameKey(person.name) === nameKey(personName),
        );
    if (matches.length > 1) {
      throw new ApiError(
        409,
        'PERSON_AMBIGUOUS',
        'More than one person has this name.',
        {},
        { candidates: matches },
      );
    }
    const personId = matches[0]?.id ?? newId();
    return [
      {
        id: body.id,
        kind: 'createLoan',
        body: { ...fields, personId, loanDate: body.loanDate ?? today },
        ...(matches.length ? {} : { newPerson: { id: personId, name: personName } }),
      },
    ];
  });
  return required((await readLedger()).loans.get(body.id));
}

export async function updateLoan(id: string, body: PatchLoanInput) {
  await enqueueLedger(() => [{ id: newId(), target: id, kind: 'updateLoan', body }]);
  return required((await readLedger()).loans.get(id));
}

export const deleteLoan = (id: string) =>
  enqueueLedger((records) => [
    { id: newId(), target: id, kind: 'deleteLoan', expected: required(records.loan[id]).version },
  ]);

export function settleLoan(id: string) {
  return enqueueLedger((records, today) => {
    const loan = required(records.loan[id]);
    const repaid = repaymentsOf(records, id).reduce((sum, item) => sum + item.amountPaise, 0);
    const remaining = loan.principalPaise - repaid;
    return remaining > 0
      ? [
          {
            id: newId(),
            target: id,
            kind: 'createRepayment',
            body: { id: newId(), amount: paiseToRupeesInput(remaining), paidOn: today },
          },
        ]
      : [];
  });
}

export const createRepayment = (loanId: string, body: CreateRepaymentInput) =>
  enqueueLedger((_, today) => [
    {
      id: body.id,
      target: loanId,
      kind: 'createRepayment',
      body: { ...body, paidOn: body.paidOn ?? today },
    },
  ]);

function observedVersion(record: { version: number; updatedAt: string }, updatedAt?: string) {
  if (updatedAt !== undefined && record.updatedAt !== updatedAt) {
    throw new ApiError(409, 'RECORD_CHANGED', 'This record was changed.');
  }
  return record.version;
}

export const updateRepayment = (
  loanId: string,
  repayment: string,
  body: PatchRepaymentInput,
  updatedAt?: string,
) =>
  enqueueLedger((records) => [
    {
      id: newId(),
      target: loanId,
      repayment,
      kind: 'updateRepayment',
      expected: observedVersion(required(records.repayment[repayment]), updatedAt),
      body,
    },
  ]);

export const deleteRepayment = (loanId: string, repayment: string) =>
  enqueueLedger((records) => [
    {
      id: newId(),
      target: loanId,
      repayment,
      kind: 'deleteRepayment',
      expected: required(records.repayment[repayment]).version,
    },
  ]);

export async function createPerson(body: { id: string; name: string }) {
  await enqueueLedger(() => [{ id: body.id, kind: 'createPerson', body }]);
  return required((await readLedger()).people.get(body.id));
}

export async function updatePerson(id: string, body: PatchPersonInput, updatedAt?: string) {
  await enqueueLedger((records) => [
    {
      id: newId(),
      target: id,
      kind: 'updatePerson',
      expected: observedVersion(required(records.person[id]), updatedAt),
      body,
    },
  ]);
  return required((await readLedger()).people.get(id));
}

export const deletePerson = (id: string) =>
  enqueueLedger((records) => [
    {
      id: newId(),
      target: id,
      kind: 'deletePerson',
      expected: required(records.person[id]).version,
    },
  ]);
