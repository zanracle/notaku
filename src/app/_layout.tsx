import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProvider } from '@/state/app';
import { useTheme } from '@/theme';
import { DialogHost } from '@/ui/dialog';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}

function RootNavigator() {
  const theme = useTheme();

  return (
    <ThemeProvider value={theme.mode === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="capture" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="review" />
        <Stack.Screen name="wallet/[id]" />
        <Stack.Screen name="backup" />
        <Stack.Screen name="gallery" />
        <Stack.Screen name="recap" />
        <Stack.Screen name="pengaturan/budgets" />
        <Stack.Screen name="pengaturan/templates" />
        <Stack.Screen name="pengaturan/recurring" />
        <Stack.Screen name="pengaturan/profile" />
        <Stack.Screen name="pengaturan/identitas" />
        <Stack.Screen name="pengaturan/ai" />
        <Stack.Screen name="pengaturan/wallets" />
        <Stack.Screen name="pengaturan/categories" />
      </Stack>
      <DialogHost />
    </ThemeProvider>
  );
}
