-- CreateTable
CREATE TABLE "supply_request" (
    "id" SERIAL NOT NULL,
    "specimenId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "requestedBy" INTEGER NOT NULL,
    "merchantId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supply_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "supply_request_status_idx" ON "supply_request"("status");

-- CreateIndex
CREATE INDEX "supply_request_requestedBy_idx" ON "supply_request"("requestedBy");
