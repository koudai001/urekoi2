import { Stack } from "expo-router";

// 検索タブの中の画面
export default function SearchLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
