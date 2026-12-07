import { daysBetween, type Tracker, type trackerBalance } from '@miniledger/shared';

import { CHIP_KINDS, type ChipKind } from '@/components/StatusChip';
import type { ColorTokens } from '@/theme/tokens';

export function trackerPresentation(
  tracker: Tracker,
  balance: ReturnType<typeof trackerBalance>,
  today: string,
) {
  const dueIn = tracker.dueDate ? daysBetween(today, tracker.dueDate) : null;
  let status: string = balance.status;
  let chip: ChipKind = 'due';
  let amountColor: keyof ColorTokens = 'textPrimary';
  if (tracker.archivedAt) {
    status = 'Archived';
    chip = 'settled';
    amountColor = 'textSecondary';
  } else if (balance.status === 'Overdue') {
    chip = 'danger';
    amountColor = 'dangerText';
  } else if (balance.status === 'Overpaid') {
    chip = 'warning';
    amountColor = 'warningText';
  } else if (balance.status === 'Settled') {
    chip = 'success';
    amountColor = 'successText';
  } else {
    if (dueIn === 0 || dueIn === 1) {
      status = dueIn === 0 ? 'Due today' : 'Due tomorrow';
      chip = 'warning';
    }
    if (tracker.direction === 'IN') amountColor = 'lentText';
  }
  return {
    status,
    chip,
    statusColor: CHIP_KINDS[chip].text,
    amountColor,
    amountLabel: balance.surplus
      ? 'Overpaid amount'
      : tracker.direction === 'IN'
        ? 'Left to receive'
        : 'Left to pay',
  };
}
