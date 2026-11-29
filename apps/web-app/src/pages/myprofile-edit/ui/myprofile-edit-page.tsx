import { Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useMyProfile } from "@/entities/profile";
import {
  ProfileImageSlider,
  useDeleteProfileImage,
  useUploadProfileImage,
} from "@/features/edit-profile-images";
import { usePreviewUrl } from "@/shared/lib/use-preview-url";
import { Button } from "@/shared/ui/button";
import { LoadingScreen } from "@/shared/ui/loading-screen";

// プロフィール編集。今は写真の欄だけ（追加すると、すぐアップロードする）
export function MyprofileEditPage() {
  const { data: profile, error, isPending } = useMyProfile();
  const upload = useUploadProfileImage();
  const remove = useDeleteProfileImage();
  // 楽観的UI。送っている最中のファイル（upload.variables）を、届く前から見せる
  const previewUrl = usePreviewUrl(
    upload.isPending ? upload.variables : undefined,
  );
  if (isPending) return <LoadingScreen />;
  if (error) throw error;
  if (profile === null) return <Navigate to="/signup/profile" />;

  return (
    <main className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/myprofile" aria-label="戻る">
            <ArrowLeft className="size-6" />
          </Link>
        </Button>
        <h1 className="font-bold">プロフィール編集</h1>
      </header>
      <section className="px-4 py-6">
        <h2 className="text-sm font-bold text-muted-foreground">
          プロフィール写真
        </h2>
        <div className="mt-3">
          <ProfileImageSlider
            images={profile.images}
            onAdd={(file) => upload.mutate(file)}
            onDelete={(id) => remove.mutate(id)}
            isUploading={upload.isPending}
            previewUrl={previewUrl}
            deletingId={remove.isPending ? remove.variables : undefined}
          />
          {/* 追加か削除のどちらかで失敗したら、その message を出す */}
          {(upload.error ?? remove.error) && (
            <p className="mt-2 text-sm text-error">
              {(upload.error ?? remove.error)?.message}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
