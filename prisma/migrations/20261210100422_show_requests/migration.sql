-- AlterEnum
ALTER TYPE "EventStatus" ADD VALUE 'DECLINED';

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "approvedVenueId" TEXT;

-- Shows made before venues had to say yes count as accepted where they are.
UPDATE "Event" SET "approvedVenueId" = "venueId" WHERE "source" = 'USER';
