import { Tabs } from "expo-router";
import { Heart, MessageCircle, Search, UserRound } from "lucide-react-native";

// 探す・お相手から・メッセージ・マイページ共通のレイアウト。下部にタブを表示する
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="search"
        options={{
          title: "探す",
          tabBarIcon: ({ color, size }) => <Search color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="likes"
        options={{
          title: "お相手から",
          headerShown: true,
          tabBarIcon: ({ color, size }) => <Heart color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "メッセージ",
          headerShown: true,
          tabBarIcon: ({ color, size }) => (
            <MessageCircle color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="myprofile"
        options={{
          title: "マイページ",
          headerShown: true,
          tabBarIcon: ({ color, size }) => (
            <UserRound color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
