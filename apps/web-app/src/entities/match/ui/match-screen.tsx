import { Link } from "@tanstack/react-router";
import { Heart, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/shared/ui/button";

// マッチしたときに、画面全体に重ねて出す
export function MatchScreen({
  myImageUrl,
  partnerImageUrl,
  partnerName,
  onClose,
}: {
  myImageUrl: string;
  partnerImageUrl: string;
  partnerName: string;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="マッチング成立"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-stone-900 to-rose-950 px-8 text-white"
    >
      <p className="flex items-center gap-2 text-sm tracking-widest text-amber-400">
        <Sparkles className="size-5" /> IT'S A MATCH{" "}
        <Sparkles className="size-5" />
      </p>

      {/* 自分と相手の写真を並べ、間にハートを重ねる */}
      <div className="relative mt-6 flex">
        <img
          src={myImageUrl}
          alt=""
          className="size-32 rounded-full border-4 border-amber-400 object-cover"
        />
        <img
          src={partnerImageUrl}
          alt=""
          className="-ml-4 size-32 rounded-full border-4 border-amber-400 object-cover"
        />
        <span className="absolute top-1/2 left-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary">
          <Heart className="size-5 fill-white text-white" />
        </span>
      </div>

      <h2 className="mt-8 text-2xl font-bold">マッチングが成立しました！</h2>
      <p className="mt-2 text-white/80">{partnerName}さんとマッチしました</p>

      <p className="mt-8 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-sm text-white/80">
        <MessageCircle className="size-5 shrink-0 text-amber-400" />
        60分以内に最初のメッセージを送ると、トークが長続きする傾向があります
      </p>

      <Button
        size="lg"
        className="mt-10 h-14 w-full rounded-2xl text-base"
        asChild
      >
        <Link to="/messages" onClick={onClose}>
          メッセージを送る
        </Link>
      </Button>
      <button
        type="button"
        onClick={onClose}
        className="mt-6 cursor-pointer text-white/70"
      >
        閉じる
      </button>
    </div>
  );
}
