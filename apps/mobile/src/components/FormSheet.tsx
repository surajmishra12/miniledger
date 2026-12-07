import { usePreventRemove, useRouter } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Keyboard } from 'react-native';

import { confirmInSheet, SheetSurface } from './BottomSheet';

type Props = Omit<ComponentProps<typeof SheetSurface>, 'onClose' | 'progress'>;

export function useSheetDraft(dirty: boolean, saving: boolean, onStepBack?: () => void) {
  const [leave, setLeave] = useState<null | (() => void)>(null);
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(
    !leaving && (dirty || saving || !!onStepBack || !!leave),
    ({ repeat }) => {
      if (saving) return;
      Keyboard.dismiss();
      if (onStepBack) onStepBack();
      else setLeave(leave ? null : () => repeat);
    },
  );
  const discardStep = leave
    ? confirmInSheet({
        title: 'Discard changes?',
        message: 'Your unsaved changes will be lost.',
        label: 'Discard',
        cancelLabel: 'Keep editing',
        destructive: true,
        onBack: () => setLeave(null),
        onConfirm: leave,
      })
    : undefined;
  const allowLeave = () => {
    setLeaving(true);
    disablePrevention();
  };
  return { allowLeave, discardStep };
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
