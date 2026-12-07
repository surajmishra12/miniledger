import { Stack } from 'expo-router';

import { AddSheetProvider } from '@/features/ledger/AddSheet';
import { useTheme } from '@/theme/theme-provider';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const { colors, reduceMotion } = useTheme();
  const formSheet = {
    presentation: 'transparentModal',
    animation: reduceMotion ? 'none' : 'fade',
    contentStyle: { backgroundColor: 'transparent' },
  } as const;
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
        <Stack.Screen name="loans/new" options={formSheet} />
        <Stack.Screen name="loans/[id]/index" />
        <Stack.Screen name="loans/[id]/edit" options={formSheet} />
        <Stack.Screen
          name="loans/[id]/receipt"
          options={{
            animation: reduceMotion ? 'none' : 'fade',
            contentStyle: { backgroundColor: colors.viewerCanvas },
          }}
        />
        <Stack.Screen name="loans/[id]/repayments/new" options={formSheet} />
        <Stack.Screen name="loans/[id]/repayments/[repaymentId]" options={formSheet} />
        <Stack.Screen name="people/[id]" />
        <Stack.Screen name="trackers/new" options={formSheet} />
        <Stack.Screen name="trackers/[id]/index" />
        <Stack.Screen name="trackers/[id]/edit" options={formSheet} />
        <Stack.Screen name="trackers/[id]/activity" options={formSheet} />
        <Stack.Screen name="settings/delete-account" />
      </Stack>
    </AddSheetProvider>
  );
}
