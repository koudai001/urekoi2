// TanStack Query のキャッシュキー
export const queryKeys = {
  myprofile: ["myprofile"] as const,
  profile: (id: number) => ["profile", id] as const,
  search: ["search"] as const,
  receivedLikes: ["likes", "received"] as const,
  matches: ["matches"] as const,
  messages: (matchId: number) => ["messages", matchId] as const,
};
