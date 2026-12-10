-- CreateEnum
CREATE TYPE "LineupStatus" AS ENUM ('INVITED', 'REQUESTED', 'CONFIRMED');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "inviteCode" TEXT;

-- CreateTable
CREATE TABLE "ArtistProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "bio" TEXT,
    "links" JSONB NOT NULL DEFAULT '{}',
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArtistProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineupSlot" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "artistId" TEXT NOT NULL,
    "status" "LineupStatus" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "setStartsAt" TIMESTAMP(3),
    "setMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "LineupSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ArtistProfile_userId_key" ON "ArtistProfile"("userId");

-- CreateIndex
CREATE INDEX "ArtistProfile_name_idx" ON "ArtistProfile"("name");

-- CreateIndex
CREATE INDEX "LineupSlot_artistId_status_idx" ON "LineupSlot"("artistId", "status");

-- CreateIndex
CREATE INDEX "LineupSlot_eventId_status_position_idx" ON "LineupSlot"("eventId", "status", "position");

-- CreateIndex
CREATE UNIQUE INDEX "LineupSlot_eventId_artistId_key" ON "LineupSlot"("eventId", "artistId");

-- CreateIndex
CREATE UNIQUE INDEX "Event_inviteCode_key" ON "Event"("inviteCode");

-- AddForeignKey
ALTER TABLE "ArtistProfile" ADD CONSTRAINT "ArtistProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupSlot" ADD CONSTRAINT "LineupSlot_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineupSlot" ADD CONSTRAINT "LineupSlot_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "ArtistProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Set lengths stay within what the lineup form allows (src/lib/artists.ts).
ALTER TABLE "LineupSlot" ADD CONSTRAINT "LineupSlot_set_minutes" CHECK ("setMinutes" IS NULL OR "setMinutes" BETWEEN 5 AND 240);
