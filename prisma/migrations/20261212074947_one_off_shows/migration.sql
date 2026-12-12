-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "access" JSONB,
ADD COLUMN     "ageLimit" TEXT,
ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "directions" TEXT,
ADD COLUMN     "pwyc" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rainNote" TEXT,
ADD COLUMN     "rainPlan" TEXT,
ADD COLUMN     "rainPlanOnAt" TIMESTAMP(3),
ADD COLUMN     "seriesId" TEXT;

-- AlterTable
ALTER TABLE "VenueSubmission" ADD COLUMN     "access" JSONB,
ADD COLUMN     "admission" TEXT,
ADD COLUMN     "ageLimit" TEXT,
ADD COLUMN     "confirmedHouseRules" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "coverCents" INTEGER,
ADD COLUMN     "directions" TEXT,
ADD COLUMN     "endDate" DATE,
ADD COLUMN     "endTime" TEXT,
ADD COLUMN     "genre" TEXT,
ADD COLUMN     "lineup" JSONB,
ADD COLUMN     "rainNote" TEXT,
ADD COLUMN     "rainPlan" TEXT,
ADD COLUMN     "reuseVenueId" TEXT,
ADD COLUMN     "startTime" TEXT;

-- CreateIndex
CREATE INDEX "Event_seriesId_idx" ON "Event"("seriesId");
