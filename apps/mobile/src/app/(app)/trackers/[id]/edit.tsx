import { useLocalSearchParams } from 'expo-router';

import { Header } from '@/components/Header';
import { InlineNotice } from '@/components/InlineNotice';
import { Screen } from '@/components/Screen';
import { SkeletonList } from '@/components/Skeleton';
import { TrackerForm } from '@/features/trackers/TrackerForm';
import { useTracker } from '@/features/trackers/api';
import { errorCopy } from '@/lib/error-copy';

export default function EditTrackerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tracker = useTracker(id);
  if (tracker.data) return <TrackerForm tracker={tracker.data} />;
  return (
    <Screen>
      <Header back title="Edit tracker" />
      {tracker.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        <InlineNotice message={errorCopy(tracker.error)} />
      )}
    </Screen>
  );
}
