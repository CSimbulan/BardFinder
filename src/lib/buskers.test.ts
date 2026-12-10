import { describe, expect, it } from "vitest";
import { performingSchema, spottedSchema, timeLeft, tipSiteName, tipUrl } from "./buskers";
import { normaliseFriendCode, pairKey } from "./friends";

describe("tip links", () => {
  it("accepts links on the tip sites, made into https", () => {
    expect(tipUrl("ko-fi.com/maria")).toBe("https://ko-fi.com/maria");
    expect(tipUrl("https://www.paypal.me/maria")).toBe("https://paypal.me/maria");
    expect(tipUrl("http://paypal.com/paypalme/maria")).toBe("https://paypal.com/paypalme/maria");
    expect(tipUrl(" linktr.ee/jazztrio ")).toBe("https://linktr.ee/jazztrio");
    expect(tipUrl("https://account.venmo.com/u/maria")).toBe("https://account.venmo.com/u/maria");
    expect(tipUrl("https://cash.app/$maria")).toBe("https://cash.app/$maria");
    expect(tipSiteName("https://buymeacoffee.com/maria")).toBe("Buy Me a Coffee");
  });

  it("refuses other sites, look-alikes, home pages and odd URLs", () => {
    expect(tipUrl("https://example.com/maria")).toBeNull();
    expect(tipUrl("https://ko-fi.com.evil.example/maria")).toBeNull();
    expect(tipUrl("https://evilko-fi.com/maria")).toBeNull();
    expect(tipUrl("https://paypal.com/signin")).toBeNull();
    expect(tipUrl("https://ko-fi.com/")).toBeNull();
    expect(tipUrl("javascript:alert(1)")).toBeNull();
    expect(tipUrl("https://user:pw@ko-fi.com/maria")).toBeNull();
    expect(tipUrl("maria@example.com")).toBeNull();
    expect(tipUrl("")).toBeNull();
  });
});

describe("busker pin rules", () => {
  const here = { latitude: 43.6532, longitude: -79.3832, accuracy: 20 };

  it("checks a performing pin", () => {
    const ok = performingSchema.parse({
      ...here,
      name: " Maria ",
      genre: "jazz",
      tipLink: "ko-fi.com/maria",
      hours: 2,
    });
    expect(ok).toMatchObject({
      name: "Maria",
      tipLink: "https://ko-fi.com/maria",
      description: null,
    });
    const fail = (input: object) =>
      performingSchema.safeParse({ ...here, name: "Maria", genre: "jazz", hours: 2, ...input })
        .error?.issues[0]?.message;
    expect(fail({ name: " " })).toBe("Enter your name or stage name");
    expect(fail({ hours: 5 })).toBe("Pick 1 to 4 hours");
    expect(fail({ tipLink: "example.com/me" })).toMatch(/^Use a PayPal\.me, Ko-fi/);
    expect(fail({ latitude: 45.5 })).toBe("BardFinder only covers Toronto for now");
    expect(fail({ accuracy: 500 })).toMatch(/isn't accurate enough/);
    expect(fail({ genre: "polka" })).toBe("Pick a genre from the list");
  });

  it("checks a spotted pin", () => {
    expect(spottedSchema.parse({ ...here, genre: "other" }).genre).toBe("other");
  });

  it("says how long a pin has left", () => {
    const now = new Date("2026-12-09T20:00:00Z");
    expect(timeLeft(new Date("2026-12-09T20:45:00Z"), now)).toBe("45 min left");
    expect(timeLeft(new Date("2026-12-09T22:00:00Z"), now)).toBe("2 h left");
    expect(timeLeft(new Date("2026-12-09T21:20:00Z"), now)).toBe("1 h 20 min left");
    expect(timeLeft(new Date("2026-12-09T19:00:00Z"), now)).toBe("1 min left");
  });
});

describe("friend codes", () => {
  it("reads codes as people type them", () => {
    expect(normaliseFriendCode("abc 234")).toBe("ABC234");
    expect(normaliseFriendCode("ABC-234")).toBe("ABC234");
    expect(normaliseFriendCode("ABC23")).toBeNull();
    expect(normaliseFriendCode("ABC10O")).toBeNull();
  });

  it("gives a pair one key whoever asked", () => {
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
  });
});
