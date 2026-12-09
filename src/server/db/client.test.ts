import { describe, expect, it } from "vitest";
import { withVerifiedSsl } from "./client";

describe("withVerifiedSsl", () => {
  it("asks for verify-full where Neon's string says require", () => {
    expect(
      withVerifiedSsl(
        "postgresql://u:p@ep-x.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
      ),
    ).toBe(
      "postgresql://u:p@ep-x.aws.neon.tech/neondb?sslmode=verify-full&channel_binding=require",
    );
    expect(withVerifiedSsl("postgresql://u:p@h/db?a=1&sslmode=require")).toBe(
      "postgresql://u:p@h/db?a=1&sslmode=verify-full",
    );
  });

  it("leaves other strings alone", () => {
    for (const url of [
      "postgresql://postgres:local-only@127.0.0.1:5432/bardfinder",
      "postgresql://u:p@h/db?sslmode=disable",
      "postgresql://u:p@h/db?sslmode=verify-full",
      "postgresql://u:p@h/db?sslmode=required",
    ]) {
      expect(withVerifiedSsl(url)).toBe(url);
    }
  });
});
