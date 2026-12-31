-- AlterTable
ALTER TABLE "care_visit" ADD COLUMN "needs" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "care_action" (
    "id" SERIAL NOT NULL,
    "tendingId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "note" TEXT,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_action_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_action_tendingId_doneAt_idx" ON "care_action"("tendingId", "doneAt");
