-- CreateTable
CREATE TABLE "specimen_kit" (
    "id" SERIAL NOT NULL,
    "specimenId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUGGESTED',
    "suggestedBy" INTEGER NOT NULL,
    "decidedBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "specimen_kit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "specimen_kit_specimenId_status_idx" ON "specimen_kit"("specimenId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "specimen_kit_specimenId_productId_key" ON "specimen_kit"("specimenId", "productId");
