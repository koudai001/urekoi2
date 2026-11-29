import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/query-keys";
import { fetchMyProfile } from "./fetch-my-profile";

// 自分のプロフィール。認証ガードが同じキーで先に読むので、通常はキャッシュから返る
export function useMyProfile() {
  return useQuery({ queryKey: queryKeys.myprofile, queryFn: fetchMyProfile });
}
