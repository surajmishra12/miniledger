import NetInfo from '@react-native-community/netinfo';
import {
  ledgerChangesSchema,
  ledgerOperationSchema,
  userDtoSchema,
  type LedgerChange,
  type LedgerOperation,
  type UserDto,
} from '@miniledger/shared';
import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { deleteLoanReceipts } from '@/features/receipts/storage';
import { api, ApiError, NetworkError } from '@/lib/api-client';
import { deviceToday } from '@/lib/format';
import { invalidateLedger, queryClient } from '@/lib/query-client';

import { applyOperation, emptyRecords, projectLedger, type Records } from './local-model';

type Pending = { operation: LedgerOperation; at: string; today: string };
type Ledger = {
  user: UserDto;
  revision: string;
  ready: boolean;
  records: Records;
  pending: Pending[];
};
type Blocked = { id: string; draft: string };
type Status = {
  busy: boolean;
  pending: number;
  offline: boolean;
  problem: string | null;
  blocked: Blocked | null;
};
const initialStatus: Status = {
  busy: false,
  pending: 0,
  offline: false,
  problem: null,
  blocked: null,
};
let status = initialStatus;
let active: Ledger | null = null;
let generation = 0;
let writes: Promise<unknown> = Promise.resolve();
let database: ReturnType<typeof openDatabaseAsync> | null = null;
let syncing: Promise<void> | null = null;
let syncAgain = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function updateStatus(next: Partial<Status>) {
  status = { ...status, ...next };
  for (const listener of listeners) listener();
}

export function useSyncStatus() {
  return useSyncExternalStore(subscribe, () => status);
}

function db() {
  database ??= (async () => {
    const keyName = 'miniledger.ledger-key.v1';
    let key = await SecureStore.getItemAsync(keyName);
    if (!key) {
      key = (randomUUID() + randomUUID()).replace(/-/g, '');
      await SecureStore.setItemAsync(keyName, key);
    }
    if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error('Invalid device ledger key.');
    const connection = await openDatabaseAsync('ledger.db');
    try {
      await connection.execAsync(`PRAGMA key = "x'${key}'"`);
      const cipher = await connection.getFirstAsync<{ cipher_version: string }>(
        'PRAGMA cipher_version',
      );
      if (!cipher?.cipher_version)
        throw new Error('MiniLedger requires a SQLCipher-enabled native build.');
      await connection.execAsync(`PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS account_ledger (id TEXT PRIMARY KEY, snapshot TEXT NOT NULL)`);
      return connection;
    } catch (error) {
      await connection.closeAsync();
      throw error;
    }
  })().catch((error: unknown) => {
    database = null;
    throw error;
  });
  return database;
}

function write<T>(work: () => Promise<T>): Promise<T> {
  const task = writes.then(work);
  writes = task.catch(() => undefined);
  return task;
}

async function persist(state: Ledger) {
  await (
    await db()
  ).runAsync(
    'INSERT INTO account_ledger (id, snapshot) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot',
    state.user.id,
    JSON.stringify(state),
  );
}

export async function openLedger(userId: string, user?: UserDto) {
  return write(async () => {
    const row = await (
      await db()
    ).getFirstAsync<{ snapshot: string }>(
      'SELECT snapshot FROM account_ledger WHERE id = ?',
      userId,
    );
    const saved = row ? (JSON.parse(row.snapshot) as Ledger) : null;
    const profile = user ?? saved?.user;
    if (!profile || profile.id !== userId) return null;
    const ledger: Ledger = {
      revision: saved?.revision ?? '0',
      ready: saved?.ready ?? false,
      records: { ...emptyRecords(), ...saved?.records },
      pending: saved?.pending ?? [],
      user: userDtoSchema.parse(profile),
    };
    if (user) await persist(ledger);
    active = ledger;
    updateStatus({ ...initialStatus, pending: ledger.pending.length });
    return ledger.ready || user ? ledger.user : null;
  });
}

export function closeLedger() {
  generation += 1;
  active = null;
  projected = undefined;
  syncing = null;
  syncAgain = false;
  updateStatus(initialStatus);
}

