ALTER TABLE "product"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "stock" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "plantId" INTEGER,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "basket_item" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "productId" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "basket_item_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "basket_item_userId_productId_key" ON "basket_item"("userId", "productId");
ALTER TABLE "basket_item" ADD CONSTRAINT "basket_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "shop_order" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "amount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'CREATED',
  "razorpayOrderId" TEXT,
  "razorpayPaymentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "shop_order_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "shop_order_razorpayOrderId_key" ON "shop_order"("razorpayOrderId");

CREATE TABLE "shop_order_item" (
  "id" SERIAL NOT NULL,
  "orderId" INTEGER NOT NULL,
  "productId" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "price" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  CONSTRAINT "shop_order_item_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "shop_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
