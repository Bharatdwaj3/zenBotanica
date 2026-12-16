-- Monthly fostering fee: one row per plant per billing cycle (additive)
CREATE TABLE "foster_fee" (
    "id" SERIAL NOT NULL,
    "tendingId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DUE',
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "foster_fee_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "foster_fee_razorpayOrderId_key" ON "foster_fee"("razorpayOrderId");

CREATE UNIQUE INDEX "foster_fee_tendingId_periodEnd_key" ON "foster_fee"("tendingId", "periodEnd");
