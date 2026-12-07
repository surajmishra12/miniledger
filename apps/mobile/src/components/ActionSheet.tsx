import { X, type LucideIcon } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ControlPressable } from './ControlPressable';

import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH_TARGET, radius, space, type ColorTokens } from '@/theme/tokens';

import { AppText } from './AppText';
import { BottomSheet, type SheetStep } from './BottomSheet';
import { Divider } from './Surface';

export type SheetAction = {
  label: string;
  icon?: LucideIcon;
  destructive?: boolean;
  opensStep?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  title: string;
  actions: SheetAction[];
  onClose: () => void;
  step?: SheetStep;
  dismissDisabled?: boolean;
};

function Row({
  label,
  icon: Icon,
  color,
  onPress,
}: {
  label: string;
  icon?: LucideIcon | undefined;
  color: keyof ColorTokens;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <ControlPressable
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      onPress={onPress}
      feedbackColor={colors.surfaceMuted}
      style={styles.row}
    >
      {Icon ? <Icon size={22} color={colors[color]} strokeWidth={1.75} /> : null}
      <AppText color={color}>{label}</AppText>
    </ControlPressable>
  );
}

/** Overflow menu as a bottom sheet: one labelled row per action, then Cancel (design.md S11). */
export function ActionSheet({ visible, title, actions, onClose, step, dismissDisabled }: Props) {
  const pendingAction = useRef<(() => void) | null>(null);
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);
  return (
    <BottomSheet
      visible={visible && !closing}
      title={title}
      step={step}
      dismissDisabled={dismissDisabled}
      onClose={close}
      onClosed={() => {
        const next = pendingAction.current;
        pendingAction.current = null;
        if (closing) {
          onClose();
          setClosing(false);
        }
        next?.();
      }}
    >
      <View accessibilityRole="menu">
        {actions.map((action) => (
          <Row
            key={action.label}
            label={action.label}
            icon={action.icon}
            color={action.destructive ? 'dangerText' : 'textPrimary'}
            onPress={() => {
              if (!closing && !pendingAction.current) {
                if (action.opensStep) action.onPress();
                else {
                  pendingAction.current = action.onPress;
                  close();
                }
              }
            }}
          />
        ))}
        <Divider inset={0} />
        <Row label="Cancel" icon={X} color="textSecondary" onPress={close} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    borderRadius: radius.md,
    paddingHorizontal: space.s2,
  },
});
