import { useQuery } from "@tanstack/react-query";
import { getPrefectureName } from "@urekoi/core";
import { calculateAge } from "@urekoi/core/domain/profile";
import * as myprofileLabel from "@urekoi/core/labels/myprofile";
import { Redirect, router } from "expo-router";
import {
  ChevronRight,
  CircleHelp,
  Clock,
  Gem,
  Heart,
  type LucideIcon,
  Pencil,
  Settings,
  ShieldCheck,
  Star,
} from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { getDummyImage, myProfileQueryOptions } from "@/entities/profile";
import { cn } from "@/shared/lib/utils";
import { AppImage } from "@/shared/ui/app-image";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { LoadingScreen } from "@/shared/ui/loading-screen";
import { Progress } from "@/shared/ui/progress";
import { Text } from "@/shared/ui/text";

// まだ機能がないので固定の値
const DUMMY_COMPLETION = 90;
const DUMMY_LIKES_LEFT = 10;

const stats: {
  label: string;
  icon: LucideIcon;
  value: string;
  large?: boolean;
}[] = [
  {
    label: myprofileLabel.stats.likesLeft,
    icon: Heart,
    value: String(DUMMY_LIKES_LEFT),
    large: true,
  },
  {
    label: myprofileLabel.stats.verification,
    icon: ShieldCheck,
    value: myprofileLabel.stats.unverified,
  },
  {
    label: myprofileLabel.stats.plan,
    icon: Gem,
    value: myprofileLabel.stats.freePlan,
  },
];

const menuItems: {
  label: string;
  icon: LucideIcon;
  onPress?: () => void;
}[] = [
  { label: myprofileLabel.menu.premium, icon: Star },
  { label: myprofileLabel.menu.footprints, icon: Clock },
  { label: myprofileLabel.menu.likesSent, icon: Heart },
  { label: myprofileLabel.menu.help, icon: CircleHelp },
  {
    label: myprofileLabel.menu.settings,
    icon: Settings,
    onPress: () => router.push("/settings"),
  },
];

// マイページ。上にプロフィールのカード、下にメニューを並べる
export function MyprofilePage() {
  const { data: profile, error, isPending } = useQuery(myProfileQueryOptions());
  if (isPending) return <LoadingScreen />;
  if (error) {
    return (
      <AppText className="py-16 text-center text-sm text-error">
        {error.message}
      </AppText>
    );
  }
  // プロフィールが消えていたら、作成画面へ
  if (profile === null) return <Redirect href="/signup/profile" />;

  const [year, month, day] = profile.birthdate.split("-").map(Number);
  const mainImage = profile.images[0]?.url ?? getDummyImage(profile.id);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-4 px-4 py-6"
    >
      <Card className="gap-0 border-0 p-5 shadow-none">
        <View className="flex-row items-center gap-4">
          <AppImage source={mainImage} className="size-20 rounded-full" />
          <View className="min-w-0 flex-1">
            <AppText className="text-lg font-bold" numberOfLines={1}>
              {profile.nickname}
            </AppText>
            <AppText className="mt-1 text-sm text-muted-foreground">
              {calculateAge(year, month, day)}歳 ・{" "}
              {getPrefectureName(profile.prefectureCode)}
            </AppText>
          </View>
          <Button
            size="sm"
            className="h-8 rounded-full px-3"
            onPress={() => router.push("/myprofile-edit")}
          >
            <Icon as={Pencil} className="size-3.5 text-primary-foreground" />
            <Text className="text-sm">編集</Text>
          </Button>
        </View>
        {profile.bio && (
          <AppText
            className="mt-4 text-sm text-muted-foreground"
            numberOfLines={2}
          >
            {profile.bio}
          </AppText>
        )}

        <View className="mt-5 rounded-2xl bg-muted/50 px-4 py-3">
          <View className="flex-row items-center justify-between">
            <AppText className="text-sm text-muted-foreground">
              {myprofileLabel.completion}
            </AppText>
            <AppText className="text-sm font-bold text-primary">
              {DUMMY_COMPLETION}%
            </AppText>
          </View>
          <Progress value={DUMMY_COMPLETION} className="mt-2 bg-muted" />
        </View>

        <View className="mt-3 flex-row gap-2">
          {stats.map(({ label, icon, value, large }) => (
            <View
              key={label}
              className="flex-1 items-center gap-1 rounded-2xl bg-muted/50 px-2 py-3"
            >
              <View className="flex-row items-center gap-1">
                <Icon as={icon} className="size-3.5 text-muted-foreground" />
                <AppText className="text-xs text-muted-foreground">
                  {label}
                </AppText>
              </View>
              <AppText
                className={large ? "text-xl font-bold" : "text-base font-bold"}
              >
                {value}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card className="gap-0 overflow-hidden border-0 py-0 shadow-none">
        {menuItems.map(({ label, icon, onPress }, i) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={onPress}
            className={cn(
              "flex-row items-center gap-3 px-5 py-3",
              i > 0 && "border-t border-border",
            )}
          >
            <View className="size-9 items-center justify-center rounded-xl bg-muted/50">
              <Icon as={icon} className="size-5 text-foreground" />
            </View>
            <AppText className="flex-1 text-base">{label}</AppText>
            <Icon as={ChevronRight} className="size-5 text-muted-foreground" />
          </Pressable>
        ))}
      </Card>
    </ScrollView>
  );
}
