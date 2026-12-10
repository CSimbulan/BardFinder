-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED');

-- CreateEnum
CREATE TYPE "BuskerPinKind" AS ENUM ('PERFORMING', 'SPOTTED');

-- CreateTable
CREATE TABLE "Friendship" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "addresseeId" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'PENDING',
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuskerPin" (
    "id" TEXT NOT NULL,
    "kind" "BuskerPinKind" NOT NULL,
    "postedById" TEXT NOT NULL,
    "name" TEXT,
    "genre" TEXT NOT NULL,
    "description" TEXT,
    "tipUrl" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "removedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuskerPin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuskerSighting" (
    "pinId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuskerSighting_pkey" PRIMARY KEY ("pinId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Friendship_pairKey_key" ON "Friendship"("pairKey");

-- CreateIndex
CREATE INDEX "Friendship_requesterId_status_idx" ON "Friendship"("requesterId", "status");

-- CreateIndex
CREATE INDEX "Friendship_addresseeId_status_idx" ON "Friendship"("addresseeId", "status");

-- CreateIndex
CREATE INDEX "BuskerPin_expiresAt_idx" ON "BuskerPin"("expiresAt");

-- CreateIndex
CREATE INDEX "BuskerPin_postedById_createdAt_idx" ON "BuskerPin"("postedById", "createdAt");

-- CreateIndex
CREATE INDEX "BuskerSighting_userId_createdAt_idx" ON "BuskerSighting"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_addresseeId_fkey" FOREIGN KEY ("addresseeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuskerPin" ADD CONSTRAINT "BuskerPin_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuskerSighting" ADD CONSTRAINT "BuskerSighting_pinId_fkey" FOREIGN KEY ("pinId") REFERENCES "BuskerPin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuskerSighting" ADD CONSTRAINT "BuskerSighting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A player can't befriend themselves.
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_not_self" CHECK ("requesterId" <> "addresseeId");
