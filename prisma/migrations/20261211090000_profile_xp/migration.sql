-- XP: check-ins (100 each) and finished quests add to it; the level follows it.
ALTER TABLE "Profile" ADD COLUMN "xp" INTEGER NOT NULL DEFAULT 0;

UPDATE "Profile" p
SET "xp" = 100 * (SELECT COUNT(*) FROM "CheckIn" c WHERE c."userId" = p."userId")
  + COALESCE((SELECT SUM(q."points") FROM "QuestCompletion" q WHERE q."userId" = p."userId"), 0);

ALTER TABLE "Profile" ADD CONSTRAINT "Profile_xp_not_negative" CHECK ("xp" >= 0);
