-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PlayRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED');

-- CreateEnum
CREATE TYPE "OpenSlotStatus" AS ENUM ('OPEN', 'FILLED', 'CANCELLED');

-- CreateTable
CREATE TABLE "VenueSubmission" (
    "id" TEXT NOT NULL,
    "submittedById" TEXT NOT NULL,
    "venueType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "eventDate" DATE,
    "capacity" INTEGER,
    "phone" TEXT,
    "website" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "socialLink" TEXT,
    "confirmedAdult" BOOLEAN NOT NULL DEFAULT false,
    "confirmedPermission" BOOLEAN NOT NULL DEFAULT false,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "venueId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VenueClaim" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "contactPhone" TEXT,
    "role" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayRequest" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "artistName" TEXT NOT NULL,
    "genre" TEXT,
    "spotifyUrl" TEXT,
    "instagram" TEXT,
    "message" TEXT,
    "preferredDate" DATE,
    "status" "PlayRequestStatus" NOT NULL DEFAULT 'PENDING',
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpenSlot" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "postedById" TEXT,
    "title" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pay" TEXT,
    "description" TEXT,
    "status" "OpenSlotStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlotApplication" (
    "slotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "artistName" TEXT NOT NULL,
    "spotifyUrl" TEXT,
    "instagram" TEXT,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlotApplication_pkey" PRIMARY KEY ("slotId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "VenueSubmission_venueId_key" ON "VenueSubmission"("venueId");

-- CreateIndex
CREATE INDEX "VenueSubmission_status_createdAt_idx" ON "VenueSubmission"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VenueSubmission_submittedById_createdAt_idx" ON "VenueSubmission"("submittedById", "createdAt");

-- CreateIndex
CREATE INDEX "VenueClaim_status_createdAt_idx" ON "VenueClaim"("status", "createdAt");

-- CreateIndex
CREATE INDEX "VenueClaim_venueId_userId_idx" ON "VenueClaim"("venueId", "userId");

-- CreateIndex
CREATE INDEX "VenueClaim_userId_createdAt_idx" ON "VenueClaim"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PlayRequest_venueId_status_createdAt_idx" ON "PlayRequest"("venueId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PlayRequest_userId_createdAt_idx" ON "PlayRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "OpenSlot_venueId_status_day_idx" ON "OpenSlot"("venueId", "status", "day");

-- CreateIndex
CREATE INDEX "SlotApplication_userId_createdAt_idx" ON "SlotApplication"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "VenueSubmission" ADD CONSTRAINT "VenueSubmission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueSubmission" ADD CONSTRAINT "VenueSubmission_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueClaim" ADD CONSTRAINT "VenueClaim_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueClaim" ADD CONSTRAINT "VenueClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayRequest" ADD CONSTRAINT "PlayRequest_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayRequest" ADD CONSTRAINT "PlayRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpenSlot" ADD CONSTRAINT "OpenSlot_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpenSlot" ADD CONSTRAINT "OpenSlot_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotApplication" ADD CONSTRAINT "SlotApplication_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "OpenSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotApplication" ADD CONSTRAINT "SlotApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
