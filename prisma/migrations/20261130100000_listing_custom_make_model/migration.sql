-- Free-text make/model for ads whose vehicle is not in the catalog ("Other").
ALTER TABLE "listings" ADD COLUMN "customMake" VARCHAR(60),
ADD COLUMN "customModel" VARCHAR(60);
