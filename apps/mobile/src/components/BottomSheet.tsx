import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react-native';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { durations } from '@/theme/motion';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Raised sheet over a scrim: the sheet rises (280 ms) while the scrim fades in; it leaves faster
 * (200 ms) (design.md §8.1). Scrim tap and Android back close it. Light: S3 shadow; dark: hairline.
 */
export function BottomSheet({ visible, title, onClose, children }: Props) {
  const { colors, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const maxHeight = Math.max(0, height - insets.top - space.s3);
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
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

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [maxHeight, 0] });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View style={[styles.fill, { opacity: progress }]}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          style={[styles.fill, { backgroundColor: colors.scrim }]}
          onPress={onClose}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surfaceRaised,
            maxHeight,
            paddingBottom: insets.bottom,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.header}>
          {title ? (
            <AppText variant="section" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
          ) : (
            <View style={styles.title} />
          )}
          <IconButton icon={X} label="Close sheet" onPress={onClose} />
        </View>
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    alignSelf: 'center',
    maxWidth: 600,
    marginHorizontal: 'auto',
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
  body: { flexGrow: 0 },
  content: {
    paddingHorizontal: space.s5,
    paddingTop: space.s2,
    paddingBottom: space.s5,
    gap: space.s3,
  },
});
