-- The character's single "vibe" is gone: favourite genres replace it. Keep each player's vibe by
-- adding it to their favourite genres when it's a genre from the list and not there already, then
-- drop the key from the stored character. Typed ("Other...") vibes aren't in the list and go.
UPDATE "Profile"
SET "favoriteGenres" = array_append(COALESCE("favoriteGenres", ARRAY[]::TEXT[]), "character"->>'vibe')
WHERE "character" ? 'vibe'
  AND "character"->>'vibe' IN (
    'rock', 'pop', 'jazz', 'blues', 'country', 'electronic', 'hip_hop', 'reggae', 'folk',
    'classical', 'indie', 'punk', 'metal', 'r&b', 'alternative', 'indie_rock', 'dream_pop',
    'shoegaze', 'ambient', 'house', 'techno', 'lo_fi', 'afrobeats', 'soul', 'funk', 'trap',
    'math_rock', 'prog_metal'
  )
  AND NOT ("character"->>'vibe' = ANY (COALESCE("favoriteGenres", ARRAY[]::TEXT[])));

UPDATE "Profile" SET "character" = "character" - 'vibe' WHERE "character" ? 'vibe';
