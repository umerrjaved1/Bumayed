-- Mobile numbers (VIP/special numbers for sale) become a sixth marketplace category.
ALTER TYPE "VehicleCategory" ADD VALUE IF NOT EXISTS 'MOBILE_NUMBERS';
