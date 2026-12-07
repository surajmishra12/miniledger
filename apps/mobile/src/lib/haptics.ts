/**
 * Haptics map (design.md §8.2). Android applies the system touch-feedback setting;
 * failures are always silent and haptics are never the only cue.
 */
import * as Haptics from 'expo-haptics';

const quiet = (p: Promise<void>) => void p.catch(() => undefined);
const feedback = (android: Haptics.AndroidHaptics, fallback: () => Promise<void>) =>
  quiet(
    process.env.EXPO_OS === 'android' ? Haptics.performAndroidHapticsAsync(android) : fallback(),
  );

export const haptics = {
  /** Add button press. */
  impact: () =>
    feedback(Haptics.AndroidHaptics.Virtual_Key, () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    ),
  /** Tab change, segment, chip, radio, direction switch. */
  selection: () => feedback(Haptics.AndroidHaptics.Context_Click, Haptics.selectionAsync),
  /** Confirmed save, settle, repayment. */
  success: () =>
    feedback(Haptics.AndroidHaptics.Confirm, () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  /** A destructive dialog opens. */
  warning: () => quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** Validation error on submit (once per submit). */
  error: () =>
    feedback(Haptics.AndroidHaptics.Reject, () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    ),
};
