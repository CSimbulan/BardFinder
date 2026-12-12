-- CreateEnum
CREATE TYPE "SlotApplicationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- Applications get their own id (so the venue can accept one) and an answer.
ALTER TABLE "SlotApplication" ADD COLUMN "id" TEXT;
UPDATE "SlotApplication" SET "id" = gen_random_uuid()::text WHERE "id" IS NULL;
ALTER TABLE "SlotApplication" ALTER COLUMN "id" SET NOT NULL;
ALTER TABLE "SlotApplication" ADD COLUMN "status" "SlotApplicationStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "respondedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SlotApplication" DROP CONSTRAINT "SlotApplication_pkey",
ADD CONSTRAINT "SlotApplication_pkey" PRIMARY KEY ("id");

-- CreateIndex
CREATE UNIQUE INDEX "SlotApplication_slotId_userId_key" ON "SlotApplication"("slotId", "userId");
