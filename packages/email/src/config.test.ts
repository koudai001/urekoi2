import { describe, expect, it } from "vitest";
import { getEmailConfig } from "./config";

const FROM = "熟恋 <no-reply@urekoi.com>";

describe("getEmailConfig", () => {
  describe("設定が足りないときは、起動時に止める", () => {
    it("smtp なのに SMTP_HOST がなければ、エラー", () => {
      expect(() =>
        getEmailConfig({
          EMAIL_PROVIDER: "smtp",
          EMAIL_FROM: FROM,
          SMTP_PORT: "1800",
        }),
      ).toThrow("メールの設定が不正です");
    });

    it("cloudflare なのに env.EMAIL がなければ、エラー", () => {
      expect(() =>
        getEmailConfig({ EMAIL_PROVIDER: "cloudflare", EMAIL_FROM: FROM }),
      ).toThrow("send_email binding（env.EMAIL）が必要です");
    });

    it("EMAIL_PROVIDER が smtp でも cloudflare でもなければ、エラー", () => {
      expect(() =>
        getEmailConfig({ EMAIL_PROVIDER: "resend", EMAIL_FROM: FROM }),
      ).toThrow("メールの設定が不正です");
    });
  });

  describe("SMTP_PORT", () => {
    it("文字列で届いても、数に直る", () => {
      const config = getEmailConfig({
        EMAIL_PROVIDER: "smtp",
        EMAIL_FROM: FROM,
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "1800",
      });

      expect(config.provider === "smtp" && config.smtp.port).toBe(1800);
    });

    it("数でなければ、エラー", () => {
      expect(() =>
        getEmailConfig({
          EMAIL_PROVIDER: "smtp",
          EMAIL_FROM: FROM,
          SMTP_HOST: "127.0.0.1",
          SMTP_PORT: "abc",
        }),
      ).toThrow("メールの設定が不正です");
    });
  });

  describe("EMAIL_FROM", () => {
    it("改行が入っていれば、エラー（メールのヘッダーを書き換えられないように）", () => {
      expect(() =>
        getEmailConfig({
          EMAIL_PROVIDER: "smtp",
          EMAIL_FROM: "熟恋 <no-reply@urekoi.com>\r\nBcc: a@example.com",
          SMTP_HOST: "127.0.0.1",
          SMTP_PORT: "1800",
        }),
      ).toThrow("メールの設定が不正です");
    });
  });
});
