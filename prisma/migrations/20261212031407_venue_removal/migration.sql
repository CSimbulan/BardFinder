-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "formerOwnerEmail" TEXT,
ADD COLUMN     "formerOwnerUsername" TEXT,
ADD COLUMN     "removalRequestedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Venue_removalRequestedAt_idx" ON "Venue"("removalRequestedAt");
