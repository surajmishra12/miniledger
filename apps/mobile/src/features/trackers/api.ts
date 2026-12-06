import type { PatchTrackerInput, TrackerActivityInput, TrackerInput } from '@miniledger/shared';
import { useQuery } from '@tanstack/react-query';

import { enqueueLedger, readLedger } from '@/features/ledger/local-store';
import { ApiError } from '@/lib/api-client';
import { newId } from '@/lib/ids';

export function useTrackers() {
  return useQuery({
    queryKey: ['trackers'],
    queryFn: async () =>
      Object.values((await readLedger()).trackers).sort(
        (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id),
      ),
  });
}

export function useTracker(id: string) {
  return useQuery({
    queryKey: ['trackers', id],
    queryFn: async () => {
      const tracker = (await readLedger()).trackers[id];
      if (!tracker) throw new ApiError(404, 'NOT_FOUND', 'Tracker unavailable.');
      return tracker;
    },
  });
}

export function createTracker(body: TrackerInput) {
  return enqueueLedger(() => [{ id: body.id, kind: 'createTracker', body }]);
}

export function updateTracker(target: string, expected: number, body: PatchTrackerInput) {
  return enqueueLedger(() => [{ id: newId(), kind: 'updateTracker', target, expected, body }]);
}

export function recordActivity(target: string, expected: number, body: TrackerActivityInput) {
  return enqueueLedger(() => [{ id: newId(), kind: 'trackerActivity', target, expected, body }]);
}
