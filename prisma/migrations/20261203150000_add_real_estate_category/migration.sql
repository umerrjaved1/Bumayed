-- Real estate (property for sale or rent) becomes a fifth marketplace category.
ALTER TYPE "VehicleCategory" ADD VALUE IF NOT EXISTS 'REAL_ESTATE';
