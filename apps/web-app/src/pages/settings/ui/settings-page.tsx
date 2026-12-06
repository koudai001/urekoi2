import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { LogoutButton } from "@/features/logout";
import { Button } from "@/shared/ui/button";

// 設定。見出しごとに行を並べる
export function SettingsPage() {
  return (
    <main className="flex min-h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 px-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/myprofile" aria-label="戻る">
            <ArrowLeft className="size-6" />
          </Link>
        </Button>
        <h1 className="font-bold">設定</h1>
      </header>
      <SettingsSection
        title="アカウント"
        items={["ニックネームの変更", "メールアドレス登録"]}
      />
      <SettingsSection title="熟恋について" items={["ヘルプ", "利用規約"]}>
        <LogoutButton />
        <SettingsRow label="退会" />
      </SettingsSection>
    </main>
  );
}

// 灰色の見出しと、その下の行
function SettingsSection({
  title,
  items,
  children,
}: {
  title: string;
  items: string[];
  children?: ReactNode;
}) {
  return (
    <section>
      <h2 className="px-4 pt-6 pb-2 text-sm text-muted-foreground">{title}</h2>
      {items.map((label) => (
        <SettingsRow key={label} label={label} />
      ))}
      {children}
    </section>
  );
}

// 1行分。まだ機能がないので、押しても何もしない
function SettingsRow({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="flex w-full cursor-pointer items-center border-b border-border/50 px-4 py-4 text-left"
    >
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted-foreground" />
    </button>
  );
}
