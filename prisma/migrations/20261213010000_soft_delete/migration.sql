-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "deleteAfter" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "deleteAfter" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ArtistProfile" ADD COLUMN     "deleteAfter" TIMESTAMP(3);

