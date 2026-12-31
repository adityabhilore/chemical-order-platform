-- CreateTable
CREATE TABLE "OrderPriceChange" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "orderItemId" UUID,
    "productName" TEXT NOT NULL,
    "variantSku" TEXT NOT NULL,
    "oldUnitPrice" DECIMAL(12,2),
    "newUnitPrice" DECIMAL(12,2),
    "changedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderPriceChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderPriceChange_orderId_createdAt_idx" ON "OrderPriceChange"("orderId", "createdAt");

-- AddForeignKey
ALTER TABLE "OrderPriceChange" ADD CONSTRAINT "OrderPriceChange_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderPriceChange" ADD CONSTRAINT "OrderPriceChange_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderPriceChange" ADD CONSTRAINT "OrderPriceChange_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Added by hand (Prisma cannot express checks): logged prices are positive when present
ALTER TABLE "OrderPriceChange" ADD CONSTRAINT "OrderPriceChange_prices_positive_chk"
  CHECK (("oldUnitPrice" IS NULL OR "oldUnitPrice" > 0) AND ("newUnitPrice" IS NULL OR "newUnitPrice" > 0));
