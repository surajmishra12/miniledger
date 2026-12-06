import NetInfo from '@react-native-community/netinfo';
import type { UserDto } from '@miniledger/shared';
import { openDatabaseAsync } from 'expo-sqlite';

import { api } from '@/lib/api-client';

import {
  closeLedger,
  enqueueLedger,
  openLedger,
  readLedger,
  synchronizeLedger,
} from './local-store';

jest.mock('@react-native-community/netinfo', () => ({ fetch: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '10000000-0000-4000-8000-000000000001' }));
jest.mock('expo-secure-store', () => ({ getItemAsync: async () => 'a'.repeat(64) }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/lib/query-client', () => ({
  invalidateLedger: async () => undefined,
  queryClient: { invalidateQueries: async () => undefined },
}));
jest.mock('@/features/receipts/storage', () => ({ deleteLoanReceipts: jest.fn() }));
jest.mock('@/lib/api-client', () => ({
  api: jest.fn(),
  ApiError: class ApiError extends Error {},
  NetworkError: class NetworkError extends Error {},
}));

const timestamp = '2026-12-07T06:30:00.000Z';
const user: UserDto = {
  id: '10000000-0000-4000-8000-000000000010',
  displayName: null,
  identifierType: 'EMAIL',
  identifier: 'test@example.com',
  createdAt: timestamp,
  timezone: 'Asia/Kolkata',
};
const other = { ...user, id: '10000000-0000-4000-8000-000000000011' };
const personId = '10000000-0000-4000-8000-000000000020';

test('an offline change survives reopening and stays isolated until its owner syncs', async () => {
  const snapshots = new Map<string, string>();
  jest.mocked(openDatabaseAsync).mockResolvedValue({
    execAsync: jest.fn(),
    getFirstAsync: jest.fn(async (_sql: string, id?: string) =>
      id ? (snapshots.has(id) ? { snapshot: snapshots.get(id) } : null) : { cipher_version: '4' },
    ),
    runAsync: jest.fn(async (_sql: string, id: string, snapshot: string) => {
      snapshots.set(id, snapshot);
    }),
  } as unknown as Awaited<ReturnType<typeof openDatabaseAsync>>);
  const online = (connected: boolean) =>
    ({
      isConnected: connected,
    }) as Awaited<ReturnType<typeof NetInfo.fetch>>;
  jest.mocked(NetInfo.fetch).mockResolvedValue(online(true));
  jest.mocked(api).mockResolvedValue({ items: [], more: false });
  await openLedger(user.id, user);
  await synchronizeLedger();

  jest.mocked(NetInfo.fetch).mockResolvedValue(online(false));
  await enqueueLedger(() => [
    {
      id: personId,
      kind: 'createPerson',
      body: { id: personId, name: 'Ada' },
    },
  ]);
  await synchronizeLedger();
  closeLedger();
  await expect(openLedger(other.id)).resolves.toBeNull();
  await expect(openLedger(user.id)).resolves.toMatchObject({ id: user.id });
  expect((await readLedger()).people.get(personId)?.name).toBe('Ada');

  jest.mocked(NetInfo.fetch).mockResolvedValue(online(true));
  jest.mocked(api).mockImplementation(async (path) =>
    path.endsWith('/operations')
      ? undefined
      : {
          items: [
            {
              id: personId,
              kind: 'person',
              revision: '1',
              data: {
                id: personId,
                name: 'Ada',
                version: 1,
                createdAt: timestamp,
                updatedAt: timestamp,
                archivedAt: null,
              },
            },
          ],
          more: false,
        },
  );
  await synchronizeLedger();
  expect(api).toHaveBeenCalledWith(
    '/ledger-sync/operations',
    null,
    expect.objectContaining({
      expectedUserId: user.id,
      body: { id: personId, kind: 'createPerson', body: { id: personId, name: 'Ada' } },
    }),
  );
  expect(JSON.parse(snapshots.get(user.id) ?? '{}')).toMatchObject({ revision: '1', pending: [] });
  expect((await readLedger()).people.size).toBe(1);
  closeLedger();
});
