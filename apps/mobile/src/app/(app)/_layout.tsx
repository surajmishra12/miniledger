import { Stack } from 'expo-router';

import { AddSheetProvider } from '@/features/ledger/AddSheet';
import { useTheme } from '@/theme/theme-provider';

/** Signed-in area: tabs plus pushed detail/form screens (the bar is hidden on those). */
export default function AppLayout() {
  const { colors, reduceMotion } = useTheme();
  return (
    <AddSheetProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
          animation: reduceMotion ? 'none' : 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="loans/new" />
        <Stack.Screen name="loans/[id]/index" />
        <Stack.Screen name="loans/[id]/edit" />
        <Stack.Screen
          name="loans/[id]/receipt"
          options={{
            animation: reduceMotion ? 'none' : 'fade',
            contentStyle: { backgroundColor: colors.viewerCanvas },
          }}
        />
        <Stack.Screen name="loans/[id]/repayments/new" />
        <Stack.Screen name="loans/[id]/repayments/[repaymentId]" />
        <Stack.Screen name="people/[id]" />
        <Stack.Screen name="trackers/new" />
        <Stack.Screen name="trackers/[id]/index" />
        <Stack.Screen name="trackers/[id]/edit" />
        <Stack.Screen name="trackers/[id]/activity" />
        <Stack.Screen name="settings/delete-account" />
      </Stack>
    </AddSheetProvider>
  );
}
