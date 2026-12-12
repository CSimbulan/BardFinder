import { describe, expect, it } from "vitest";
import { type HostedShow, hostRecord, isShowCode, makeShowCode } from "./hosting";

const now = new Date("2027-03-01T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

const show = (changes: Partial<HostedShow> = {}): HostedShow => ({
  startsAt: daysAgo(10),
  status: "ACTIVE",
  cancelledAt: null,
  people: 20,
  ups: 10,
  downs: 0,
  upheldReports: 0,
  lastUpheldAt: null,
  ...changes,
});

describe("show codes", () => {
  it("are short, unambiguous and always have a digit", () => {
    for (let i = 0; i < 200; i++) {
      const code = makeShowCode();
      expect(code).toMatch(/^[23456789bcdfghjkmnpqrstvwxyz]{4}$/);
      expect(code).toMatch(/\d/);
      expect(isShowCode(code)).toBe(true);
    }
    expect(makeShowCode(6)).toHaveLength(6);
    expect(isShowCode("maya")).toBe(false);
    expect(isShowCode("k7q3")).toBe(true);
    expect(isShowCode("k0q3")).toBe(false);
    expect(isShowCode("discover")).toBe(false);
  });
});

describe("the trust ladder", () => {
  it("starts new, and trusts a host after 3 good shows", () => {
    expect(hostRecord([], null, now).level).toBe("NEW");
    expect(hostRecord([show(), show()], null, now).level).toBe("NEW");
    expect(hostRecord([show(), show(), show()], null, now)).toMatchObject({
      level: "TRUSTED",
      goodShows: 3,
      people: 60,
    });
  });

  it("only counts shows that happened, with 5+ people and no upheld report", () => {
    const record = hostRecord(
      [
        show(),
        show(),
        show({ people: 4 }),
        show({ startsAt: new Date(now.getTime() + 86_400_000) }),
        show({ upheldReports: 1, lastUpheldAt: daysAgo(200) }),
        show({ status: "CANCELLED", cancelledAt: daysAgo(30), startsAt: daysAgo(20) }),
      ],
      null,
      now,
    );
    expect(record.goodShows).toBe(2);
    expect(record.level).toBe("NEW");
  });

  it("drops trust on a recent upheld report, 2 late cancels, or mostly thumbs down", () => {
    const three = [show(), show(), show()];
    const reported = show({
      status: "ACTIVE",
      upheldReports: 1,
      lastUpheldAt: daysAgo(5),
    });
    expect(hostRecord([...three, reported], null, now).level).toBe("NEW");
    const late = show({ status: "CANCELLED", startsAt: daysAgo(3), cancelledAt: daysAgo(3.5) });
    expect(hostRecord([...three, late], null, now).level).toBe("TRUSTED");
    expect(hostRecord([...three, late, late], null, now)).toMatchObject({
      level: "NEW",
      lateCancels: 2,
    });
    const booed = three.map((s) => ({ ...s, ups: 0, downs: 3 }));
    expect(hostRecord(booed, null, now).level).toBe("NEW");
  });

  it("offers the stamp after 5 good shows over 2 months, 75 people and 90% thumbs up", () => {
    const five = [70, 50, 40, 20, 10].map((d) => show({ startsAt: daysAgo(d), people: 16 }));
    expect(hostRecord(five, null, now).readyForStamp).toBe(true);
    expect(hostRecord(five.slice(0, 4), null, now).readyForStamp).toBe(false);
    const recent = [40, 30, 20, 15, 10].map((d) => show({ startsAt: daysAgo(d), people: 16 }));
    expect(hostRecord(recent, null, now).readyForStamp).toBe(false);
    const small = five.map((s) => ({ ...s, people: 10 }));
    expect(hostRecord(small, null, now).readyForStamp).toBe(false);
    const mixed = five.map((s) => ({ ...s, ups: 8, downs: 2 }));
    expect(hostRecord(mixed, null, now).readyForStamp).toBe(false);
    expect(hostRecord(five, daysAgo(1), now)).toMatchObject({
      level: "APPROVED",
      readyForStamp: false,
    });
  });
});
