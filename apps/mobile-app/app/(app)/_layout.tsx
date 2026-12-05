import { Stack } from "expo-router";

// ログイン後の画面。下にタブの画面たち、その上にタブを出さない画面（編集など）を重ねる
export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* マッチの画面は、全画面でふわっと出す */}
      <Stack.Screen
        name="match"
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
    </Stack>
  );
}
