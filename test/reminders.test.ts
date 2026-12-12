import { describe, expect, it } from "vitest";
import { recordSignIn } from "../src/server/auth/accounts";
import { db } from "../src/server/db/client";
import { sendShowReminders } from "../src/server/reminders";
import { torontoTime } from "../src/lib/toronto-time";
import { withTestDatabase } from "./helpers/db";

withTestDatabase();

// The morning reminder job, against a throwaway Postgres.

async function newUser(name: string) {
  const uid = (await recordSignIn(`${name}@example.com`, "dev")).uid;
  await db().profile.update({
    where: { userId: uid },
    data: { characterCreated: true, playerName: name },
  });
  return uid;
}

async function show(host: string, venueId: string, day: string, title: string) {
  return db().event.create({
    data: {
      source: "USER",
      status: "ACTIVE",
      venueId,
      approvedVenueId: venueId,
      createdById: host,
      title,
      artistName: title,
      startsAt: torontoTime(day, "20:00"),
      genres: ["indie"],
    },
  });
}

describe("show reminders", () => {
  it("tell guests the day before and on the day, the host on the day, each once", async () => {
    const host = await newUser("Host");
    const [ann, bo] = await Promise.all(["Ann", "Bo"].map(newUser));
    await db().venue.create({
      data: {
        id: "popup-r",
        name: "Back Lot",
        latitude: 43.65,
        longitude: -79.4,
        venueType: "house_show",
        source: "USER",
        ownerId: host,
      },
    });
    const tonight = await show(host, "popup-r", "2026-12-18", "Friday Lot");
    const tomorrow = await show(host, "popup-r", "2026-12-19", "Saturday Lot");
    // Ann goes to both: she only hears about tonight's. Bo only to tomorrow's.
    await db().rsvp.createMany({
      data: [
        { userId: ann, eventId: tonight.id },
        { userId: ann, eventId: tomorrow.id },
        { userId: bo, eventId: tomorrow.id },
      ],
    });

    const morning = torontoTime("2026-12-18", "09:00");
    expect(await sendShowReminders(morning)).toEqual({ SHOW_DAY: 1, GUEST_LIST: 1, DAY_BEFORE: 1 });
    const titles = async (userId: string) =>
      (await db().notification.findMany({ where: { userId }, orderBy: { createdAt: "asc" } })).map(
        (n) => n.title,
      );
    expect(await titles(ann)).toEqual(["Tonight: Friday Lot"]);
    expect(await titles(bo)).toEqual(["Tomorrow: Saturday Lot"]);
    expect(await titles(host)).toEqual(["Show day: 1 going to Friday Lot"]);
    const annNote = await db().notification.findFirstOrThrow({ where: { userId: ann } });
    expect(annNote.body).toMatch(/address is on the show page/);

    // Run again (a retry): nothing new.
    expect(await sendShowReminders(morning)).toEqual({ SHOW_DAY: 0, GUEST_LIST: 0, DAY_BEFORE: 0 });
  });
});
