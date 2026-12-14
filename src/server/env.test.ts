import { describe, expect, it } from "vitest";
import { contactEmail } from "./env";

describe("contactEmail", () => {
  it("uses CONTACT_EMAIL when it's set", () => {
    expect(contactEmail({ CONTACT_EMAIL: " help@bard.example " })).toBe("help@bard.example");
  });

  it("falls back to the site's privacy address, never a placeholder", () => {
    expect(contactEmail({})).toBe("privacy@bard.website");
    expect(contactEmail({ CONTACT_EMAIL: "  " })).toBe("privacy@bard.website");
  });
});
