const DAY_MS = 24 * 60 * 60 * 1000;

// 一覧に出す時刻。今日なら「19:06」、昨日なら「昨日」、6日前までなら「3日前」など、それより前なら「9月9日」
export function formatListTime(date: Date, now: Date = new Date()): string {
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
  if (days <= 0) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  if (days === 1) return "昨日";
  if (days < 7) return `${days}日前`;
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

// その日の 0 時（ブラウザの時刻で）
function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}
