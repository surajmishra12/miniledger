import { useLocalSearchParams, useRouter } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { FormSheet } from '@/components/FormSheet';
import { LoanGate } from '@/features/ledger/LoanGate';
import { RepaymentForm } from '@/features/ledger/RepaymentForm';

/** S08 Edit repayment. */
export default function EditRepaymentScreen() {
  const router = useRouter();
  const { id, repaymentId } = useLocalSearchParams<{ id: string; repaymentId: string }>();
  return (
    <LoanGate id={id} title="Edit repayment">
      {(loan) => {
        const repayment = loan.repayments.find((r) => r.id === repaymentId);
        if (!repayment) {
          return (
            <FormSheet title="Edit repayment">
              <EmptyState
                title="This item no longer exists."
                actionLabel="Go back"
                onAction={() => router.back()}
              />
            </FormSheet>
          );
        }
        return <RepaymentForm loan={loan} repayment={repayment} />;
      }}
    </LoanGate>
  );
}
