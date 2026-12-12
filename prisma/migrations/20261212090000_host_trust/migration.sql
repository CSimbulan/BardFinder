-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "approvedHostAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "showCode" TEXT;

-- AlterTable
ALTER TABLE "VenueSubmission" ADD COLUMN     "showCode" TEXT;

-- CreateTable
CREATE TABLE "ShowReport" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "serious" BOOLEAN NOT NULL DEFAULT false,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShowReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShowRating" (
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "up" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShowRating_pkey" PRIMARY KEY ("eventId","userId")
);

-- CreateIndex
CREATE INDEX "ShowReport_status_idx" ON "ShowReport"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ShowReport_eventId_userId_key" ON "ShowReport"("eventId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Event_showCode_key" ON "Event"("showCode");

-- CreateIndex
CREATE UNIQUE INDEX "VenueSubmission_showCode_key" ON "VenueSubmission"("showCode");

-- AddForeignKey
ALTER TABLE "ShowReport" ADD CONSTRAINT "ShowReport_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowReport" ADD CONSTRAINT "ShowReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowRating" ADD CONSTRAINT "ShowRating_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowRating" ADD CONSTRAINT "ShowRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

