import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

// db.query の with で、つながったテーブルも一緒に読むための定義
export const relations = defineRelations(schema, (r) => ({
  profile: {
    images: r.many.profileImage({
      from: r.profile.id,
      to: r.profileImage.profileId,
    }),
  },
  like: {
    // いいねを送った人のプロフィール（like.fromUserId = profile.userId）
    senderProfile: r.one.profile({
      from: r.like.fromUserId,
      to: r.profile.userId,
      optional: false,
    }),
    // いいね返し（送り手と受け手が逆のいいね）
    likeBack: r.one.like({
      from: [r.like.fromUserId, r.like.toUserId],
      to: [r.like.toUserId, r.like.fromUserId],
    }),
  },
  userMatch: {
    // 相手のプロフィール（user_match.partnerUserId = profile.userId）
    partnerProfile: r.one.profile({
      from: r.userMatch.partnerUserId,
      to: r.profile.userId,
      optional: false,
    }),
  },
  profileImage: {
    profile: r.one.profile({
      from: r.profileImage.profileId,
      to: r.profile.id,
    }),
  },
}));
