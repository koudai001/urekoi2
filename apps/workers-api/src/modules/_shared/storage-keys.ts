// R2 のキーを1か所で組み立てる（名前は ID だけで作り、表示名は入れない）
export const storageKeys = {
  // 例: profiles/12/images/3f2a9c1e-....webp
  profileImage: (args: { profileId: number; imageId: string; ext: string }) =>
    `profiles/${args.profileId}/images/${args.imageId}.${args.ext}`,
};

// 配信用の URL（本番は https://img.urekoi.com/<key>）
export const imageUrl = (baseUrl: string, key: string) => `${baseUrl}/${key}`;
