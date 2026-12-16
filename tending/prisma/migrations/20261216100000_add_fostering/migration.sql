-- Fostering: long-term plant loans with retainer visits (additive, nothing dropped)
ALTER TABLE "loan" ADD COLUMN "fostered" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "loan" ADD COLUMN "endedReason" TEXT;

ALTER TABLE "care_task" ALTER COLUMN "caretakerId" DROP NOT NULL;
ALTER TABLE "care_task" ADD COLUMN "tendingId" INTEGER;
ALTER TABLE "care_task" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "care_task_tendingId_key" ON "care_task"("tendingId");

CREATE TABLE "care_visit" (
    "id" SERIAL NOT NULL,
    "careTaskId" INTEGER NOT NULL,
    "caretakerId" INTEGER NOT NULL,
    "visitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "condition" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "care_visit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "care_visit_careTaskId_idx" ON "care_visit"("careTaskId");

ALTER TABLE "care_visit" ADD CONSTRAINT "care_visit_careTaskId_fkey" FOREIGN KEY ("careTaskId") REFERENCES "care_task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
