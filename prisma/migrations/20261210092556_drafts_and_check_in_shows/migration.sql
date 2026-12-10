-- AlterEnum
ALTER TYPE "EventStatus" ADD VALUE 'DRAFT';

-- AlterTable
ALTER TABLE "CheckIn" ADD COLUMN     "eventId" TEXT;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
