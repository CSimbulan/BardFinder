-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "bands" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- One-offs approved so far had their bands baked into the description as a last
-- "\n\nPlaying: A, B, C" line: move them into the list and take the line out.
UPDATE "Event" e
SET "bands" = array_remove(
      ARRAY(
        SELECT btrim(name)
        FROM unnest(string_to_array(substring(e."description" from E'\n\nPlaying: ([^\n]*)'), ',')) AS name
      ),
      ''
    ),
    "description" = NULLIF(regexp_replace(e."description", E'\n\nPlaying: [^\n]*', ''), '')
FROM "Venue" v
WHERE v."id" = e."venueId"
  AND v."venueType" IN ('popup', 'house_show')
  AND e."source" = 'USER'
  AND e."description" ~ E'\n\nPlaying: ';
