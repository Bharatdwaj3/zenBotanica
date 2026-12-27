-- AlterTable
ALTER TABLE "specimen" ADD COLUMN "botanistUserId" INTEGER,
ADD COLUMN "botanistName" TEXT,
ADD COLUMN "farmerUserId" INTEGER,
ADD COLUMN "farmerName" TEXT,
ADD COLUMN "merchantUserId" INTEGER,
ADD COLUMN "merchantName" TEXT;
