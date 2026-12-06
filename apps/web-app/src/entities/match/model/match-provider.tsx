import { createContext, type ReactNode, useContext, useState } from "react";
import { MatchScreen } from "../ui/match-screen";

// マッチの画面に出す、自分と相手の情報
type MatchInfo = {
  myImageUrl: string;
  partnerName: string;
  partnerImageUrl: string;
};

const MatchContext = createContext<{
  showMatch: (info: MatchInfo) => void;
} | null>(null);

// マッチの画面を、ページの外側で出す。押したボタンや一覧の行が消えても閉じない
export function MatchProvider({ children }: { children: ReactNode }) {
  const [match, setMatch] = useState<MatchInfo | null>(null);

  return (
    <MatchContext.Provider value={{ showMatch: setMatch }}>
      {children}
      {match && <MatchScreen {...match} onClose={() => setMatch(null)} />}
    </MatchContext.Provider>
  );
}

// マッチの画面を開く
export function useMatch() {
  const value = useContext(MatchContext);
  if (value === null) {
    throw new Error("useMatch は MatchProvider の中で使う");
  }
  return value;
}