export function saveLedgerProfile(user: UserDto) {
  return write(async () => {
    const ledger = active;
    if (ledger?.user.id !== user.id) return;
    const next = { ...ledger, user };
    await persist(next);
    if (active === ledger) active = next;
  });
}

export async function eraseLedger(userId: string) {
  if (active?.user.id === userId) closeLedger();
  await write(async () => {
    await (await db()).runAsync('DELETE FROM account_ledger WHERE id = ?', userId);
  });
}

function editRecords(records: Records, changes: LedgerChange[]) {
  for (const { kind, id, data } of changes) {
    if (!data) delete records[kind][id];
    else if (kind === 'person') records.person[id] = data;
    else if (kind === 'loan') records.loan[id] = data;
    else if (kind === 'repayment') records.repayment[id] = data;
    else records.tracker[id] = data;
  }
}

function copyRecords(source: Records): Records {
  return {
    person: { ...source.person },
    loan: { ...source.loan },
    repayment: { ...source.repayment },
    tracker: { ...source.tracker },
  };
}

function viewRecords(ledger: Ledger) {
  const records = copyRecords(ledger.records);
  for (const { at, today, operation } of ledger.pending) {
    try {
      applyOperation(records, ledgerOperationSchema.parse(operation), at, today);
    } catch {
      // Keep the queued edit for review when a server change prevents projecting it.
    }
  }
  return records;
}

let projected: { ledger: Ledger; day: string; value: ReturnType<typeof projectLedger> } | undefined;
export async function readLedger() {
  const ledger = active;
  if (!ledger) throw new NetworkError('offline');
  if (!ledger.ready) await synchronizeLedger();
  if (active?.user.id !== ledger.user.id) throw new NetworkError('offline');
  if (!active.ready) throw new NetworkError('offline');
  const day = deviceToday();
  if (projected?.ledger !== active || projected.day !== day) {
    projected = {
      ledger: active,
      day,
      value: projectLedger(viewRecords(active), day, active.user.timezone),
    };
  }
  return projected.value;
}

export async function enqueueLedger(build: (records: Records, today: string) => LedgerOperation[]) {
  await write(async () => {
    const ledger = active;
    if (!ledger?.ready) throw new NetworkError('offline');
    const records = viewRecords(ledger);
    const today = deviceToday();
    const at = new Date().toISOString();
    const existing = new Set(ledger.pending.map((entry) => entry.operation.id));
    const pending = build(records, today)
      .filter((operation) => !existing.has(operation.id))
      .map((operation) => ({ operation, today, at }));
    if (!pending.length) return;
    for (const entry of pending) {
      applyOperation(records, ledgerOperationSchema.parse(entry.operation), at, today);
    }
    const next = { ...ledger, pending: [...ledger.pending, ...pending] };
    await persist(next);
    if (active === ledger) {
      active = next;
      updateStatus({ pending: next.pending.length });
      if (
        pending.every(
          ({ operation }) =>
            operation.kind === 'createTracker' ||
            operation.kind === 'updateTracker' ||
            operation.kind === 'trackerActivity',
        )
      ) {
        void queryClient.invalidateQueries({ queryKey: ['trackers'] });
      } else {
        void invalidateLedger();
      }
    }
  });
  if (syncing) syncAgain = true;
  else void synchronizeLedger();
}

