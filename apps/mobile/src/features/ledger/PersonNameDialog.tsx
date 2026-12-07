/**
 * Add person / Rename (design.md S09, S10): one required Name field. Adding warns about an
 * active person with the same name before creating a second one.
 */
import { nameKey, personNameSchema, type PersonDto } from '@miniledger/shared';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { ApiError } from '@/lib/api-client';
import { errorCopy, isConnectionProblem, OFFLINE_SAVE_COPY } from '@/lib/error-copy';
import { newId } from '@/lib/ids';

import { createPerson, updatePerson } from './api';
import { readLedger } from './local-store';

type Props =
  | { mode: 'add'; onDone: (person: PersonDto) => void; onCancel: () => void }
  | {
      mode: 'rename';
      person: PersonDto;
      onDone: (person: PersonDto) => void;
      onCancel: () => void;
    };

/** Mount only while open: every opening starts with a fresh client ID and field. */
export function PersonNameDialog(props: Props) {
  const [name, setName] = useState(props.mode === 'rename' ? props.person.name : '');
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [exit, setExit] = useState<null | (() => void)>(null);
  const close = (next: () => void) => {
    Keyboard.dismiss();
    setExit(() => next);
  };
  const [personId] = useState(() => newId());
  const [originalStamp] = useState(props.mode === 'rename' ? props.person.updatedAt : undefined);

  const mutation = useMutation({
    mutationFn: (value: string) =>
      props.mode === 'add'
        ? createPerson({ id: personId, name: value })
        : updatePerson(props.person.id, { name: value }, originalStamp),
  });

  const save = async (confirmedDuplicate = false) => {
    if (saving.current || exit) return;
    const parsed = personNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a name');
      return;
    }
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      if (props.mode === 'add' && !confirmedDuplicate) {
        const { people } = await readLedger();
        const same = [...people.values()].find(
          (p) => !p.archived && nameKey(p.name) === nameKey(parsed.data),
        );
        if (same) {
          setDuplicate(same.name);
          return;
        }
      }
      const person = await mutation.mutateAsync(parsed.data);
      close(() => props.onDone(person));
    } catch (e) {
      setDuplicate(null);
      if (props.mode === 'add' && e instanceof ApiError && e.code === 'ID_CONFLICT') {
        // An earlier attempt of this dialog already created the person: open it.
        const existing = await readLedger()
          .then(({ people }) => people.get(personId))
          .catch(() => null);
        if (existing) {
          close(() => props.onDone(existing));
          return;
        }
      }
      if (isConnectionProblem(e)) setError(OFFLINE_SAVE_COPY);
      else if (e instanceof ApiError && e.fieldErrors.name) setError(e.fieldErrors.name);
      else setError(errorCopy(e));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const title = duplicate
    ? 'Similar name found'
    : props.mode === 'add'
      ? 'Add person'
      : 'Rename person';

  return (
    <BottomSheet
      visible={!exit}
      title={title}
      onClose={() => close(props.onCancel)}
      onClosed={() => exit?.()}
      dismissDisabled={busy}
      footer={
        <Button
          label={duplicate ? 'Add anyway' : props.mode === 'add' ? 'Add person' : 'Save name'}
          loading={busy}
          onPress={() => void save(!!duplicate)}
        />
      }
    >
      {duplicate ? (
        <AppText accessibilityLiveRegion="polite">
          You already have someone named {duplicate}.
        </AppText>
      ) : (
        <TextField
          label="Name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          autoFocus
          autoCapitalize="words"
          maxLength={80}
          returnKeyType="done"
          onSubmitEditing={() => void save()}
          error={error ?? undefined}
        />
      )}
      {duplicate ? (
        <Button variant="ghost" label="Edit name" onPress={() => setDuplicate(null)} />
      ) : null}
    </BottomSheet>
  );
}
