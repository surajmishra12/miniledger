/**
 * PersonPicker (design.md S06 item 3): search active people; the last row adds a new person.
 */
import { normalizeText } from '@miniledger/shared';
import { ChevronDown, Plus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, Keyboard, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ControlPressable } from '@/components/ControlPressable';
import { Avatar } from '@/components/Avatar';
import { BottomSheet } from '@/components/BottomSheet';
import { Tappable } from '@/components/Tappable';
import { InlineNotice } from '@/components/InlineNotice';
import { SkeletonList } from '@/components/Skeleton';
import { Divider } from '@/components/Surface';
import { TextField } from '@/components/TextField';
import { errorCopy } from '@/lib/error-copy';
import { useDebounced } from '@/lib/hooks';
import { useTheme } from '@/theme/theme-provider';
import { radius, space } from '@/theme/tokens';

import { usePeople } from './api';

export type PersonChoice =
  { kind: 'existing'; id: string; name: string } | { kind: 'new'; name: string };

type Props = {
  label: string;
  value: PersonChoice | null;
  onChange: (value: PersonChoice) => void;
  /** Edit mode: only existing people (design.md S06). */
  allowNew?: boolean;
  error?: string | undefined;
};

export function PersonPicker({ label, value, onChange, allowNew = true, error }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const candidate = normalizeText(query);
  const search = useDebounced(candidate);
  const people = usePeople(search ? { search } : {}, open);
  const pendingChoice = useRef<PersonChoice | null>(null);

  const choose = (choice: PersonChoice) => {
    if (pendingChoice.current) return;
    pendingChoice.current = choice;
    Keyboard.dismiss();
    setOpen(false);
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="secondary" color="textSecondary">
        {label}
      </AppText>
      <ControlPressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ? value.name : 'not chosen'}`}
        onPress={() => setOpen(true)}
        style={({ highlighted }) => [
          styles.field,
          {
            borderColor: error ? colors.dangerText : colors.outlineStrong,
            borderWidth: error ? 2 : 1,
            backgroundColor: highlighted ? colors.surfaceMuted : colors.surface,
          },
        ]}
      >
        {value ? <Avatar name={value.name} size={32} /> : null}
        <AppText
          color={value ? 'textPrimary' : 'textTertiary'}
          style={styles.fill}
          numberOfLines={1}
        >
          {value ? value.name : 'Choose a person'}
        </AppText>
        {value?.kind === 'new' ? (
          <AppText variant="secondary" color="textSecondary">
            New
          </AppText>
        ) : null}
        <ChevronDown size={20} color={colors.textSecondary} strokeWidth={1.75} />
      </ControlPressable>
      {error ? (
        <AppText variant="secondary" color="dangerText" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}

      <BottomSheet
        visible={open}
        title={label}
        scroll={false}
        onClose={() => setOpen(false)}
        onClosed={() => {
          const choice = pendingChoice.current;
          pendingChoice.current = null;
          setQuery('');
          if (choice) onChange(choice);
        }}
        footer={
          allowNew && candidate ? (
            <Tappable
              accessibilityRole="button"
              onPress={() => choose({ kind: 'new', name: candidate })}
              style={[styles.row, styles.addRow, { backgroundColor: colors.surface }]}
            >
              <Plus size={20} color={colors.brandPrimary} />
              <AppText variant="rowTitle" style={styles.fill}>
                Add “{candidate}” as new person
              </AppText>
            </Tappable>
          ) : undefined
        }
      >
        <View style={styles.pickerBody}>
          <View style={styles.search}>
            <TextField
              label="Search people"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="words"
              placeholder="Enter a name"
              maxLength={80}
            />
          </View>
          {people.isError ? (
            <InlineNotice
              style={styles.notice}
              tone="offline"
              message={errorCopy(people.error)}
              actionLabel="Retry"
              onAction={() => void people.refetch()}
            />
          ) : null}
          <FlatList
            data={people.data?.items ?? []}
            keyExtractor={(p) => p.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              people.isPending ? (
                <SkeletonList rows={3} />
              ) : people.isError ? undefined : (
                <AppText variant="secondary" color="textSecondary" style={styles.hint}>
                  {search ? 'No matching people.' : 'No active people yet.'}
                </AppText>
              )
            }
            ItemSeparatorComponent={PersonSeparator}
            renderItem={({ item }) => (
              <Tappable
                accessibilityRole="button"
                onPress={() => choose({ kind: 'existing', id: item.id, name: item.name })}
                style={styles.row}
              >
                <Avatar name={item.name} />
                <AppText variant="rowTitle" style={styles.fill}>
                  {item.name}
                </AppText>
              </Tappable>
            )}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

function PersonSeparator() {
  return <Divider />;
}

const styles = StyleSheet.create({
  wrap: { gap: space.s2 },
  fill: { flex: 1 },
  field: {
    minHeight: 56,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    paddingHorizontal: space.s4,
  },
  pickerBody: { height: 420, flexShrink: 1, paddingTop: space.s2 },
  search: { paddingHorizontal: space.s5, paddingBottom: space.s3 },
  notice: { marginHorizontal: space.s5 },
  list: { paddingHorizontal: space.s5, paddingBottom: space.s3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s3,
    padding: space.s4,
    minHeight: 64,
  },
  addRow: { borderRadius: radius.md, minHeight: 48, overflow: 'hidden' },
  hint: { padding: space.s4 },
});
