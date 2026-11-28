import "@/app/global.css";

import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { Providers } from "@/app/providers";
import { useAccountStatus } from "@/app/use-account-status";
import { LoadingScreen } from "@/shared/ui/loading-screen";

// 画面の背景を薄くし、タブなどの強調色をアプリの色に揃える
const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: "rgb(250, 250, 250)",
    // theme.css の --color-primary（oklch(0.6 0.2 338)）と同じ色。RN は oklch を読めない
    primary: "#c643a9",
  },
};

// アカウントの段階に応じて、表示できる画面のグループを切り替える
function RootNavigator() {
  const status = useAccountStatus();

  if (status === "loading") return <LoadingScreen />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === "guest"}>
        <Stack.Screen name="(guest)" />
      </Stack.Protected>
      <Stack.Protected guard={status === "noProfile"}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={status === "ready"}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Providers>
      <ThemeProvider value={theme}>
        <RootNavigator />
      </ThemeProvider>
    </Providers>
  );
}
