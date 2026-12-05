import { fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MatchProvider, useMatch } from "./match-provider";

// テストではルーターを用意しないので、Link はただの <a> にする
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, ...props }: { to: string } & ComponentProps<"a">) => (
    <a href={to} {...props} />
  ),
}));

const info = {
  myImageUrl: "/me.webp",
  partnerName: "花子",
  partnerImageUrl: "/hanako.webp",
};

// showMatch を呼ぶボタン。押すと自分は画面から消える（ありがとうを押した行が消えるのと同じ）
function ThanksRow() {
  const { showMatch } = useMatch();
  const [shown, setShown] = useState(true);
  if (!shown) return null;
  return (
    <button
      type="button"
      onClick={() => {
        showMatch(info);
        setShown(false);
      }}
    >
      ありがとう
    </button>
  );
}

function renderWithProvider() {
  render(
    <MatchProvider>
      <ThanksRow />
    </MatchProvider>,
  );
}

describe("MatchProvider", () => {
  it("showMatch を呼ぶと、マッチの画面が出る", () => {
    renderWithProvider();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ありがとう" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("花子さんとマッチしました")).toBeInTheDocument();
  });

  it("閉じるを押すと、マッチの画面が消える", () => {
    renderWithProvider();
    fireEvent.click(screen.getByRole("button", { name: "ありがとう" }));

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("呼んだボタンが消えても、マッチの画面は出たまま", () => {
    renderWithProvider();

    fireEvent.click(screen.getByRole("button", { name: "ありがとう" }));

    expect(
      screen.queryByRole("button", { name: "ありがとう" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Provider の外で useMatch を使うとエラーになる", () => {
    // React が出すエラーのログを止める
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<ThanksRow />)).toThrow(
      "useMatch は MatchProvider の中で使う",
    );
  });
});
