-- CreateTable
CREATE TABLE "plant_question" (
    "id" SERIAL NOT NULL,
    "specimenId" INTEGER NOT NULL,
    "askedBy" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "answeredBy" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "plant_question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plant_question_status_idx" ON "plant_question"("status");

-- CreateIndex
CREATE INDEX "plant_question_specimenId_askedBy_idx" ON "plant_question"("specimenId", "askedBy");
