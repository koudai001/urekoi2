import { describe, expect, it } from "vitest";
import { formatListTime } from "./format-time";

// 端末のタイムゾーンに左右されないよう、日時は端末の時刻で作る
const at = (month: number, day: number, hour = 0, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute);

describe("formatListTime", () => {
  const now = at(12, 10, 12, 0);

  it("今日 → 時:分（0 埋め）", () => {
    expect(formatListTime(at(12, 10, 9, 5), now)).toBe("09:05");
  });

  it("昨日 → 「昨日」", () => {
    expect(formatListTime(at(12, 9, 18, 0), now)).toBe("昨日");
  });

  it("日付で数える（昨日の 23 時は、今日の 1 時から見ても「昨日」）", () => {
    expect(formatListTime(at(12, 9, 23, 0), at(12, 10, 1, 0))).toBe("昨日");
  });

  it("2〜6日前 → 「N日前」", () => {
    expect(formatListTime(at(12, 8), now)).toBe("2日前");
    expect(formatListTime(at(12, 4), now)).toBe("6日前");
  });

  it("7日以上前 → 「M月D日」", () => {
    expect(formatListTime(at(12, 3), now)).toBe("12月3日");
    expect(formatListTime(at(9, 9), now)).toBe("9月9日");
  });
});
