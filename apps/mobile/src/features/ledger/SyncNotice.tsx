import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useTheme } from '@/theme/theme-provider';
import { space } from '@/theme/tokens';

import { discardBlockedChange, synchronizeLedger, useSyncStatus } from './local-store';

export function SyncNotice() {
  const sync = useSyncStatus();
  const { colors } = useTheme();
  const [review, setReview] = useState<string | null>(null);
  if (!sync.pending && !sync.offline && !sync.problem) return null;
  return (
    <View style={[styles.bar, { backgroundColor: colors.surfaceMuted }]}>
      <AppText variant="secondary" accessibilityLiveRegion="polite" style={styles.message}>
        {sync.blocked
          ? 'A change needs review'
          : (sync.problem ??
            (sync.pending ? `${sync.pending} pending sync` : 'Offline · Saved data available'))}
      </AppText>
      {sync.blocked ? (
        <Button
          compact
          variant="secondary"
          label="Review"
          onPress={() => setReview(sync.blocked?.id ?? null)}
        />
      ) : sync.problem ? (
        <Button
          compact
          variant="secondary"
          label="Retry"
          onPress={() => void synchronizeLedger()}
        />
      ) : null}
      <ConfirmDialog
        visible={review !== null && review === sync.blocked?.id}
        title="Change needs review"
        body={`${sync.problem ?? ''}\n\n${sync.blocked?.draft ?? ''}\n\nKeep the change queued, or discard it and edit the latest record.`}
        confirmLabel="Discard change"
        cancelLabel="Keep change"
        destructive
        loading={sync.busy}
        onConfirm={() => {
          if (review) void discardBlockedChange(review).then(() => setReview(null));
        }}
        onCancel={() => setReview(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: space.s4,
    paddingVertical: space.s1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  message: { flex: 1 },
});
