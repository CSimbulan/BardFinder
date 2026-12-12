
-- CreateTable
CREATE TABLE "Handle" (
    "name" TEXT NOT NULL,
    "artistId" TEXT,
    "venueId" TEXT,
    "hostId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Handle_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "ShowReminder" (
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShowReminder_pkey" PRIMARY KEY ("eventId","userId","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "Handle_artistId_key" ON "Handle"("artistId");

-- CreateIndex
CREATE UNIQUE INDEX "Handle_venueId_key" ON "Handle"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "Handle_hostId_key" ON "Handle"("hostId");

-- AddForeignKey
ALTER TABLE "Handle" ADD CONSTRAINT "Handle_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "ArtistProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handle" ADD CONSTRAINT "Handle_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handle" ADD CONSTRAINT "Handle_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowReminder" ADD CONSTRAINT "ShowReminder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowReminder" ADD CONSTRAINT "ShowReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

