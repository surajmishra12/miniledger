/**
 * Receipt sources and privacy information stay beside the receipt field.
 */
import type { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { Camera, ImageIcon, Receipt } from 'lucide-react-native';
import { useState } from 'react';
import { Keyboard, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ControlPressable } from '@/components/ControlPressable';
import { Button } from '@/components/Button';
import { InlineNotice } from '@/components/InlineNotice';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import {
  captureReceipt,
  markReceiptNoticeSeen,
  RECEIPT_COPY,
  receiptNoticeSeen,
  type CaptureSource,
} from './capture';

type Props = {
  /** Current receipt file URI on this device, or null. */
  uri: string | null;
  /** Changes whenever the file at `uri` is replaced (cache busting). */
  version: number;
  onPicked: (file: File) => void | Promise<void>;
  onRemove: () => void;
  onOpen?: () => void;
};

export function ReceiptAttach({ uri, version, onPicked, onRemove, onOpen }: Props) {
  const { colors } = useTheme();
  const [sources, setSources] = useState<{ showNotice: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<null | { message: string; settings?: boolean }>(null);

  const start = async () => {
    setProblem(null);
    Keyboard.dismiss();
    setSources({ showNotice: !(await receiptNoticeSeen()) });
  };

  const pick = async (source: CaptureSource) => {
    setBusy(true);
    setSources(null);
    if (sources?.showNotice) void markReceiptNoticeSeen();
    try {
      const result = await captureReceipt(source);
      switch (result.kind) {
        case 'ok':
          try {
            await onPicked(result.file);
          } catch {
            setProblem({ message: RECEIPT_COPY.failed });
          }
          break;
        case 'denied':
          setProblem({ message: RECEIPT_COPY.denied, settings: !result.canAskAgain });
          break;
        case 'tooLarge':
          setProblem({ message: RECEIPT_COPY.tooLarge });
          break;
        case 'failed':
          setProblem({ message: RECEIPT_COPY.failed });
          break;
        case 'cancelled':
          break;
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="secondary" color="textSecondary">
        Receipt (optional)
      </AppText>
      {uri ? (
        <View style={[styles.preview, { borderColor: colors.outline }]}>
          <ControlPressable
            accessibilityRole="imagebutton"
            accessibilityLabel="Receipt photo. Opens full screen"
            disabled={!onOpen}
            onPress={onOpen}
            style={({ highlighted }) => [styles.thumb, highlighted && { opacity: 0.78 }]}
          >
            <Image
              key={version}
              source={{ uri }}
              cachePolicy="none"
              contentFit="cover"
              style={[styles.thumb, { backgroundColor: colors.surfaceMuted }]}
              accessibilityIgnoresInvertColors
            />
          </ControlPressable>
          <View style={styles.previewText}>
            <AppText variant="secondary" color="textSecondary">
              {RECEIPT_COPY.localOnly}
            </AppText>
            <View style={styles.previewActions}>
              <Button
                variant="secondary"
                compact
                label="Replace"
                loading={busy}
                disabled={!!sources}
                onPress={() => void start()}
              />
              <Button variant="ghost" compact label="Remove" disabled={busy} onPress={onRemove} />
            </View>
          </View>
        </View>
      ) : !sources ? (
        <Button
          variant="secondary"
          icon={Receipt}
          label="Add receipt photo"
          loading={busy}
          loadingLabel="Preparing photo…"
          onPress={() => void start()}
        />
      ) : null}
      {sources ? (
        <View
          style={[
            styles.sourcePanel,
            { backgroundColor: colors.surface, borderColor: colors.outline },
          ]}
        >
          {sources.showNotice ? (
            <AppText variant="secondary" color="textSecondary">
              {RECEIPT_COPY.notice}
            </AppText>
          ) : null}
          <View style={styles.previewActions}>
            <Button
              compact
              variant="tonal"
              icon={Camera}
              label="Take photo"
              onPress={() => void pick('camera')}
            />
            <Button
              compact
              variant="tonal"
              icon={ImageIcon}
              label="Choose photo"
              onPress={() => void pick('library')}
            />
            <Button compact variant="ghost" label="Cancel" onPress={() => setSources(null)} />
          </View>
        </View>
      ) : null}
      {problem ? (
        <InlineNotice
          tone="danger"
          message={problem.message}
          actionLabel={problem.settings ? 'Open settings' : undefined}
          onAction={problem.settings ? () => void Linking.openSettings() : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.s2 },
  preview: {
    flexDirection: 'row',
    gap: space.s3,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.s3,
    alignItems: 'center',
  },
  thumb: { width: 72, height: 72, borderRadius: radius.md },
  previewText: { flex: 1, gap: space.s2 },
  sourcePanel: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.s3,
    gap: space.s2,
  },
  previewActions: { flexDirection: 'row', gap: space.s2, flexWrap: 'wrap' },
});
