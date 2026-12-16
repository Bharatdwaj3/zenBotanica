-- Delivery details and fulfilment steps on shop orders (additive; old orders keep NULL address)
ALTER TABLE "shop_order" ADD COLUMN "shipName" TEXT,
ADD COLUMN "shipPhone" TEXT,
ADD COLUMN "shipAddress" TEXT,
ADD COLUMN "fulfilment" TEXT NOT NULL DEFAULT 'NEW',
ADD COLUMN "trackingNote" TEXT;
