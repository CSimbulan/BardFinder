-- Pop-ups and house shows are one-off events: only their host puts on the show there (the days
-- they posted from Add Venue, at the one-off's price). Shows other players made at a one-off
-- that are still waiting for the host's yes are declined, so their makers can pick another
-- venue. Ones the host already said yes to stay until they happen.
UPDATE "Event" AS e
SET "status" = 'DECLINED', "updatedAt" = now()
FROM "Venue" AS v
WHERE e."venueId" = v."id"
  AND v."venueType" IN ('popup', 'house_show')
  AND e."source" = 'USER'
  AND e."status" = 'PENDING'
  AND e."createdById" IS DISTINCT FROM v."ownerId";