async function sync(owner: string, session: number) {
  const isCurrent = () => generation === session && active?.user.id === owner;
  if ((await NetInfo.fetch()).isConnected === false) {
    if (isCurrent()) updateStatus({ offline: true });
    return;
  }
  const options = { expectedUserId: owner };
  const acknowledged = new Set<string>();
  let problem: string | null = null;
  let blocked: Blocked | null = null;
  let sendError: unknown;
  while (isCurrent() && active) {
    const sending = active;
    const item = sending.pending.find((entry) => !acknowledged.has(entry.operation.id));
    if (!item) break;
    try {
      await api('/ledger-sync/operations', null, {
        ...options,
        method: 'POST',
        body: item.operation,
      });
      acknowledged.add(item.operation.id);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        ![401, 403, 429].includes(error.status)
      ) {
        problem = error.message;
        blocked = {
          id: item.operation.id,
          draft: describeOperation(sending.records, item.operation),
        };
      } else sendError = error;
      break;
    }
  }
  const changes: LedgerChange[] = [];
  let revision = active?.user.id === owner ? active.revision : '0';
  while (isCurrent()) {
    const page = await api(`/ledger-sync/changes?after=${revision}`, ledgerChangesSchema, options);
    changes.push(...page.items);
    revision = page.items.at(-1)?.revision ?? revision;
    if (!page.more) break;
  }
  await write(async () => {
    const ledger = active;
    if (!isCurrent() || ledger?.user.id !== owner) return;
    const pending = ledger.pending.filter((entry) => !acknowledged.has(entry.operation.id));
    if (changes.length || acknowledged.size || !ledger.ready) {
      const records = copyRecords(ledger.records);
      editRecords(records, changes);
      const next = { ...ledger, revision, records, pending, ready: true };
      await persist(next);
      if (active !== ledger) return;
      active = next;
      for (const change of changes) {
        if (change.kind === 'loan' && !change.data) deleteLoanReceipts(owner, change.id);
      }
      void invalidateLedger();
    }
    updateStatus({ pending: pending.length, problem, blocked, offline: false });
  });
  if (sendError) throw sendError;
}

export function synchronizeLedger(): Promise<void> {
  if (syncing) return syncing;
  const owner = active?.user.id;
  if (!owner) return Promise.resolve();
  const session = generation;
  const task = sync(owner, session)
    .catch((error: unknown) => {
      if (generation !== session || active?.user.id !== owner) return;
      updateStatus(
        error instanceof NetworkError
          ? { offline: true }
          : { offline: false, problem: 'Could not sync. Try again.', blocked: null },
      );
    })
    .finally(() => {
      if (syncing !== task) return;
      syncing = null;
      updateStatus({ busy: false });
      if (syncAgain) {
        syncAgain = false;
        void synchronizeLedger();
      }
    });
  syncing = task;
  updateStatus({ busy: true });
  return task;
}

export async function discardBlockedChange(id: string) {
  await write(async () => {
    const ledger = active;
    if (!ledger || status.blocked?.id !== id || status.busy) return;
    const next = { ...ledger, pending: ledger.pending.filter((item) => item.operation.id !== id) };
    await persist(next);
    if (active !== ledger) return;
    active = next;
    updateStatus({ pending: next.pending.length, problem: null, blocked: null });
    void invalidateLedger();
  });
  void synchronizeLedger();
}

function describeOperation(records: Records, operation: LedgerOperation) {
  const body = 'body' in operation ? operation.body : {};
  const fields = Object.entries(body).flatMap(([key, value]) => {
    if (key === 'kind' || typeof value !== 'string' || key.endsWith('Id') || key === 'id')
      return [];
    const label = (
      {
        name: 'Name',
        amount: 'Amount',
        total: 'Agreed amount',
        paidOn: 'Payment date',
        loanDate: 'Loan date',
        dueDate: 'Due date',
        note: 'Note',
        personName: 'Person',
        direction: 'Direction',
      } as Record<string, string>
    )[key];
    return label ? [`${label} — ${key === 'amount' || key === 'total' ? '₹' : ''}${value}`] : [];
  });
  const target = 'target' in operation ? operation.target : '';
  const loan = records.loan[target];
  const subject =
    records.tracker[target]?.name ??
    records.person[target]?.name ??
    (loan ? records.person[loan.personId]?.name : undefined);
  const action =
    operation.kind === 'trackerActivity'
      ? operation.body.kind
      : operation.kind.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return [subject ? `${subject} · ${action}` : action, ...fields].join('\n');
}

export function startLedgerSync() {
  const removeNetwork = NetInfo.addEventListener((network) => {
    updateStatus({ offline: network.isConnected === false });
    if (network.isConnected && AppState.currentState === 'active') void synchronizeLedger();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void synchronizeLedger();
      void invalidateLedger();
    }
  });
  const poll = setInterval(() => {
    if (AppState.currentState === 'active') void synchronizeLedger();
  }, 30_000);
  void synchronizeLedger();
  return () => {
    removeNetwork();
    appState.remove();
    clearInterval(poll);
  };
}
