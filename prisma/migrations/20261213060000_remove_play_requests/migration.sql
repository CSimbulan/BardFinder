-- Request to Play is gone: bands don't ask venues for a gig, venues invite them to a show's
-- lineup. Drop the requests and their Inbox notices (sent to venues and to the bands).
DELETE FROM "Notification" WHERE "kind" = 'PLAY_REQUEST';

-- DropForeignKey
ALTER TABLE "PlayRequest" DROP CONSTRAINT "PlayRequest_venueId_fkey";

-- DropForeignKey
ALTER TABLE "PlayRequest" DROP CONSTRAINT "PlayRequest_userId_fkey";

-- DropTable
DROP TABLE "PlayRequest";

-- DropEnum
DROP TYPE "PlayRequestStatus";
