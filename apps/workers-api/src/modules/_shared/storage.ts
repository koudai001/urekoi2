import type { R2Bucket } from "@cloudflare/workers-types";

// 同じキーの中身は書き換えないので、CDN とブラウザに1年キャッシュさせる
const CACHE_CONTROL = "public, max-age=31536000, immutable";

// R2 にファイルを置く（contentType は、返すときの Content-Type になる）
export async function putObject(
  r2: R2Bucket,
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string,
) {
  await r2.put(key, data, {
    httpMetadata: { contentType, cacheControl: CACHE_CONTROL },
  });
}

// R2 からファイルを読む。なければ undefined
export async function getObject(r2: R2Bucket, key: string) {
  const object = await r2.get(key);
  if (object === null) return undefined;
  return {
    body: object.body,
    contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
  };
}
