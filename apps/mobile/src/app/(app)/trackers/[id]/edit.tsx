import { useLocalSearchParams } from 'expo-router';

import { FormSheet } from '@/components/FormSheet';
import { InlineNotice } from '@/components/InlineNotice';
import { SkeletonList } from '@/components/Skeleton';
import { TrackerForm } from '@/features/trackers/TrackerForm';
import { useTracker } from '@/features/trackers/api';
import { errorCopy } from '@/lib/error-copy';

export default function EditTrackerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tracker = useTracker(id);
  if (tracker.data) return <TrackerForm tracker={tracker.data} />;
  return (
    <FormSheet title="Edit tracker">
      {tracker.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <InlineNotice
          tone="danger"
          message={errorCopy(tracker.error)}
          actionLabel="Retry"
          onAction={() => void tracker.refetch()}
        />
      )}
    </FormSheet>
  );
}
