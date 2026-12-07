/**
 * Home, People, Add, Ledger and Settings.
 * The active destination sits on a sliding brandSubtle pill; Add is a raised action that opens
 * the S14 sheet and turns its plus into × while the sheet is open.
 */
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import {
  House,
  NotebookText,
  Plus,
  Settings2,
  UsersRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useAddSheet } from '@/features/ledger/AddSheet';
import { haptics } from '@/lib/haptics';
import { durations, pressScale, spring } from '@/theme/motion';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './AppText';
import { ControlPressable } from './ControlPressable';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  people: UsersRound,
  loans: NotebookText,
  settings: Settings2,
};

const PILL_WIDTH = 56;
const PILL_HEIGHT = 32;
const BAR_HEIGHT = 68;
const ADD_SIZE = 40;

function AddButton() {
  const { colors, reduceMotion } = useTheme();
  const sheet = useAddSheet();
  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    rotation.set(
      reduceMotion
        ? sheet.visible
          ? 45
          : 0
        : withTiming(sheet.visible ? 45 : 0, { duration: durations.sheetIn }),
    );
  }, [sheet.visible, reduceMotion, rotation]);

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const icon = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));

  return (
    <ControlPressable
      accessibilityRole="button"
      accessibilityLabel={sheet.visible ? 'Close' : 'Add'}
      onPress={() => (sheet.visible ? sheet.close() : sheet.open())}
      onPressIn={() => {
        if (!reduceMotion) scale.set(withTiming(pressScale.add, { duration: durations.pressIn }));
      }}
      onPressOut={() => {
        if (!reduceMotion) scale.set(withTiming(1, { duration: durations.pressOut }));
      }}
      style={styles.slot}
      focusColor={false}
    >
      {({ highlighted, focused }) => (
        <>
          <Animated.View
            style={[
              styles.add,
              { backgroundColor: highlighted ? colors.brandPressed : colors.brandPrimary },
              focused && {
                outlineWidth: 2,
                outlineStyle: 'solid',
                outlineOffset: -3,
                outlineColor: colors.onBrand,
              },
              circle,
            ]}
          >
            <Animated.View style={icon}>
              <Plus size={24} color={colors.onBrand} strokeWidth={2.25} />
            </Animated.View>
          </Animated.View>
          <AppText
            variant="overline"
            color="textSecondary"
            maxFontSizeMultiplier={1.25}
            style={styles.addLabel}
          >
            Add
          </AppText>
        </>
      )}
    </ControlPressable>
  );
}

export function BottomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { colors, ripple, reduceMotion } = useTheme();
  const [width, setWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
  const measuredWidth = useRef(0);
  const slot = width / state.routes.length;
  const pillX = useSharedValue(0);
  const ready = width > 0;
  const pillWidth = Math.min(PILL_WIDTH, Math.max(0, slot - 4));

  useEffect(() => {
    if (!ready) return;
    const target = state.index * slot + (slot - pillWidth) / 2;
    const moved = measuredWidth.current === width;
    measuredWidth.current = width;
    pillX.set(!moved || reduceMotion ? target : withSpring(target, spring));
  }, [state.index, slot, pillWidth, ready, reduceMotion, pillX, width]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: pillX.get() }] }));
  const focusedName = state.routes[state.index]?.name;

  if (keyboardVisible) return null;

  return (
    <View
      style={[
        styles.frame,
        {
          paddingBottom: Math.max(4, insets.bottom),
          backgroundColor: colors.surfaceRaised,
          borderTopColor: colors.outline,
        },
      ]}
    >
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={styles.bar}
      >
        {ready && focusedName !== 'add' ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pillShape,
              styles.pill,
              { backgroundColor: colors.brandSubtle, width: pillWidth },
              pill,
            ]}
          />
        ) : null}
        <View role="tablist" style={styles.row}>
          {state.routes.map((route, index) => {
            if (route.name === 'add') return <AddButton key={route.key} />;
            const focused = index === state.index;
            const options = descriptors[route.key]?.options;
            const label = options?.title ?? route.name;
            const Icon = ICONS[route.name] ?? House;
            const color = focused ? colors.brandPrimary : colors.textSecondary;
            return (
              <ControlPressable
                key={route.key}
                role="tab"
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                onPress={() => {
                  const event = emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    haptics.selection();
                    navigateToTab(route.key);
                  }
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={[styles.slot, styles.destination]}
                focusColor={false}
              >
                {({ pressed, hovered, focused: hasFocus }) => (
                  <>
                    <View
                      style={[
                        styles.pillShape,
                        styles.iconBox,
                        { width: pillWidth || PILL_WIDTH },
                        (pressed || hovered) && {
                          backgroundColor: pressed && !focused ? colors.brandSubtle : ripple,
                        },
                        hasFocus && {
                          outlineWidth: 2,
                          outlineOffset: -2,
                          outlineStyle: 'solid',
                          outlineColor: colors.focusRing,
                        },
                      ]}
                    >
                      <Icon size={22} color={color} strokeWidth={focused ? 2.1 : 1.75} />
                    </View>
                    <AppText
                      variant="overline"
                      weight={focused ? '700' : '600'}
                      color={focused ? 'brandPrimary' : 'textSecondary'}
                      style={styles.label}
                      align="center"
                      maxFontSizeMultiplier={1.25}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {label}
                    </AppText>
                  </>
                )}
              </ControlPressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth },
  bar: { height: BAR_HEIGHT, width: '100%', maxWidth: 600, alignSelf: 'center' },
  row: { flexDirection: 'row', height: BAR_HEIGHT },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  destination: { paddingTop: (BAR_HEIGHT - PILL_HEIGHT - 21) / 2, justifyContent: 'flex-start' },
  pillShape: { height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2 },
  iconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    top: (BAR_HEIGHT - PILL_HEIGHT - 21) / 2,
    left: 0,
  },
  label: { width: '100%', letterSpacing: 0.2 },
  add: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -6,
  },
  addLabel: { letterSpacing: 0.2, marginTop: -2 },
});
