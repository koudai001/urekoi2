import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, Navigate } from "@tanstack/react-router";
import { getPrefectureName } from "@urekoi/core";
import { calculateAge } from "@urekoi/core/domain/profile";
import * as myprofileLabel from "@urekoi/core/labels/myprofile";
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
} from "lucide-react";
import { getDummyImage, myProfileQueryOptions } from "@/entities/profile";
import { Button } from "@/shared/ui/button";
import { Progress } from "@/shared/ui/progress";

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
  to?: "/myprofile/settings";
}[] = [
  { label: myprofileLabel.menu.premium, icon: Star },
  { label: myprofileLabel.menu.footprints, icon: Clock },
  { label: myprofileLabel.menu.likesSent, icon: Heart },
  { label: myprofileLabel.menu.help, icon: CircleHelp },
  {
    label: myprofileLabel.menu.settings,
    icon: Settings,
    to: "/myprofile/settings",
  },
];

// マイページ。上にプロフィールのカード、下にメニューを並べる
export function MyprofilePage() {
  const { data: profile } = useSuspenseQuery(myProfileQueryOptions());
  // プロフィールが消えていたら、ガードと同じく作成画面へ
  if (profile === null) return <Navigate to="/signup/profile" />;

  const [year, month, day] = profile.birthdate.split("-").map(Number);
  const mainImage = profile.images[0]?.url ?? getDummyImage(profile.id);

  return (
    <main className="px-4 py-6">
      <section className="rounded-3xl border border-border/50 bg-background p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <img
            src={mainImage}
            alt=""
            className="size-24 shrink-0 rounded-full object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-bold">{profile.nickname}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {calculateAge(year, month, day)}歳 ・{" "}
              {getPrefectureName(profile.prefectureCode)}
            </p>
          </div>
          <Button size="sm" className="rounded-full" asChild>
            <Link to="/myprofile/edit">
              <Pencil /> 編集
            </Link>
          </Button>
        </div>
        {profile.bio && (
          <p className="mt-4 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">
            {profile.bio}
          </p>
        )}

        <div className="mt-5 rounded-2xl bg-muted/50 px-4 py-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {myprofileLabel.completion}
            </span>
            <span className="font-bold text-primary">{DUMMY_COMPLETION}%</span>
          </div>
          <Progress value={DUMMY_COMPLETION} className="mt-2 bg-muted" />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {stats.map(({ label, icon: Icon, value, large }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-1 rounded-2xl bg-muted/50 px-2 py-3"
            >
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Icon className="size-3.5" /> {label}
              </span>
              <span
                className={large ? "text-2xl font-bold" : "text-lg font-bold"}
              >
                {value}
              </span>
            </div>
          ))}
        </div>
      </section>

      <ul className="mt-4 divide-y divide-border/50 overflow-hidden rounded-3xl border border-border/50 shadow-sm">
        {menuItems.map(({ label, icon: Icon, to }) => {
          const className =
            "flex w-full items-center gap-4 px-5 py-4 text-left";
          const content = (
            <>
              <span className="flex size-10 items-center justify-center rounded-xl bg-muted/50">
                <Icon className="size-5" />
              </span>
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </>
          );
          // 行き先がある項目だけリンクにする。ほかはまだ機能がない
          return (
            <li key={label}>
              {to ? (
                <Link to={to} className={className}>
                  {content}
                </Link>
              ) : (
                <button type="button" className={className}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
