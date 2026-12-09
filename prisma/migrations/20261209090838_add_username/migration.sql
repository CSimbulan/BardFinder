-- Sign-in usernames (separate from the player name), and wrong-password counts per account.
-- Written by hand: Prisma's version would drop the player name and fail on existing accounts.

-- User: a unique sign-in username. Accounts made before this get "player_" and 8 characters of a
-- hash of their id; they can sign in with their email and see it on the home page.
ALTER TABLE "User" ADD COLUMN "username" TEXT, ADD COLUMN "usernameKey" TEXT;
UPDATE "User" SET "username" = 'player_' || substr(md5("id"), 1, 8);
UPDATE "User" SET "usernameKey" = lower("username");
ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL, ALTER COLUMN "usernameKey" SET NOT NULL;
CREATE UNIQUE INDEX "User_usernameKey_key" ON "User"("usernameKey");

-- The database refuses a username the app wouldn't accept, or a key out of step with it.
ALTER TABLE "User" ADD CONSTRAINT "User_username_format" CHECK ("username" ~ '^[A-Za-z0-9_]{3,20}$');
ALTER TABLE "User" ADD CONSTRAINT "User_usernameKey_matches" CHECK ("usernameKey" = lower("username"));

-- Profile: the player name keeps its values under a clearer name.
ALTER TABLE "Profile" RENAME COLUMN "username" TO "playerName";

-- SignInFailure: counts were per email and are now per account. They last 15 minutes at most, so
-- the old ones are dropped rather than converted.
DELETE FROM "SignInFailure";
ALTER TABLE "SignInFailure" RENAME COLUMN "email" TO "key";
