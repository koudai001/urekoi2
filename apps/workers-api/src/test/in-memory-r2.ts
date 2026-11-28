import type { R2Bucket } from "@cloudflare/workers-types";

type Stored = { data: Uint8Array; contentType?: string };

export interface InMemoryR2Bucket extends R2Bucket {
  readonly store: Map<string, Stored>;
}

// Map に保存するだけの偽の R2（テスト用）。put / get / delete だけ持つ
export function createInMemoryR2(): InMemoryR2Bucket {
  const store = new Map<string, Stored>();

  return {
    store,
    async put(
      key: string,
      value: ArrayBuffer | Uint8Array,
      options?: { httpMetadata?: { contentType?: string } },
    ) {
      store.set(key, {
        data: new Uint8Array(value),
        contentType: options?.httpMetadata?.contentType,
      });
      return null;
    },
    async get(key: string) {
      const entry = store.get(key);
      if (entry === undefined) return null;
      return {
        body: new Response(entry.data).body,
        httpMetadata: { contentType: entry.contentType },
      };
    },
    async delete(key: string) {
      store.delete(key);
    },
  } as unknown as InMemoryR2Bucket;
}
