import { Link, Navigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useMyProfile } from "@/entities/profile";
import { ProfileImageSlider } from "@/features/edit-profile-images";
import { Button } from "@/shared/ui/button";
import { LoadingScreen } from "@/shared/ui/loading-screen";

// プロフィール編集。今は写真の欄だけ
export function MyprofileEditPage() {
  const { data: profile, error, isPending } = useMyProfile();
  if (isPending) return <LoadingScreen />;
  if (error) throw error;
  if (profile === null) return <Navigate to="/signup/profile" />;

  return (
    <main className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/myprofile" aria-label="戻る">
            <ChevronLeft />
          </Link>
        </Button>
        <h1 className="font-bold">プロフィール編集</h1>
      </header>
      <section className="px-4 py-6">
        <h2 className="text-sm font-bold text-muted-foreground">
          プロフィール写真
        </h2>
        <div className="mt-3">
          <ProfileImageSlider images={profile.images} />
        </div>
      </section>
    </main>
  );
}
