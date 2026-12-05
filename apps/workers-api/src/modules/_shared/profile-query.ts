// プロフィールと一緒に、写真を並び順（先頭がメイン）で読む
export const withImages = {
  images: { orderBy: { sortOrder: "asc" } },
} as const;
