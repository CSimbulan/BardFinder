import { describe, expect, it } from "vitest";
import {
  admit,
  doorCount,
  findGuests,
  type Guest,
  makeTicketCode,
  spotsLeft,
  ticketFromQr,
  ticketQrText,
} from "./tickets";

const guests: Guest[] = [
  { code: "aaaabbbbcccc", name: "Maya", usedAt: null },
  { code: "ddddeeeeffff", name: "Bo", usedAt: "2026-12-18T01:42:00.000Z" },
];

describe("tickets", () => {
  it("are 12-character secrets carried in the QR code", () => {
    const code = makeTicketCode(new Uint8Array(Array.from({ length: 12 }, (_, i) => i * 7)));
    expect(code).toHaveLength(12);
    expect(ticketFromQr(ticketQrText(code))).toBe(code);
    expect(ticketFromQr("https://example.com")).toBeNull();
    expect(ticketFromQr("bft:short")).toBeNull();
  });

  it("let a guest in once, say when a ticket was already used, and refuse strangers", () => {
    const now = "2026-12-18T02:00:00.000Z";
    const first = admit(guests, ticketQrText("aaaabbbbcccc"), now);
    expect(first.result).toEqual({ kind: "welcome", name: "Maya" });
    expect(first.guests[0]!.usedAt).toBe(now);
    expect(admit(first.guests, ticketQrText("aaaabbbbcccc"), now).result).toEqual({
      kind: "used",
      name: "Maya",
      at: now,
    });
    expect(admit(guests, ticketQrText("zzzzzzzzzzzz"), now).result).toEqual({ kind: "unknown" });
    expect(admit(guests, "garbage", now).result).toEqual({ kind: "unreadable" });
    // Typed in by hand (the name search lets them in by code too).
    expect(admit(guests, "aaaabbbbcccc", now).result.kind).toBe("welcome");
  });

  it("find guests by name and count who's in", () => {
    expect(findGuests(guests, "ma").map((g) => g.name)).toEqual(["Maya"]);
    expect(findGuests(guests, "").map((g) => g.name)).toEqual(["Bo", "Maya"]);
    expect(doorCount(guests)).toBe("In 1 of 2");
  });

  it("count spots left", () => {
    expect(spotsLeft(40, 38)).toBe(2);
    expect(spotsLeft(40, 45)).toBe(0);
    expect(spotsLeft(null, 3)).toBeNull();
  });
});
