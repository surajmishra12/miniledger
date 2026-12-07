import { usePreventRemove, useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Keyboard } from 'react-native';

import { SheetSurface } from './BottomSheet';
import { ConfirmDialog } from './ConfirmDialog';

type Props = Omit<ComponentProps<typeof SheetSurface>, 'onClose' | 'progress'>;

export function useSheetDraft(dirty: boolean, saving: boolean) {
  const [leave, setLeave] = useState<null | (() => void)>(null);
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(!leaving && (dirty || saving), ({ repeat }) => {
    if (!saving) setLeave(() => repeat);
  });
  const discardDialog = leave ? (
    <ConfirmDialog
      visible
      title="Discard changes?"
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      destructive
      onCancel={() => setLeave(null)}
      onConfirm={() => {
        setLeave(null);
        leave();
      }}
    />
  ) : null;
  const allowLeave = () => {
    setLeaving(true);
    disablePrevention();
  };
  return { allowLeave, discardDialog };
}

/** A transparent route keeps the parent visible and lets the stack handle Back and drafts. */
export function FormSheet(props: Props) {
  const router = useRouter();
  return (
    <SheetSurface
      {...props}
      onClose={() => {
        Keyboard.dismiss();
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    />
  );
}
