import { Building2, Car, Hash, Motorbike, Ship } from "lucide-react";
import type { VehicleCategoryCode } from "@/modules/listings/types";

/** One icon per category, shared by navigation, tabs, tiles and placeholders. */
export const CATEGORY_ICONS: Record<VehicleCategoryCode, typeof Car> = {
  cars: Car,
  motorcycles: Motorbike,
  boats: Ship,
  plates: Hash,
  property: Building2,
};
