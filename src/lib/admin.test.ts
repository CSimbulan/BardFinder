import { describe, expect, it } from "vitest";
import { adminPath, isAdminKind, looksLikeEmail, maskEmail } from "./admin";

describe("admin helpers", () => {
  it("hides most of an email", () => {
    expect(maskEmail("nova@example.com")).toBe("n•••@example.com");
    expect(maskEmail("a@b.ca")).toBe("a•••@b.ca");
    expect(maskEmail("broken")).toBe("•••");
  });

  it("only treats a whole address as an email", () => {
    expect(looksLikeEmail("nova@example.com")).toBe(true);
    expect(looksLikeEmail("nova@")).toBe(false);
    expect(looksLikeEmail("gmail")).toBe(false);
    expect(looksLikeEmail("@gmail.com")).toBe(false);
  });

  it("knows its kinds and pages", () => {
    expect(isAdminKind("venue")).toBe(true);
    expect(isAdminKind("user")).toBe(false);
    expect(adminPath("show", "a b")).toBe("/admin/show/a%20b");
  });
});
