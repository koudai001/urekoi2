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
  profileImage: {
    profile: r.one.profile({
      from: r.profileImage.profileId,
      to: r.profile.id,
    }),
  },
}));
