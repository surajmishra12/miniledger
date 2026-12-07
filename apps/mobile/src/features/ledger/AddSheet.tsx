/**
 * Choose a direction or tracker, then present the matching form sheet.
 */
import { useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ListChecks,
  type LucideIcon,
} from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { IconBadge } from '@/components/IconBadge';
import { Tappable } from '@/components/Tappable';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

type AddSheetValue = {
  visible: boolean;
  open: () => void;
  openLoan: () => void;
  close: () => void;
};

const AddSheetContext = createContext<AddSheetValue>({
  visible: false,
  open: () => undefined,
  openLoan: () => undefined,
  close: () => undefined,
});

export const useAddSheet = () => useContext(AddSheetContext);

function Option({
  icon,
  tone,
  title,
  body,
  onPress,
}: {
  icon: LucideIcon;
  tone: 'lent' | 'borrowed' | 'neutral';
  title: string;
  body: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${body}`}
      onPress={onPress}
      style={[styles.option, { backgroundColor: colors.surface, borderColor: colors.outline }]}
    >
      <IconBadge icon={icon} tone={tone} size={44} />
      <View style={styles.optionText}>
        <AppText variant="rowTitle">{title}</AppText>
        <AppText variant="secondary" color="textSecondary">
          {body}
        </AppText>
      </View>
      <ChevronRight size={20} color={colors.textTertiary} strokeWidth={1.75} />
    </Tappable>
  );
}

export function AddSheetProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [loansOnly, setLoansOnly] = useState(false);
  const nextForm = useRef<'LENT' | 'BORROWED' | 'tracker' | null>(null);
  const open = useCallback(() => {
    haptics.impact();
    setLoansOnly(false);
    setVisible(true);
  }, []);
  const openLoan = useCallback(() => {
    haptics.impact();
    setLoansOnly(true);
    setVisible(true);
  }, []);
  const close = useCallback(() => setVisible(false), []);
  const value = useMemo(
    () => ({ visible, open, openLoan, close }),
    [visible, open, openLoan, close],
  );

  const choose = (form: 'LENT' | 'BORROWED' | 'tracker') => {
    if (nextForm.current) return;
    nextForm.current = form;
    close();
  };

  return (
    <AddSheetContext.Provider value={value}>
      {children}
      <BottomSheet
        visible={visible}
        title={loansOnly ? 'Add a loan' : 'Add to your ledger'}
        onClose={close}
        onClosed={() => {
          const form = nextForm.current;
          nextForm.current = null;
          if (form === 'tracker') router.push('/trackers/new');
          else if (form) router.push({ pathname: '/loans/new', params: { direction: form } });
        }}
      >
        <View style={styles.group}>
          <Option
            icon={ArrowUpRight}
            tone="lent"
            title="I lent money"
            body="Someone owes you"
            onPress={() => choose('LENT')}
          />
          <Option
            icon={ArrowDownLeft}
            tone="borrowed"
            title="I borrowed money"
            body="You owe someone"
            onPress={() => choose('BORROWED')}
          />
          {!loansOnly ? (
            <Option
              icon={ListChecks}
              tone="neutral"
              title="New tracker"
              body="Track installments toward a total"
              onPress={() => choose('tracker')}
            />
          ) : null}
        </View>
      </BottomSheet>
    </AddSheetContext.Provider>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s3 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s4,
    paddingHorizontal: space.s4,
    minHeight: 80,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  optionText: { flex: 1, gap: 2 },
});
