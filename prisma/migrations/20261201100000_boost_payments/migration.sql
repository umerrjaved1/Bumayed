-- Boost purchases: resumable hosted checkout, paid timestamp, and indexes for
-- ranking boosted ads and sweeping abandoned payments.
ALTER TABLE "payments" ADD COLUMN "checkoutUrl" TEXT;
ALTER TABLE "payments" ADD COLUMN "paidAt" TIMESTAMP(3);

CREATE INDEX "payments_status_createdAt_idx" ON "payments"("status", "createdAt");
CREATE INDEX "featured_promotions_listingId_status_endsAt_idx" ON "featured_promotions"("listingId", "status", "endsAt");
