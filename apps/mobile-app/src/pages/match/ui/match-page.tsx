import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Heart, MessageCircle, Sparkles } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { getDummyImage, myProfileQueryOptions } from "@/entities/profile";
import { AppImage } from "@/shared/ui/app-image";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

// マッチしたときに、全画面で出す。相手の id・名前・写真は URL のパラメータで受け取る（写真がなければダミー）
export function MatchPage() {
  const { partnerId, partnerName, partnerImageUrl } = useLocalSearchParams<{
    partnerId: string;
    partnerName: string;
    partnerImageUrl?: string;
  }>();
  const { data: me } = useQuery(myProfileQueryOptions());
  const myImageUrl = me
    ? (me.images[0]?.url ?? getDummyImage(me.id))
    : undefined;

  return (
    <View className="flex-1 items-center justify-center bg-stone-900 px-8">
      <View className="flex-row items-center gap-2">
        <Icon as={Sparkles} className="size-5 text-amber-400" />
        <AppText className="text-sm tracking-widest text-amber-400">
          IT'S A MATCH
        </AppText>
        <Icon as={Sparkles} className="size-5 text-amber-400" />
      </View>

      {/* 自分と相手の写真を並べ、間にハートを重ねる */}
      <View className="mt-6 flex-row items-center">
        {myImageUrl && (
          <AppImage
            source={myImageUrl}
            className="size-32 rounded-full border-4 border-amber-400"
          />
        )}
        <AppImage
          source={partnerImageUrl ?? getDummyImage(Number(partnerId))}
          className="-ml-4 size-32 rounded-full border-4 border-amber-400"
        />
        <View className="absolute inset-0 items-center justify-center">
          <View className="size-11 items-center justify-center rounded-full bg-primary">
            <Icon as={Heart} className="size-5 text-white" fill="white" />
          </View>
        </View>
      </View>

      <AppText className="mt-8 text-2xl font-bold text-white">
        マッチングが成立しました！
      </AppText>
      <AppText className="mt-2 text-white/80">
        {partnerName}さんとマッチしました
      </AppText>

      <View className="mt-8 flex-row items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-4">
        <Icon as={MessageCircle} className="size-5 text-amber-400" />
        <AppText className="flex-1 text-sm text-white/80">
          60分以内に最初のメッセージを送ると、トークが長続きする傾向があります
        </AppText>
      </View>

      <Button
        size="lg"
        className="mt-10 h-14 w-full rounded-2xl"
        onPress={() => router.replace("/messages")}
      >
        <Text className="text-base">メッセージを送る</Text>
      </Button>
      <Pressable onPress={() => router.back()} className="mt-6">
        <AppText className="text-white/70">閉じる</AppText>
      </Pressable>
    </View>
  );
}
