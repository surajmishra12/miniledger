import { ChevronRight, CircleAlert, Cloud, CloudOff, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { InlineNotice } from '@/components/InlineNotice';
import { Tappable } from '@/components/Tappable';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH_TARGET, radius, space } from '@/theme/tokens';

import { discardBlockedChange, synchronizeLedger, useSyncStatus } from './local-store';

export function SyncIndicator({ inSettings = false }: { inSettings?: boolean }) {
  const sync = useSyncStatus();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [error, setError] = useState(false);
  const blocked = !!sync.blocked;
  const needsAttention = blocked || !!sync.problem;
  const quiet = !needsAttention && !sync.offline && !sync.pending;
  const label = needsAttention
    ? 'Sync issue'
    : sync.offline
      ? 'Offline'
      : sync.pending
        ? 'Pending sync'
        : 'Up to date';
  const Icon = needsAttention
    ? CircleAlert
    : sync.offline
      ? CloudOff
      : sync.pending
        ? RefreshCw
        : Cloud;
  const tone = needsAttention ? 'dangerText' : sync.offline ? 'textSecondary' : 'brandPrimary';
  const showReview = review !== null && review === sync.blocked?.id;
  const pending = sync.pending === 1 ? '1 change' : `${sync.pending} changes`;

  return (
    <>
      {!quiet || inSettings ? (
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={`Sync status, ${label}`}
          accessibilityHint="Shows details about saved changes and syncing"
          onPress={() => setOpen(true)}
          style={[
            styles.trigger,
            inSettings ? styles.setting : styles.corner,
            {
              backgroundColor: inSettings
                ? colors.surface
                : needsAttention
                  ? colors.dangerSurface
                  : colors.surfaceMuted,
            },
          ]}
        >
          <Icon size={18} color={colors[tone]} strokeWidth={1.8} />
          {inSettings ? (
            <View style={styles.settingText}>
              <AppText variant="rowTitle">Sync status</AppText>
              <AppText variant="secondary" color={tone}>
                {label}
              </AppText>
            </View>
          ) : null}
          {inSettings ? <ChevronRight size={18} color={colors.textSecondary} /> : null}
        </Tappable>
      ) : null}
      <BottomSheet
        visible={open}
        title={showReview ? 'Review change' : 'Sync status'}
        onClose={() => {
          setOpen(false);
          setReview(null);
          setError(false);
        }}
      >
        {showReview ? (
          <>
            <AppText color="textSecondary">
              {sync.problem ?? 'A saved change needs review.'}
            </AppText>
            {sync.blocked?.draft ? <AppText selectable>{sync.blocked.draft}</AppText> : null}
            <AppText color="textSecondary">
              Keep the change on this device, or discard it to edit the latest version.
            </AppText>
            {error ? (
              <InlineNotice tone="danger" message="Couldn’t discard this change. Try again." />
            ) : null}
            <Button
              label="Discard change"
              variant="destructive"
              loading={discarding}
              onPress={() => {
                setError(false);
                setDiscarding(true);
                void discardBlockedChange(review)
                  .then(() => setReview(null))
                  .catch(() => setError(true))
                  .finally(() => setDiscarding(false));
              }}
            />
            <Button
              label="Keep change"
              variant="ghost"
              onPress={() => {
                setReview(null);
                setError(false);
              }}
            />
          </>
        ) : (
          <>
            <AppText variant="rowTitle">{label}</AppText>
            <AppText color="textSecondary" accessibilityLiveRegion="polite">
              {sync.problem ??
                (sync.pending
                  ? `${pending} saved on this device. MiniLedger will sync when it can connect.`
                  : sync.offline
                    ? 'You can view and edit your saved ledger. Changes will sync when you reconnect.'
                    : 'Your ledger is up to date.')}
            </AppText>
            {blocked ? (
              <Button label="Review change" onPress={() => setReview(sync.blocked?.id ?? null)} />
            ) : !quiet ? (
              <Button
                label="Try syncing"
                loading={sync.busy}
                loadingLabel="Syncing…"
                onPress={() => void synchronizeLedger()}
              />
            ) : null}
          </>
        )}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', gap: space.s3, overflow: 'hidden' },
  corner: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    justifyContent: 'center',
  },
  setting: { minHeight: 64, padding: space.s4 },
  settingText: { flex: 1, gap: 2 },
});
