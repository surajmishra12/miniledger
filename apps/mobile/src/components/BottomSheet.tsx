import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react-native';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { durations } from '@/theme/motion';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';

type SurfaceProps = {
  title?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  dismissDisabled?: boolean;
  step?: SheetStep;
};

export type SheetStep = {
  title: string;
  body: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  onBack: () => void;
};

export function confirmInSheet({
  title,
  message,
  label,
  cancelLabel = 'Cancel',
  loading,
  destructive,
  onBack,
  onConfirm,
}: {
  title: string;
  message: string;
  label: string;
  cancelLabel?: string;
  loading?: boolean;
  destructive?: boolean;
  onBack: () => void;
  onConfirm: () => void;
}): SheetStep {
  return {
    title,
    body: <AppText color="textSecondary">{message}</AppText>,
    onBack,
    footer: (
      <View style={styles.actions}>
        <Button
          variant="tonal"
          label={cancelLabel}
          disabled={loading}
          style={styles.action}
          onPress={onBack}
        />
        <Button
          variant={destructive ? 'destructive' : 'primary'}
          label={label}
          loading={loading}
          style={styles.action}
          onPress={onConfirm}
        />
      </View>
    ),
  };
}

type Props = SurfaceProps & { visible: boolean; onClosed?: () => void };

export function BottomSheet({ visible, onClosed, ...surface }: Props) {
  const { reduceMotion } = useTheme();
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));
  const didOpen = useRef(visible);
  const notifyClosed = useEffectEvent(() => onClosed?.());

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) {
      if (didOpen.current) {
        didOpen.current = false;
        notifyClosed();
      }
      return;
    }
    didOpen.current = true;
    const transition = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? 0 : visible ? durations.sheetIn : durations.sheetOut,
      easing: visible ? Easing.bezier(0.2, 0, 0, 1) : Easing.bezier(0.3, 0, 1, 1),
      useNativeDriver: true,
    });
    transition.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => transition.stop();
  }, [visible, mounted, progress, reduceMotion]);

  if (!mounted) return null;

  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!surface.dismissDisabled) (surface.step?.onBack ?? surface.onClose)();
      }}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <SheetSurface {...surface} progress={progress} />
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Shared layout for native modals and transparent sheet routes. */
export function SheetSurface({
  title,
  onClose,
  children,
  footer,
  scroll = true,
  dismissDisabled,
  step,
  progress,
}: SurfaceProps & { progress?: Animated.Value }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = progress?.interpolate({ inputRange: [0, 1], outputRange: [space.s10, 0] });
  const panelOpacity = progress?.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0, 1, 1] });
  const heading = step?.title ?? title;
  const shownFooter = step ? step.footer : footer;
  const dismiss = step?.onBack ?? onClose;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top + space.s3 }]}
      behavior={process.env.EXPO_OS === 'android' ? 'height' : 'padding'}
    >
      <Animated.View style={[styles.fill, { opacity: progress }]}>
        <Pressable
          accessible={false}
          focusable={false}
          importantForAccessibility="no"
          style={[styles.fill, { backgroundColor: colors.scrim }]}
          onPress={dismissDisabled ? undefined : dismiss}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surfaceRaised,
            paddingBottom: insets.bottom,
            opacity: panelOpacity,
            transform: translateY ? [{ translateY }] : undefined,
          },
        ]}
      >
        <View style={[styles.header, step && styles.stepHeader]}>
          {step ? (
            <IconButton
              icon={ArrowLeft}
              label="Back"
              disabled={dismissDisabled}
              onPress={dismiss}
            />
          ) : null}
          {heading ? (
            <AppText variant="section" accessibilityRole="header" style={styles.title}>
              {heading}
            </AppText>
          ) : (
            <View style={styles.title} />
          )}
          {step ? null : (
            <IconButton icon={X} label="Close sheet" disabled={dismissDisabled} onPress={dismiss} />
          )}
        </View>
        {scroll ? (
          <ScrollView
            style={[styles.body, step && styles.hidden]}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.customBody, step && styles.hidden]}>{children}</View>
        )}
        {step ? (
          step.scroll === false ? (
            <View style={styles.customBody}>{step.body}</View>
          ) : (
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="none"
            >
              {step.body}
            </ScrollView>
          )
        ) : null}
        {shownFooter ? (
          <View style={[styles.footer, { borderTopColor: colors.outline }]}>{shownFooter}</View>
        ) : null}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  modalRoot: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    flexShrink: 1,
    width: '100%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    alignSelf: 'center',
    maxWidth: 600,
    overflow: 'hidden',
    paddingTop: space.s3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.s5,
    paddingRight: space.s3,
    gap: space.s2,
  },
  title: { flex: 1 },
  stepHeader: { paddingLeft: space.s2 },
  hidden: { display: 'none' },
  body: { flexGrow: 0, flexShrink: 1 },
  customBody: { flexShrink: 1 },
  content: {
    paddingHorizontal: space.s5,
    paddingTop: space.s2,
    paddingBottom: space.s5,
    gap: space.s3,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.s5,
    paddingVertical: space.s3,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 },
  action: { flexBasis: 130, flexGrow: 1, paddingHorizontal: space.s2 },
});
