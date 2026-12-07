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
const PILL_TOP = (BAR_HEIGHT - PILL_HEIGHT - 21) / 2;
const ADD_TOP = (BAR_HEIGHT - ADD_SIZE - 21) / 2;

function slotInsets(slot: number, width: number, height: number, top: number) {
  const sides = Math.max(0, (slot - width) / 2);
  return { left: sides, right: sides, top, bottom: BAR_HEIGHT - top - height };
}

function AddButton({ slot }: { slot: number }) {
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

  const hitSlop = slotInsets(slot, ADD_SIZE, ADD_SIZE, ADD_TOP);
  return (
    <View style={[styles.slot, styles.addSlot]} collapsable={false}>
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
        style={styles.add}
        hitSlop={hitSlop}
        hoverHitSlop={hitSlop}
        focusColor={false}
      >
        {({ highlighted, focused }) => (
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
        )}
      </ControlPressable>
      <View pointerEvents="none">
        <AppText
          accessible={false}
          variant="overline"
          color="textSecondary"
          maxFontSizeMultiplier={1.25}
        >
          Add
        </AppText>
      </View>
    </View>
  );
}

export function BottomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { colors, reduceMotion } = useTheme();
  const [width, setWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
  const measuredWidth = useRef(0);
  const slot = width / state.routes.length;
  const pillX = useSharedValue(0);
  const ready = width > 0;
  const pillWidth = ready ? Math.min(PILL_WIDTH, Math.max(0, slot - 4)) : PILL_WIDTH;
  const hitSlop = slotInsets(slot, pillWidth, PILL_HEIGHT, PILL_TOP);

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
            if (route.name === 'add') return <AddButton key={route.key} slot={slot} />;
            const focused = index === state.index;
            const options = descriptors[route.key]?.options;
            const label = options?.title ?? route.name;
            const Icon = ICONS[route.name] ?? House;
            const color = focused ? colors.brandPrimary : colors.textSecondary;
            return (
              <View key={route.key} style={[styles.slot, styles.destination]} collapsable={false}>
                <ControlPressable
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
                  style={[styles.pillShape, styles.iconBox, { width: pillWidth }]}
                  hitSlop={hitSlop}
                  hoverHitSlop={hitSlop}
                  focusColor={false}
                >
                  {({ pressed, hovered, focused: hasFocus }) => (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.pillShape,
                        styles.iconBox,
                        { width: pillWidth },
                        !focused &&
                          (pressed || hovered) && {
                            backgroundColor: colors.brandSubtle,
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
                  )}
                </ControlPressable>
                <View pointerEvents="none" style={styles.labelArea}>
                  <AppText
                    accessible={false}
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
                </View>
              </View>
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
  slot: { flex: 1, alignItems: 'center', gap: 4 },
  destination: { paddingTop: PILL_TOP },
  addSlot: { paddingTop: ADD_TOP },
  pillShape: { height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2 },
  iconBox: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pill: {
    position: 'absolute',
    top: PILL_TOP,
    left: 0,
  },
  labelArea: { width: '100%' },
  label: { width: '100%', letterSpacing: 0.2 },
  add: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
